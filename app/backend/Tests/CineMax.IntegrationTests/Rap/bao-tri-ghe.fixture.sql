-- Rạp (TV1): bảo trì ghế (KT3, KT4). Chỉ chạy trên database thử: dữ liệu được ghi thật.
-- Sai ở bước nào thì THROW nêu tên bước.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
INSERT dbo.CUM_RAP (TenCumRap, ThanhPho, DiaChi) VALUES (N'CineMax CI Ghế', N'TP.HCM', N'Rạp thử bảo trì ghế');
DECLARE @Rap INT = SCOPE_IDENTITY();

INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Kỹ thuật', N'CI kỹ thuật ghế', '20000101', N'Khác', '079000009042', '0900009042', 8000000, 'ci.ghe.kt', 'khong-dang-nhap', N'Hoạt động');
DECLARE @KyThuat INT = SCOPE_IDENTITY();

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT @KyThuat, @KyThuat, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (N'Phim CI bảo trì ghế', 100);
DECLARE @Phim INT = SCOPE_IDENTITY();
INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
VALUES (N'ScreenX', N'Suất tối', N'Lễ', 90000, '20000101');
DECLARE @Gia INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@Rap, N'CI Ghế', N'ScreenX');
DECLARE @Phong INT = SCOPE_IDENTITY();
INSERT dbo.GHE (MaPhong, Hang, Cot) VALUES (@Phong, 'A', 1);
DECLARE @Ghe INT = SCOPE_IDENTITY();

-- Hai suất sắp chiếu: suất 1 có người giữ ghế, suất 2 ghế còn trống.
DECLARE @Suat1 INT, @Suat2 INT, @BatDau DATETIME2(0) = DATEADD(HOUR, 3, @LucNay);
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @KyThuat, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
SET @Suat1 = SCOPE_IDENTITY();
SET @BatDau = DATEADD(HOUR, 6, @LucNay);
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @KyThuat, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
SET @Suat2 = SCOPE_IDENTITY();
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe) VALUES (@Suat1, @Ghe, 0), (@Suat2, @Ghe, 0);

DECLARE @DanhSach rap.DanhSachGheGiu, @Kq VARCHAR(32);
INSERT @DanhSach VALUES (@Ghe);
EXEC rap.sp_GiuGhe @MaSuatChieu = @Suat1, @DanhSachGhe = @DanhSach, @MaKetQua = @Kq OUTPUT, @TraVeResultSet = 0;
IF @Kq <> 'OK' THROW 50001, N'0: phải giữ được ghế ở suất 1.', 1;

-- 1. Báo hỏng: suất 2 khóa, suất 1 giữ nguyên.
EXEC rap.sp_BaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe, @MoTa = N'Gãy tay vịn';
IF (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat2 AND MaGhe = @Ghe) <> 3
    THROW 50002, N'1a: ghế trống phải chuyển Bảo trì.', 1;
IF (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat1 AND MaGhe = @Ghe) <> 1
    THROW 50003, N'1b: ghế đang giữ phải giữ nguyên.', 1;
IF (SELECT TrangThai FROM dbo.GHE WHERE MaGhe = @Ghe) <> N'Bảo trì'
    THROW 50004, N'1c: ghế gốc phải là Bảo trì.', 1;
EXEC rap.sp_GiuGhe @MaSuatChieu = @Suat2, @DanhSachGhe = @DanhSach, @MaKetQua = @Kq OUTPUT, @TraVeResultSet = 0;
IF @Kq <> 'GHE_BAO_TRI' THROW 50005, N'1d: không được giữ ghế hỏng.', 1;

-- 2. Báo hỏng lần nữa không tạo phiếu thứ hai.
EXEC rap.sp_BaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe, @MoTa = N'Báo lại';
IF (SELECT COUNT(*) FROM dbo.BAO_TRI_GHE WHERE MaGhe = @Ghe) <> 1
    THROW 50006, N'2: chỉ được một phiếu.', 1;

-- 3. Hoàn tất: ghế trống ở suất 2 mở lại, ghế đang giữ ở suất 1 không đổi.
DECLARE @Phieu INT = (SELECT MaBaoTriGhe FROM dbo.BAO_TRI_GHE WHERE MaGhe = @Ghe);
EXEC rap.sp_HoanTatBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaBaoTriGhe = @Phieu;
IF (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat2 AND MaGhe = @Ghe) <> 0
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat1 AND MaGhe = @Ghe) <> 1
   OR (SELECT TrangThai FROM dbo.GHE WHERE MaGhe = @Ghe) <> N'Hoạt động'
    THROW 50007, N'3: hoàn tất phải mở lại đúng ghế.', 1;
EXEC rap.sp_HoanTatBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaBaoTriGhe = @Phieu;

PRINT 'RAP_BAO_TRI_GHE_OK';

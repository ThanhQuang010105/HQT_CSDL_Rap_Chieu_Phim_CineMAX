-- Rạp (TV1): giữ ghế -> mở phiếu bảo trì phòng -> chốt bán phải bị từ chối.
-- Tự dựng dữ liệu riêng rồi ROLLBACK nên chạy lại được. Sai ở bước nào thì THROW nêu tên bước.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax CI Rạp', N'TP.HCM', N'Rạp thử bán ghế');
DECLARE @Rap INT = SCOPE_IDENTITY();

INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Kỹ thuật', N'CI kỹ thuật rạp', '20000101', N'Khác', '079000009041', '0900009041', 8000000, 'ci.rap.kt', 'khong-dang-nhap', N'Hoạt động');
DECLARE @KyThuat INT = SCOPE_IDENTITY();

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT @KyThuat, @KyThuat, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (N'Phim CI bán ghế', 100);
DECLARE @Phim INT = SCOPE_IDENTITY();
INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
VALUES (N'IMAX', N'Suất tối', N'Lễ', 90000, '20000101');
DECLARE @Gia INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@Rap, N'CI Bán ghế', N'IMAX');
DECLARE @Phong INT = SCOPE_IDENTITY();
INSERT dbo.GHE (MaPhong, Hang, Cot) VALUES (@Phong, 'A', 1);
DECLARE @Ghe INT = SCOPE_IDENTITY();

DECLARE @BatDau DATETIME2(0) = DATEADD(HOUR, 3, @LucNay);
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @KyThuat, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
DECLARE @Suat INT = SCOPE_IDENTITY();
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe) VALUES (@Suat, @Ghe, 0);

DECLARE @DanhSach rap.DanhSachGheGiu, @Kq VARCHAR(32);
INSERT @DanhSach VALUES (@Ghe);

-- 1. Giữ ghế khi phòng còn hoạt động.
EXEC rap.sp_GiuGhe @MaSuatChieu = @Suat, @DanhSachGhe = @DanhSach, @MaKetQua = @Kq OUTPUT, @TraVeResultSet = 0;
IF @Kq <> 'OK' THROW 50001, N'1: phải giữ được ghế.', 1;

-- 2. Kỹ thuật mở phiếu bảo trì máy chiếu.
EXEC rap.sp_GhiBaoTriPhong @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaPhong = @Phong, @LoaiThietBi = N'Máy chiếu';
IF (SELECT TrangThai FROM dbo.PHONG_CHIEU WHERE MaPhong = @Phong) <> N'Bảo trì'
    THROW 50002, N'2: phòng phải chuyển sang Bảo trì.', 1;

-- 3. Chốt bán phải bị từ chối, ghế không được thành Đã bán.
EXEC rap.sp_BanGhe @MaSuatChieu = @Suat, @DanhSachGhe = @DanhSach, @MaKetQua = @Kq OUTPUT, @TraVeResultSet = 0;
IF @Kq <> 'PHONG_BAO_TRI' THROW 50003, N'3a: chốt bán phải trả PHONG_BAO_TRI.', 1;
IF (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat AND MaGhe = @Ghe) <> 1
    THROW 50004, N'3b: ghế phải giữ nguyên Đang giữ chỗ.', 1;

-- 4. Hoàn tất bảo trì thì bán lại được.
DECLARE @Phieu INT = (SELECT MaBaoTriPhong FROM dbo.BAO_TRI_PHONG WHERE MaPhong = @Phong);
EXEC rap.sp_HoanTatBaoTriPhong @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaBaoTriPhong = @Phieu;
EXEC rap.sp_BanGhe @MaSuatChieu = @Suat, @DanhSachGhe = @DanhSach, @MaKetQua = @Kq OUTPUT, @TraVeResultSet = 0;
IF @Kq <> 'OK' THROW 50005, N'4: sau bảo trì phải chốt bán được.', 1;

ROLLBACK TRANSACTION;
PRINT 'RAP_BAN_GHE_OK';

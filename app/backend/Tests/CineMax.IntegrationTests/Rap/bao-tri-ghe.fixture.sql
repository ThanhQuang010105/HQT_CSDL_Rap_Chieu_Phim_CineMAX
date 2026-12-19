-- Rạp (TV1): bảo trì ghế (KT3, KT4). Chỉ chạy trên database thử: dữ liệu được ghi thật.
-- Sai ở bước nào thì THROW nêu tên bước.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax CI Ghế', N'TP.HCM', N'Rạp thử bảo trì ghế');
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

-- 1e. Xem chi tiết ghế: in phiếu và các suất (suất 1 Đang giữ chỗ, suất 2 Bảo trì).
EXEC rap.sp_ChiTietGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe;
EXEC rap.sp_ChiTietGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = -1; -- KHONG_TIM_THAY_GHE

-- 1f. Sửa mô tả khi đang bảo trì: cùng phiếu, ghế ở các suất không đổi.
EXEC rap.sp_CapNhatMoTaBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe, @MoTa = N'Gãy tay vịn, rách đệm';
IF (SELECT COUNT(*) FROM dbo.BAO_TRI_GHE WHERE MaGhe = @Ghe) <> 1
   OR (SELECT MoTa FROM dbo.BAO_TRI_GHE WHERE MaGhe = @Ghe) <> N'Gãy tay vịn, rách đệm'
    THROW 50012, N'1f: phải sửa mô tả trên đúng phiếu đang mở.', 1;
IF (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat1 AND MaGhe = @Ghe) <> 1
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat2 AND MaGhe = @Ghe) <> 3
    THROW 50013, N'1g: sửa mô tả không được đổi ghế ở các suất.', 1;
EXEC rap.sp_CapNhatMoTaBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe, @MoTa = N'   '; -- DU_LIEU_KHONG_HOP_LE

-- 2. Báo hỏng lần nữa không tạo phiếu thứ hai.
EXEC rap.sp_BaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe, @MoTa = N'Báo lại';
IF (SELECT COUNT(*) FROM dbo.BAO_TRI_GHE WHERE MaGhe = @Ghe) <> 1
    THROW 50006, N'2: chỉ được một phiếu.', 1;

-- 3. Hoàn tất: ghế trống ở suất 2 mở lại, ghế đang giữ ở suất 1 không đổi.
EXEC rap.sp_HoanTatBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe;
IF (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat2 AND MaGhe = @Ghe) <> 0
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat1 AND MaGhe = @Ghe) <> 1
   OR (SELECT TrangThai FROM dbo.GHE WHERE MaGhe = @Ghe) <> N'Hoạt động'
    THROW 50007, N'3: hoàn tất phải mở lại đúng ghế.', 1;
IF (SELECT TrangThai FROM dbo.BAO_TRI_GHE WHERE MaGhe = @Ghe) <> N'Hoàn tất'
    THROW 50008, N'3b: phiếu phải đóng.', 1;
EXEC rap.sp_HoanTatBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @Ghe; -- GHE_DANG_HOAT_DONG

-- 4. Ghế dữ liệu mẫu đặt sẵn Bảo trì, không có phiếu: vẫn hiện để hoàn tất, không báo hỏng lại được.
INSERT dbo.GHE (MaPhong, Hang, Cot, TrangThai) VALUES (@Phong, 'A', 2, N'Bảo trì');
DECLARE @GheMau INT = SCOPE_IDENTITY();
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe) VALUES (@Suat2, @GheMau, 3);
DECLARE @SoDong INT;
EXEC rap.sp_BaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @GheMau, @MoTa = N'Báo trùng'; -- DA_BAO_TRI
IF EXISTS (SELECT 1 FROM dbo.BAO_TRI_GHE WHERE MaGhe = @GheMau)
    THROW 50009, N'4a: ghế đang Bảo trì không được mở thêm phiếu.', 1;
SELECT @SoDong = COUNT(*) FROM dbo.GHE g
WHERE g.MaPhong = @Phong AND g.TrangThai = N'Bảo trì'
  AND NOT EXISTS (SELECT 1 FROM dbo.BAO_TRI_GHE bt WHERE bt.MaGhe = g.MaGhe AND bt.TrangThai = N'Đang bảo trì');
IF @SoDong <> 1 THROW 50010, N'4b: chuẩn bị dữ liệu sai.', 1;
-- Ghi mô tả cho ghế mẫu: tạo phiếu, người báo là kỹ thuật viên đang thao tác.
EXEC rap.sp_CapNhatMoTaBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @GheMau, @MoTa = N'Lỏng ốc chân ghế';
IF NOT EXISTS (SELECT 1 FROM dbo.BAO_TRI_GHE WHERE MaGhe = @GheMau AND TrangThai = N'Đang bảo trì'
               AND MaNhanVien = @KyThuat AND MoTa = N'Lỏng ốc chân ghế')
    THROW 50014, N'4d: ghi mô tả ghế chưa có phiếu phải tạo phiếu.', 1;
EXEC rap.sp_HoanTatBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @GheMau;
IF EXISTS (SELECT 1 FROM dbo.BAO_TRI_GHE WHERE MaGhe = @GheMau AND TrangThai = N'Đang bảo trì')
    THROW 50015, N'4e: hoàn tất phải đóng phiếu vừa tạo.', 1;
EXEC rap.sp_CapNhatMoTaBaoTriGhe @MaNhanVien = @KyThuat, @MaCumRap = @Rap, @MaGhe = @GheMau, @MoTa = N'Sau hoàn tất';
IF (SELECT COUNT(*) FROM dbo.BAO_TRI_GHE WHERE MaGhe = @GheMau) <> 1
    THROW 50016, N'4f: ghế đã hoạt động không được ghi mô tả bảo trì.', 1;
IF (SELECT TrangThai FROM dbo.GHE WHERE MaGhe = @GheMau) <> N'Hoạt động'
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat2 AND MaGhe = @GheMau) <> 0
    THROW 50011, N'4c: ghế mẫu phải mở lại được.', 1;

PRINT 'RAP_BAO_TRI_GHE_OK';

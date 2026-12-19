SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
DECLARE @HomNay DATE = CAST(@LucNay AS DATE);

-- 1. Khach hang CI (mat khau: CineMax@123)
INSERT INTO dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT v.HoTen, '2001-01-01', N'Nam', v.DienThoai, v.Email, v.TenDangNhap, v.HashMK, v.TrangThai
FROM (VALUES
    (N'CI Khách Một',   '0922000001', 'ci.kh.01@cinemax.test',    'ci.kh.01',
     'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Hoạt động'),
    (N'CI Khách Hai',   '0922000002', 'ci.kh.02@cinemax.test',    'ci.kh.02',
     'AQAAAAIAAYagAAAAEJPWEIOCHtLr/GPE276q8YvN0eNYHC9s36Bjjw1kSSp7hd7II2AGPoNS1MKBZ3xM5Q==', N'Hoạt động'),
    (N'CI Khách Limit', '0922000003', 'ci.kh.limit@cinemax.test', 'ci.kh.limit',
     'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Hoạt động')
) v(HoTen, DienThoai, Email, TenDangNhap, HashMK, TrangThai)
WHERE NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG kh WHERE kh.TenDangNhap = v.TenDangNhap);

DECLARE @MaKh1 INT = (SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap = 'ci.kh.01');
DECLARE @MaLoaiSV INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = N'Sinh viên');

IF NOT EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WHERE MaKhachHang = @MaKh1 AND MaLoaiThe = @MaLoaiSV)
    INSERT INTO dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
    VALUES (@MaKh1, @MaLoaiSV, DATEADD(DAY, -10, @HomNay), DATEADD(DAY, 300, @HomNay), N'Còn hiệu lực');

-- 2. Cum rap, phong, ghe, phim, bang gia, suat chieu rieng cho CI DatVe
IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI DatVe')
    INSERT INTO dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
    VALUES (N'Đang hoạt động', N'CineMax CI DatVe', N'TP.HCM', N'Địa chỉ CI DatVe');

DECLARE @MaCumRap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI DatVe');

IF NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU WHERE MaCumRap = @MaCumRap AND TenPhong = N'Phòng CI DatVe')
    INSERT INTO dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong, TrangThai)
    VALUES (@MaCumRap, N'Phòng CI DatVe', N'2D Standard', N'Sẵn sàng');

DECLARE @MaPhong INT = (SELECT MIN(MaPhong) FROM dbo.PHONG_CHIEU WHERE MaCumRap = @MaCumRap AND TenPhong = N'Phòng CI DatVe');

-- 18 ghe: A1..A11 Thuong (A12 Bao tri), B1..B4 VIP, C1..C2 Doi
INSERT INTO dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
SELECT @MaPhong, g.Hang, g.Cot, g.LoaiGhe, g.TrangThai
FROM (VALUES
    ('A', 1,  N'Thường', N'Hoạt động'), ('A', 2,  N'Thường', N'Hoạt động'),
    ('A', 3,  N'Thường', N'Hoạt động'), ('A', 4,  N'Thường', N'Hoạt động'),
    ('A', 5,  N'Thường', N'Hoạt động'), ('A', 6,  N'Thường', N'Hoạt động'),
    ('A', 7,  N'Thường', N'Hoạt động'), ('A', 8,  N'Thường', N'Hoạt động'),
    ('A', 9,  N'Thường', N'Hoạt động'), ('A', 10, N'Thường', N'Hoạt động'),
    ('A', 11, N'Thường', N'Hoạt động'), ('A', 12, N'Thường', N'Bảo trì'),
    ('B', 1,  N'VIP',    N'Hoạt động'), ('B', 2,  N'VIP',    N'Hoạt động'),
    ('B', 3,  N'VIP',    N'Hoạt động'), ('B', 4,  N'VIP',    N'Hoạt động'),
    ('C', 1,  N'Đôi',    N'Hoạt động'), ('C', 2,  N'Đôi',    N'Hoạt động')
) g(Hang, Cot, LoaiGhe, TrangThai)
WHERE NOT EXISTS (SELECT 1 FROM dbo.GHE x WHERE x.MaPhong = @MaPhong AND x.Hang = g.Hang AND x.Cot = g.Cot);

IF NOT EXISTS (SELECT 1 FROM dbo.PHIM WHERE TenPhim = N'CI Phim DatVe')
    INSERT INTO dbo.PHIM (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi)
    VALUES (N'CI Phim DatVe', 120, N'CI Director', N'Hành động', 13);

DECLARE @MaPhim INT = (SELECT MIN(MaPhim) FROM dbo.PHIM WHERE TenPhim = N'CI Phim DatVe');

IF NOT EXISTS (SELECT 1 FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Cuối tuần' AND GiaVe = 80000)
    INSERT INTO dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
    VALUES (N'2D Standard', N'Suất sớm', N'Cuối tuần', 80000, '2026-01-01');

DECLARE @MaGia INT = (SELECT MIN(MaGia) FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Cuối tuần' AND GiaVe = 80000);
DECLARE @MaNV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin' ORDER BY MaNhanVien);

-- Suat mo ban (ngay mai + 14:00) & suat da qua moc dong ban (5 phut nua chieu)
DECLARE @BatDauMo DATETIME2(0) = DATEADD(HOUR, 14, CAST(DATEADD(DAY, 1, @HomNay) AS DATETIME2(0)));
DECLARE @BatDauDong DATETIME2(0) = DATEADD(MINUTE, 5, @LucNay);

IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @MaPhong AND ThoiGianBatDau = @BatDauMo)
    INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
    VALUES (@MaPhim, @MaPhong, @MaGia, @MaNV, @BatDauMo, DATEADD(MINUTE, 135, @BatDauMo), DATEADD(MINUTE, -15, @BatDauMo), N'Mở bán');

IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @MaPhong AND ThoiGianBatDau = @BatDauDong)
    INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
    VALUES (@MaPhim, @MaPhong, @MaGia, @MaNV, @BatDauDong, DATEADD(MINUTE, 135, @BatDauDong), DATEADD(MINUTE, -15, @BatDauDong), N'Mở bán');

DECLARE @MaSuatMo INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @MaPhong AND ThoiGianBatDau = @BatDauMo);
DECLARE @MaSuatDong INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @MaPhong AND ThoiGianBatDau = @BatDauDong);

INSERT INTO dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
SELECT sc.MaSuatChieu, g.MaGhe, CASE WHEN g.TrangThai = N'Bảo trì' THEN 3 ELSE 0 END
FROM dbo.SUAT_CHIEU sc
JOIN dbo.GHE g ON g.MaPhong = sc.MaPhong
WHERE sc.MaSuatChieu IN (@MaSuatMo, @MaSuatDong)
  AND NOT EXISTS (
      SELECT 1 FROM dbo.TRANG_THAI_GHE ttg
      WHERE ttg.MaSuatChieu = sc.MaSuatChieu AND ttg.MaGhe = g.MaGhe
  );

SELECT @MaSuatMo;
SELECT @MaSuatDong;
GO

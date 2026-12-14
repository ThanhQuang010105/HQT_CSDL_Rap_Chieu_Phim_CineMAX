USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE datve.sp_DanhSachVeDaXuat @MaKhachHang INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    SELECT d.MaDatVe, d.MaHoaDon, p.TenPhim, s.ThoiGianBatDau
    FROM dbo.DAT_VE d
    CROSS APPLY (SELECT TOP (1) v.MaSuatChieu FROM dbo.VE v WHERE v.MaDatVe = d.MaDatVe AND v.TrangThai = N'Đã xuất' ORDER BY v.MaVe) ve
    JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu = ve.MaSuatChieu
    JOIN dbo.PHIM p ON p.MaPhim = s.MaPhim
    WHERE d.MaKhachHang = @MaKhachHang AND d.KenhDat = N'Online' AND d.TrangThai = N'Đã thanh toán'
    ORDER BY d.MaDatVe DESC;
END;
GO

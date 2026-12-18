SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF SCHEMA_ID(N'datve') IS NULL EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_TraCuuHoanTre
    @MaKhachHang INT = NULL, @MaDatVe INT = NULL, @MaHoaDon INT = NULL,
    @MaGiaoDich VARCHAR(50) = NULL, @DienThoai VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    SELECT d.MaDatVe, h.MaGiaoDich, h.SoTienDaThu, h.PhuongThuc, h.TrangThai,
           h.ThoiGianTiepNhan, h.ThoiGianDuyet, h.ThoiGianHoan
    FROM dbo.HOAN_GIAO_DICH_TRE h
    JOIN dbo.DAT_VE d ON d.MaHoaDon=h.MaHoaDon
    JOIN dbo.KHACH_HANG k ON k.MaKhachHang=d.MaKhachHang
    WHERE d.KenhDat=N'Online' AND (
        (k.TenDangNhap IS NOT NULL AND d.MaKhachHang=@MaKhachHang)
        OR (@MaKhachHang IS NULL AND k.TenDangNhap IS NULL
            AND d.MaDatVe=@MaDatVe AND h.MaHoaDon=@MaHoaDon
            AND h.MaGiaoDich COLLATE Latin1_General_100_BIN2=@MaGiaoDich
            AND DATALENGTH(@DienThoai)=10 AND k.DienThoai=@DienThoai))
    ORDER BY h.ThoiGianTiepNhan DESC, h.MaGiaoDich;
END;
GO

USE CineMaxDB;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DocBanner
AS
BEGIN
    SET NOCOUNT ON;
    SELECT b.MaBanner, a.ObjectKey, b.TieuDe, b.MoTa, b.LinkLienKet,
           b.ThoiGianBatDau, b.ThoiGianKetThuc, b.TrangThai
    FROM dbo.BANNER b JOIN dbo.TEP_ANH a ON a.MaAnh = b.MaAnh
    ORDER BY b.ThoiGianBatDau DESC, b.MaBanner DESC;
END;
GO
-- Banner trang chủ dùng chung toàn hệ thống. Lịch quản trị lưu theo giờ Việt Nam.
CREATE OR ALTER PROCEDURE dbo.sp_DocBannerCongKhai
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(7) =
        CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    SELECT b.MaBanner, a.ObjectKey, b.TieuDe, b.MoTa, b.LinkLienKet
    FROM dbo.BANNER b
    JOIN dbo.TEP_ANH a ON a.MaAnh = b.MaAnh
    WHERE b.TrangThai = N'Hiển thị' AND b.ThoiGianBatDau <= @LucNay
      AND (b.ThoiGianKetThuc IS NULL OR b.ThoiGianKetThuc > @LucNay)
    ORDER BY b.ThoiGianBatDau DESC, b.MaBanner DESC;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_CapNhatBanner
    @MaBanner INT,
    @TieuDe NVARCHAR(200),
    @MoTa NVARCHAR(MAX),
    @LinkLienKet NVARCHAR(2048),
    @ThoiGianBatDau DATETIME2(0),
    @ThoiGianKetThuc DATETIME2(0),
    @TrangThai NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.BANNER
    SET TieuDe = @TieuDe, MoTa = @MoTa, LinkLienKet = @LinkLienKet,
        ThoiGianBatDau = @ThoiGianBatDau, ThoiGianKetThuc = @ThoiGianKetThuc, TrangThai = @TrangThai
    WHERE MaBanner = @MaBanner;
    SELECT @@ROWCOUNT;
END;
GO

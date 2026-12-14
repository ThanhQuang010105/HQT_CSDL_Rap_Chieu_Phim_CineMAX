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

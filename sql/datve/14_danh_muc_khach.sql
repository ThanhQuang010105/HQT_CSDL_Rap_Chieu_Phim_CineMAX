SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF SCHEMA_ID(N'datve') IS NULL EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_PhimCongKhai @MaPhim INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SELECT p.MaPhim, p.TenPhim, p.ThoiLuong, p.GioiHanTuoi, p.TheLoai, a.ObjectKey,
           p.LinkTrailer, p.MoTa, p.DaoDien, p.DienVien, p.NgonNgu, p.QuocGia
    FROM dbo.PHIM p LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhPoster
    WHERE @MaPhim IS NULL OR p.MaPhim = @MaPhim
    ORDER BY p.MaPhim;
END;
GO

CREATE OR ALTER PROCEDURE datve.sp_DanhMucMonTheoRap @MaCumRap INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @MaCumRap IS NULL
    BEGIN
        SELECT MaCumRap, TenCumRap FROM dbo.CUM_RAP ORDER BY TenCumRap, MaCumRap;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua, MaCumRap, TenCumRap FROM dbo.CUM_RAP WHERE MaCumRap = @MaCumRap;
    IF @@ROWCOUNT = 0 RETURN;
    EXEC dv.sp_LayDanhMucBanTaiQuay @MaCumRap = @MaCumRap;
END;
GO

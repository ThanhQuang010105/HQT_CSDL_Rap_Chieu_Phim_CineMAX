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

    DECLARE @Nay DATETIME2(0) = CONVERT(DATETIME2(0), DATEADD(HOUR, 7, SYSUTCDATETIME()));
    SELECT p.MaPhim, p.TenPhim, p.ThoiLuong, p.GioiHanTuoi, p.TheLoai, a.ObjectKey,
           p.LinkTrailer, p.MoTa, p.DaoDien, p.DienVien, p.NgonNgu, p.QuocGia
    FROM dbo.PHIM p LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhPoster
    -- Suất đang bán và phim sắp chiếu dùng API chính thức của rạp.
    -- Chỉ bổ sung hồ sơ đã công bố, đã khởi chiếu, kể cả khi chưa có suất.
    WHERE (@MaPhim IS NULL OR p.MaPhim = @MaPhim)
      AND p.DangSuDung = 1 AND p.DaLuuTru = 0 AND p.ChoPhepCongBo = 1
      AND p.NgayCongBo <= @Nay AND p.NgayKhoiChieu <= CONVERT(DATE, @Nay)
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
        SELECT c.MaCumRap, c.TenCumRap, a.ObjectKey FROM dbo.CUM_RAP c
        LEFT JOIN dbo.TEP_ANH a ON a.MaAnh=c.MaAnhDaiDien
        WHERE c.TrangThai=N'Đang hoạt động' ORDER BY c.TenCumRap, c.MaCumRap;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua, MaCumRap, TenCumRap FROM dbo.CUM_RAP WHERE MaCumRap = @MaCumRap AND TrangThai=N'Đang hoạt động';
    IF @@ROWCOUNT = 0 RETURN;
    EXEC dv.sp_LayDanhMucBanTaiQuay @MaCumRap = @MaCumRap;
END;
GO

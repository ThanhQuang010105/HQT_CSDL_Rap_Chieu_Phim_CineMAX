USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DocPhimSapChieuCongKhai
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Nay DATETIME2(0) = CONVERT(DATETIME2(0), DATEADD(HOUR,7,SYSUTCDATETIME()));
    DECLARE @Json NVARCHAR(MAX) = (
    SELECT p.MaPhim AS maPhim, p.TenPhim AS tenPhim, p.TenGoc AS tenGoc,
        p.ThoiLuong AS thoiLuong, p.GioiHanTuoi AS gioiHanTuoi,
        p.DaoDien AS daoDien, p.DienVien AS dienVien, p.TheLoai AS theLoai,
        p.MoTa AS moTa, p.QuocGia AS quocGia, p.NgonNgu AS ngonNgu,
        p.LinkTrailer AS linkTrailer, p.NgayKhoiChieu AS ngayKhoiChieu, a.ObjectKey AS objectKey
    FROM dbo.PHIM p
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhPoster
    WHERE p.DangSuDung=1 AND p.DaLuuTru=0 AND p.ChoPhepCongBo=1
        AND p.NgayCongBo<=@Nay AND p.NgayKhoiChieu>CONVERT(DATE,@Nay)
    ORDER BY p.NgayKhoiChieu,p.TenPhim,p.MaPhim
    FOR JSON PATH);
    SELECT COALESCE(@Json, N'[]');
END;
GO

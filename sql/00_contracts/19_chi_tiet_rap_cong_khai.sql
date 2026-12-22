USE CineMaxDB;
GO
CREATE OR ALTER PROCEDURE datve.sp_ChiTietRapCongKhai @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @Nay DATETIME2(0)=CONVERT(DATETIME2(0),DATEADD(HOUR,7,SYSUTCDATETIME()));
    SELECT (SELECT c.MaCumRap maCumRap,c.TenCumRap tenCumRap,c.ThanhPho thanhPho,c.DiaChi diaChi,
        c.DienThoai dienThoai,c.Email email,a.ObjectKey objectKey,
        JSON_QUERY(COALESCE((SELECT b.LoaiPhong loaiPhong,b.KhungGio khungGio,b.LoaiNgay loaiNgay,b.GiaVe giaVe
            FROM dbo.BANG_GIA b WHERE b.NgayApDung<=CONVERT(DATE,@Nay) AND (b.NgayKetThuc IS NULL OR b.NgayKetThuc>=CONVERT(DATE,@Nay))
                AND EXISTS(SELECT 1 FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap=c.MaCumRap AND p.LoaiPhong=b.LoaiPhong)
            ORDER BY b.LoaiPhong,b.LoaiNgay,b.KhungGio,b.MaGia FOR JSON PATH),N'[]')) bangGia
        FROM dbo.CUM_RAP c LEFT JOIN dbo.TEP_ANH a ON a.MaAnh=c.MaAnhDaiDien
        WHERE c.MaCumRap=@MaCumRap AND c.TrangThai=N'Đang hoạt động' FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
END;
GO

-- Chỉ được cài trong project CI, khi contract chủ sở hữu chưa tồn tại.
CREATE PROCEDURE quay.sp_GhiNhanThanhToan
 @MaHoaDon INT, @PhuongThuc NVARCHAR(20), @SoTien DECIMAL(18,2), @MaGiaoDich VARCHAR(50), @MaNhanVien INT,
 @MaKetQua VARCHAR(32) OUTPUT, @MaThanhToan INT OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 SELECT @MaKetQua = 'SAI_SO_TIEN';
 IF @@TRANCOUNT = 0 OR NOT EXISTS (SELECT 1 FROM dbo.HOA_DON WHERE MaHoaDon = @MaHoaDon AND TongThanhToan = @SoTien AND TrangThai = N'Chờ thanh toán') RETURN;
 INSERT dbo.THANH_TOAN(MaHoaDon, PhuongThuc, SoTien, MaGiaoDich, MaNhanVien) VALUES(@MaHoaDon,@PhuongThuc,@SoTien,@MaGiaoDich,@MaNhanVien);
 SET @MaThanhToan = SCOPE_IDENTITY();
 UPDATE dbo.HOA_DON SET TrangThai=N'Đã thanh toán', NgayXuat=SYSDATETIME() WHERE MaHoaDon=@MaHoaDon;
 SET @MaKetQua='OK';
END;
GO
CREATE PROCEDURE quay.sp_TiepNhanHoanGiaoDichTre
 @MaGiaoDich VARCHAR(50), @MaHoaDon INT, @PhuongThuc NVARCHAR(20), @SoTienDaThu DECIMAL(18,2), @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 INSERT dbo.HOAN_GIAO_DICH_TRE(MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu,TrangThai)
 VALUES(@MaGiaoDich,@MaHoaDon,@PhuongThuc,@SoTienDaThu,N'Chờ duyệt');
 SET @MaKetQua='OK';
END;
GO
CREATE PROCEDURE dv.sp_ChotDonMonKemVeOnline @MaHoaDon INT, @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã thanh toán' WHERE MaHoaDon=@MaHoaDon AND TrangThai=N'Chờ thanh toán';
 SET @MaKetQua=CASE WHEN @@ROWCOUNT=1 THEN 'OK' ELSE 'DON_KHONG_HOP_LE' END;
END;
GO

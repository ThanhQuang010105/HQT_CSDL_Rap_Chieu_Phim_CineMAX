-- Chỉ được cài trong project CI, khi contract chủ sở hữu chưa tồn tại.
CREATE PROCEDURE dv.sp_ChotDonMonKemVeOnline @MaHoaDon INT, @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã thanh toán' WHERE MaHoaDon=@MaHoaDon AND TrangThai=N'Chờ thanh toán';
 SET @MaKetQua=CASE WHEN @@ROWCOUNT=1 THEN 'OK' ELSE 'DON_KHONG_HOP_LE' END;
END;
GO

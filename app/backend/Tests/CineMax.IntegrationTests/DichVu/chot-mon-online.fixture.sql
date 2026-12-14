SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
DECLARE @Kq VARCHAR(32);
EXEC dv.sp_ChotDonMonKemVeOnline 1,@Kq OUTPUT;
IF @Kq<>'CAN_GIAO_TAC_NGOAI' THROW 51000,'Contract must require caller transaction',1;
BEGIN TRANSACTION;
DECLARE @KH INT=(SELECT MIN(MaKhachHang) FROM dbo.KHACH_HANG),
        @Rap INT=(SELECT MIN(MaCumRap) FROM dbo.CUM_RAP),
        @Ton BIGINT=(SELECT SUM(CONVERT(BIGINT,SoLuongTon)) FROM dbo.TON_KHO),
        @BienDong INT=(SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO);
INSERT dbo.HOA_DON(TongTienGoc,TongThanhToan) VALUES(100000,100000);
DECLARE @HD INT=CONVERT(INT,SCOPE_IDENTITY());
INSERT dbo.DAT_VE(MaHoaDon,MaKhachHang,KenhDat,ThoiGianHetHan)
VALUES(@HD,@KH,N'Online',DATEADD(MINUTE,10,SYSDATETIME()));
INSERT dbo.DON_HANG_DICH_VU(MaHoaDon,MaCumRap,MaKhachHang,TongTien)
VALUES(@HD,@Rap,@KH,20000);
DECLARE @Don INT=CONVERT(INT,SCOPE_IDENTITY());
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'HOA_DON_CHUA_THANH_TOAN' THROW 51000,'Unpaid invoice accepted',1;
UPDATE dbo.HOA_DON SET TrangThai=N'Đã thanh toán',NgayXuat=SYSDATETIME() WHERE MaHoaDon=@HD;
UPDATE dbo.DAT_VE SET TrangThai=N'Đã thanh toán' WHERE MaHoaDon=@HD;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'THANH_TOAN_KHONG_HOP_LE' THROW 51000,'Missing payment accepted',1;
INSERT dbo.THANH_TOAN(MaHoaDon,PhuongThuc,SoTien) VALUES(@HD,N'QR',90000);
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'THANH_TOAN_KHONG_HOP_LE' THROW 51000,'Wrong amount accepted',1;
UPDATE dbo.THANH_TOAN SET SoTien=100000 WHERE MaHoaDon=@HD;
UPDATE dbo.DON_HANG_DICH_VU SET MaKhachHang=NULL WHERE MaDonHang=@Don;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'KHACH_HANG_KHONG_KHOP' THROW 51000,'Mismatched customer accepted',1;
UPDATE dbo.DON_HANG_DICH_VU SET MaKhachHang=@KH,TrangThai=N'Đã hủy' WHERE MaDonHang=@Don;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'DON_MON_KHONG_HOP_LE' THROW 51000,'Canceled meal was revived',1;
UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Chờ thanh toán' WHERE MaDonHang=@Don;
SAVE TRANSACTION BeforeFinalize;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'OK' OR NOT EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Don AND TrangThai=N'Đã thanh toán' AND ThoiDiemGiao IS NULL)
 THROW 51000,'Meal was not finalized',1;
IF @@TRANCOUNT<>1 THROW 51000,'Caller transaction was committed',1;
ROLLBACK TRANSACTION BeforeFinalize;
IF NOT EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Don AND TrangThai=N'Chờ thanh toán')
 THROW 51000,'Caller rollback did not restore meal',1;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'OK' THROW 51000,'Replay failed',1;
UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã giao',ThoiDiemGiao=DATEADD(SECOND,1,ThoiGianDat) WHERE MaDonHang=@Don;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'OK' OR NOT EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Don AND TrangThai=N'Đã giao')
 THROW 51000,'Replay reset delivery state',1;
IF (SELECT SUM(CONVERT(BIGINT,SoLuongTon)) FROM dbo.TON_KHO)<>@Ton OR (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO)<>@BienDong
 THROW 51000,'Finalization changed stock',1;
DELETE dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Don;
EXEC dv.sp_ChotDonMonKemVeOnline @HD,@Kq OUTPUT;
IF @Kq<>'OK' THROW 51000,'Ticket only invoice failed',1;
IF @@TRANCOUNT<>1 THROW 51000,'Transaction count changed',1;
ROLLBACK;
SELECT 'CHOT_MON_ONLINE_OK';

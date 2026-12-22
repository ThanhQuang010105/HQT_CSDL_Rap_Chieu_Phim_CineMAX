import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('email món online cho thành viên và vãng lai chỉ xếp sau chốt thu thành công', () => {
  const suffix = randomUUID().slice(0, 8);
  const fixture = readFileSync(new URL('./standalone-concessions.fixture.sql', import.meta.url), 'utf8')
    .replaceAll('CI Món riêng', 'Email food ' + suffix).replaceAll('ci.mon.', 'ci.food.' + suffix + '.');
  const result = runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
    UPDATE datve.EMAIL_DON_MON SET ThuLaiLuc=DATEADD(DAY,1,SYSUTCDATETIME()) WHERE TrangThai='CHO_GUI';
    ${fixture}
    DECLARE @Owner INT=(SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap='ci.food.${suffix}.01');
    DECLARE @Lines dv.ChiTietLapPhieuDichVu; INSERT @Lines VALUES(NULL,@combo,1);
    DECLARE @Key UNIQUEIDENTIFIER=NEWID(),@Code VARCHAR(32);
    EXEC datve.sp_TaoDonMonOnline @rap,@Owner,@Key,@Lines;
    DECLARE @Order INT=(SELECT MaDonHang FROM datve.DON_MON_ONLINE WHERE MaYeuCau=@Key),@Invoice INT,@Date DATETIME2(0);
    SELECT @Invoice=d.MaHoaDon,@Date=h.NgayLap FROM dbo.DON_HANG_DICH_VU d JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon WHERE d.MaDonHang=@Order;
    IF EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order) THROW 51000,'Unpaid order queued',1;
    SAVE TRAN BeforePayment;
    EXEC datve.sp_ChotDonMonOnline @Order,@Invoice,@Date,'EMAIL-FOOD-${suffix}',N'QR',75000,@Code OUTPUT;
    IF @Code<>'OK' THROW 51000,'Payment failed',1;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order AND Email='ci.food.${suffix}.01@cinemax.test') THROW 51000,'Member email missing',1;
    ROLLBACK TRAN BeforePayment;
    IF EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order) THROW 51000,'Email escaped rollback',1;
    EXEC datve.sp_ChotDonMonOnline @Order,@Invoice,@Date,'EMAIL-FOOD-${suffix}',N'QR',75000,@Code OUTPUT;
    EXEC datve.sp_ChotDonMonOnline @Order,@Invoice,@Date,'EMAIL-FOOD-${suffix}',N'QR',75000,@Code OUTPUT;
    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã giao' WHERE MaDonHang=@Order;
    IF (SELECT COUNT(*) FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order)<>1 THROW 51000,'Duplicate delivery email',1;
    EXEC datve.sp_NhanEmailDonMon;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order AND Khoa IS NOT NULL) THROW 51000,'Missing lease',1;

    SET @Key=NEWID();
    DECLARE @Token VARBINARY(32)=CONVERT(BINARY(32),NEWID());
    EXEC datve.sp_TaoDonMonOnline @rap,NULL,@Key,@Lines,@Token;
    SELECT @Order=MaDonHang FROM datve.DON_MON_ONLINE WHERE MaYeuCau=@Key;
    -- Snapshot thông tin nhận món của khách khác email hồ sơ để kiểm tra đúng nơi nhận.
    UPDATE dbo.DON_HANG_DICH_VU SET MaKhachHang=@Owner WHERE MaDonHang=@Order;
    UPDATE datve.DON_MON_ONLINE SET HoTenNhan=N'Guest snapshot',DienThoaiNhan='0901112233',EmailNhan='guest@example.com' WHERE MaDonHang=@Order;
    SELECT @Invoice=d.MaHoaDon,@Date=h.NgayLap FROM dbo.DON_HANG_DICH_VU d JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon WHERE d.MaDonHang=@Order;
    EXEC datve.sp_ChotDonMonOnline @Order,@Invoice,@Date,'EMAIL-GUEST-${suffix}',N'QR',75000,@Code OUTPUT;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order AND Email='guest@example.com') THROW 51000,'Wrong guest recipient',1;
    EXEC datve.sp_NhanEmailDonMon;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order AND SoLan=1) THROW 51000,'Guest email not claimed',1;
    UPDATE datve.EMAIL_DON_MON SET KhoaDen=NULL WHERE MaDonHang=@Order;
    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã hủy' WHERE MaDonHang=@Order;
    EXEC datve.sp_NhanEmailDonMon;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Order AND TrangThai='BO_QUA') THROW 51000,'Cancelled order not skipped',1;
    SELECT 'CONCESSIONS_EMAIL_OK'; ROLLBACK;`);
  assert.match(result, /CONCESSIONS_EMAIL_OK/);
});

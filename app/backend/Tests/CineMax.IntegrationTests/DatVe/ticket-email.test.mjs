import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('vé đã thanh toán xếp email đúng một lần, rollback an toàn và bỏ qua vé hủy', () => {
  const output = runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
    -- Các bộ integration trước có thể để lại email chờ; chỉ trì hoãn trong giao tác rollback này.
    UPDATE datve.EMAIL_VE SET ThuLaiLuc=DATEADD(DAY,1,SYSUTCDATETIME()) WHERE TrangThai='CHO_GUI';
    DECLARE @Now DATETIME2(0)=quay.fn_BayGio(),@Manager INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='ql.nam01');
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai) VALUES(N'CI email cinema',N'TP.HCM',N'Email test',N'Đang hoạt động');
    DECLARE @Cinema INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM(TenPhim,ThoiLuong) VALUES(N'CI email movie',100);
    DECLARE @Movie INT=SCOPE_IDENTITY();
    INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong) VALUES(@Cinema,N'Email room',N'2D Standard');
    DECLARE @Room INT=SCOPE_IDENTITY();
    INSERT dbo.BANG_GIA(LoaiPhong,KhungGio,LoaiNgay,GiaVe,NgayApDung) VALUES(N'2D Standard',N'Suất tối',N'Ngày thường',90000,CONVERT(DATE,@Now));
    DECLARE @Price INT=SCOPE_IDENTITY();
    INSERT dbo.SUAT_CHIEU(MaPhim,MaPhong,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy)
    VALUES(@Movie,@Room,@Price,@Manager,DATEADD(DAY,2,@Now),DATEADD(MINUTE,100,DATEADD(DAY,2,@Now)),DATEADD(DAY,1,@Now));
    DECLARE @Show INT=SCOPE_IDENTITY();
    INSERT dbo.GHE(MaPhong,Hang,Cot) VALUES(@Room,'A',1);
    DECLARE @Seat INT=SCOPE_IDENTITY();
    INSERT dbo.TRANG_THAI_GHE VALUES(@Show,@Seat,1);
    INSERT dbo.KHACH_HANG(HoTen,DienThoai,Email) VALUES(N'CI email guest','0908112233','guest@example.com');
    DECLARE @Customer INT=SCOPE_IDENTITY();
    INSERT dbo.HOA_DON(TongTienGoc,TongThanhToan) VALUES(90000,90000);
    DECLARE @Invoice INT=SCOPE_IDENTITY();
    INSERT dbo.DAT_VE(MaKhachHang,MaHoaDon,KenhDat,ThoiGianHetHan) VALUES(@Customer,@Invoice,N'Online',DATEADD(MINUTE,10,@Now));
    DECLARE @Booking INT=SCOPE_IDENTITY();
    INSERT dbo.VE(MaDatVe,MaSuatChieu,MaGhe,GiaVeApDung,TienThucTra) VALUES(@Booking,@Show,@Seat,90000,90000);
    IF EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Booking) THROW 51000,'Unpaid ticket was queued',1;
    SAVE TRAN BeforePayment;
    UPDATE dbo.DAT_VE SET TrangThai=N'Đã thanh toán' WHERE MaDatVe=@Booking;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Booking) THROW 51000,'Queue missing',1;
    ROLLBACK TRAN BeforePayment;
    IF EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Booking) THROW 51000,'Queue escaped rollback',1;
    UPDATE dbo.HOA_DON SET TrangThai=N'Đã thanh toán' WHERE MaHoaDon=@Invoice;
    INSERT dbo.THANH_TOAN(MaHoaDon,PhuongThuc,SoTien) VALUES(@Invoice,N'QR',90000);
    UPDATE dbo.DAT_VE SET TrangThai=N'Đã thanh toán' WHERE MaDatVe=@Booking;
    UPDATE dbo.VE SET TrangThai=N'Đã xuất' WHERE MaDatVe=@Booking;
    UPDATE dbo.DAT_VE SET TrangThai=N'Đã thanh toán' WHERE MaDatVe=@Booking;
    IF (SELECT COUNT(*) FROM datve.EMAIL_VE WHERE MaDatVe=@Booking)<>1 THROW 51000,'Duplicate queued email',1;
    EXEC datve.sp_NhanEmailVe;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Booking AND Khoa IS NOT NULL AND SoLan=1)
       THROW 51000,'Queue lease missing',1;
    EXEC datve.sp_NhanEmailVe;
    IF (SELECT SoLan FROM datve.EMAIL_VE WHERE MaDatVe=@Booking)<>1 THROW 51000,'Lease was claimed twice',1;
    UPDATE datve.EMAIL_VE SET KhoaDen=DATEADD(MINUTE,-1,SYSUTCDATETIME()) WHERE MaDatVe=@Booking;
    UPDATE dbo.DAT_VE SET TrangThai=N'Đã hủy' WHERE MaDatVe=@Booking;
    EXEC datve.sp_NhanEmailVe;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Booking AND TrangThai='BO_QUA')
       THROW 51000,'Cancelled ticket was not skipped',1;
    UPDATE datve.EMAIL_VE SET TrangThai='CHO_GUI',KhoaDen=NULL,LanGuiDau=DATEADD(HOUR,-24,SYSUTCDATETIME()) WHERE MaDatVe=@Booking;
    EXEC datve.sp_NhanEmailVe;
    IF NOT EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Booking AND TrangThai='CAN_KIEM_TRA')
       THROW 51000,'Expired idempotency window was retried',1;
    SELECT 'EMAIL_QUEUE_OK'; ROLLBACK;`);
  assert.match(output, /EMAIL_QUEUE_OK/);
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { login, readJson, request, runSql } from './test-support.mjs';

let rap, staff, product, drink, combo, session;
before(async () => {
  const suffix = randomUUID().slice(0, 8);
  const username = 'ci.expiry.' + suffix;
  [rap, staff, product, drink, combo] = runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
    INSERT dbo.CUM_RAP(TrangThai,TenCumRap,ThanhPho,DiaChi) VALUES(N'Đang hoạt động',N'CI expiry ${suffix}',N'TP.HCM',N'Test');
    DECLARE @Rap INT=SCOPE_IDENTITY(),@Manager INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='ql.nam01');
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
    SELECT N'Dịch vụ',N'CI expiry','19900101',N'Nam','${String(Date.now()).slice(-12)}','0900000001',8000000,@Rap,'${username}',MatKhauMaHoa,N'Hoạt động'
    FROM dbo.NHAN_VIEN WHERE TenDangNhap='nv.dichvu01';
    DECLARE @Staff INT=SCOPE_IDENTITY(),@Now DATETIME2(0)=CONVERT(DATETIME2(0),SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    INSERT dbo.PHAN_CONG_CA(MaNhanVien,NguoiPhanCa,MaCumRap,MaCa,NgayLam)
    SELECT @Staff,@Manager,@Rap,MaCa,DATEADD(DAY,n,CONVERT(DATE,@Now)) FROM dbo.CA_LAM CROSS JOIN (VALUES(-1),(0),(1)) t(n)
    WHERE TenCa IN(N'Demo 00–12',N'Demo 12–24');
    INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia) VALUES(N'CI expiry popcorn ${suffix}',N'Bắp',N'Phần',10000);
    DECLARE @P INT=SCOPE_IDENTITY();
    INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia) VALUES(N'CI expiry drink ${suffix}',N'Nước',N'Ly',10000);
    DECLARE @Q INT=SCOPE_IDENTITY();
    INSERT dbo.TON_KHO(MaSanPham,MaCumRap,SoLuongTon) VALUES(@P,@Rap,100),(@Q,@Rap,100);
    INSERT dbo.COMBO(TenCombo,GiaCombo) VALUES(N'CI expiry combo ${suffix}',30000);
    DECLARE @C INT=SCOPE_IDENTITY();
    INSERT dbo.CHI_TIET_COMBO VALUES(@C,@P,2),(@C,@Q,1);
    COMMIT; SELECT CONCAT(@Rap,'|',@Staff,'|',@P,'|',@Q,'|',@C);`).split('|').map(Number);
  assert.ok([rap, staff, product, drink, combo].every(id => Number.isInteger(id) && id > 0));
  session = await login(username, 'DichVu');
});

const sqlOrder = (name, actor = 'staff') => `DECLARE @Lines${name} dv.ChiTietLapPhieuDichVu;
  INSERT @Lines${name} VALUES(${product},NULL,1);
  DECLARE @Result${name} TABLE(MaDonHang INT,MaKetQua VARCHAR(32));
  INSERT @Result${name} EXEC dv.sp_TaoDonDichVu @MaCumRap=${rap},@MaNhanVien=${actor === 'staff' ? staff : 'NULL'},@ChiTiet=@Lines${name};
  DECLARE @${name} INT=(SELECT MaDonHang FROM @Result${name});
  IF @${name} IS NULL THROW 51000,'Order creation failed',1;`;
const old = name => `UPDATE dbo.DON_HANG_DICH_VU SET ThoiGianDat=DATEADD(MINUTE,-11,SYSDATETIME()) WHERE MaDonHang=@${name};`;
function check(sql) { return runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN; ${sql} ROLLBACK;`); }

test('hạn giữ hàng: trước hạn không hủy, đúng hạn hủy và gọi lại không hoàn hai lần', () => {
  check(`${sqlOrder('Order')}
    DECLARE @Code VARCHAR(32);
    UPDATE dbo.DON_HANG_DICH_VU SET ThoiGianDat=DATEADD(MINUTE,-9,SYSDATETIME()) WHERE MaDonHang=@Order;
    EXEC dv.sp_HuyPhieuDichVu @Order,${rap},${staff},@ChiKhiQuaHan=1,@TraKetQua=0,@MaKetQua=@Code OUTPUT;
    IF @Code<>'KHONG_CAN_HUY' THROW 51000,'Unexpired order cancelled',1;
    UPDATE dbo.DON_HANG_DICH_VU SET ThoiGianDat=DATEADD(MINUTE,-10,CONVERT(DATETIME2(0),DATEADD(SECOND,-1,SYSDATETIME()))) WHERE MaDonHang=@Order;
    EXEC dv.sp_HuyPhieuDichVu @Order,${rap},${staff},@ChiKhiQuaHan=1,@TraKetQua=0,@MaKetQua=@Code OUTPUT;
    IF @Code<>'OK' THROW 51000,'Expired order not cancelled',1;
    EXEC dv.sp_TuHuyPhieuQuayQuaHan;
    EXEC dv.sp_HuyPhieuDichVu @Order,${rap},${staff};
    IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham=${product})<>100
      OR (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO b JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet=b.MaChiTiet
          WHERE c.MaDonHang=@Order AND b.LoaiBienDong=N'Hoàn trả')<>1 THROW 51000,'Refund was not exactly once',1;`);
});

test('hoàn theo snapshot combo đã trừ, không dùng công thức mới', () => {
  check(`DECLARE @Lines dv.ChiTietLapPhieuDichVu; INSERT @Lines VALUES(NULL,${combo},2);
    DECLARE @Result TABLE(MaDonHang INT,MaKetQua VARCHAR(32));
    INSERT @Result EXEC dv.sp_TaoDonDichVu @MaCumRap=${rap},@MaNhanVien=${staff},@ChiTiet=@Lines;
    DECLARE @Order INT=(SELECT MaDonHang FROM @Result); ${old('Order')}
    UPDATE dbo.CHI_TIET_COMBO SET SoLuong=10 WHERE MaCombo=${combo};
    EXEC dv.sp_TuHuyPhieuQuayQuaHan;
    IF EXISTS(SELECT 1 FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham IN(${product},${drink}) AND SoLuongTon<>100)
      THROW 51000,'Combo snapshot was not restored',1;`);
});

test('job bỏ qua phiếu mới, phiếu đã thu/giao, món kèm hóa đơn vé và đơn online', () => {
  check(`${sqlOrder('Young')} ${sqlOrder('Paid')} ${sqlOrder('Ticket')} ${sqlOrder('Online', 'online')}
    EXEC dv.sp_XacNhanThanhToanTaiQuay @Paid,${rap},${staff},N'Tiền mặt',10000;
    INSERT dbo.HOA_DON(TongTienGoc,TongThanhToan,TrangThai) VALUES(10000,10000,N'Chờ thanh toán');
    DECLARE @Invoice INT=SCOPE_IDENTITY();
    UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon=@Invoice WHERE MaDonHang=@Ticket;
    ${old('Paid')} ${old('Ticket')} ${old('Online')}
    EXEC dv.sp_TuHuyPhieuQuayQuaHan;
    IF EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang IN(@Young,@Paid,@Ticket,@Online) AND TrangThai=N'Đã hủy')
      THROW 51000,'Unrelated order was cancelled',1;
    IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham=${product})<>96
      THROW 51000,'Unrelated stock changed',1;`);
});

test('snapshot lỗi giữ nguyên phiếu/tồn và không chặn job xử lý phiếu tiếp theo', () => {
  check(`${sqlOrder('Broken')} ${sqlOrder('Good')} ${old('Broken')} ${old('Good')}
    DELETE b FROM dbo.BIEN_DONG_KHO b JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet=b.MaChiTiet WHERE c.MaDonHang=@Broken;
    EXEC dv.sp_TuHuyPhieuQuayQuaHan;
    IF (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Broken)<>N'Chờ thanh toán'
      OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Good)<>N'Đã hủy'
      OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham=${product})<>99
      THROW 51000,'Invalid snapshot changed stock or blocked another order',1;`);
});

test('phân lô tiếp tục sau phiếu lỗi thay vì lặp mãi đầu hàng đợi', () => {
  check(`${sqlOrder('Broken')} ${sqlOrder('Good')} ${old('Broken')} ${old('Good')}
    DELETE b FROM dbo.BIEN_DONG_KHO b JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet=b.MaChiTiet WHERE c.MaDonHang=@Broken;
    DECLARE @Batch TABLE(SoPhieuDaHuy INT,SoPhieuBoQua INT,MaCuoiDaXet INT); DECLARE @After INT=@Broken-1;
    INSERT @Batch EXEC dv.sp_TuHuyPhieuQuayQuaHan @SoPhieuToiDa=1,@SauMaDonHang=@After;
    SELECT @After=MaCuoiDaXet FROM @Batch;
    IF @After<>@Broken THROW 51000,'Batch cursor did not advance past broken order',1;
    EXEC dv.sp_TuHuyPhieuQuayQuaHan @SoPhieuToiDa=1,@SauMaDonHang=@After;
    IF (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Good)<>N'Đã hủy'
      THROW 51000,'Broken batch starved the following order',1;`);
});

test('thanh toán kiểm tra hạn bên trong khóa phiếu, không lập hóa đơn khi đã hết hạn', () => {
  const result = check(`${sqlOrder('Order')} ${old('Order')}
    EXEC dv.sp_XacNhanThanhToanTaiQuay @Order,${rap},${staff},N'Tiền mặt',10000;
    IF EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@Order AND (MaHoaDon IS NOT NULL OR TrangThai<>N'Đã hủy'))
      OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham=${product})<>100
      THROW 51000,'Expired payment changed invoice or stock',1;`);
  assert.match(result, /PHIEU_DA_HET_HAN/);
});

const path = id => `/api/dichvu/phieu/${id}`;
async function create() {
  const result = await readJson(await request('/api/dichvu/phieu', { ...session, body: { mon: [{ maSanPham: product, soLuong: 1 }] } }), 201);
  return result.maDonHang;
}
function expire(id) { runSql(`UPDATE dbo.DON_HANG_DICH_VU SET ThoiGianDat=DATEADD(MINUTE,-11,SYSDATETIME()) WHERE MaDonHang=${id};`); }
function assertRefund(id) {
  const state = runSql(`SET NOCOUNT ON; SELECT CONCAT(d.TrangThai,'|',COUNT(b.MaChiTiet)) FROM dbo.DON_HANG_DICH_VU d
    JOIN dbo.CHI_TIET_DON_HANG c ON c.MaDonHang=d.MaDonHang LEFT JOIN dbo.BIEN_DONG_KHO b ON b.MaChiTiet=c.MaChiTiet AND b.LoaiBienDong=N'Hoàn trả'
    WHERE d.MaDonHang=${id} GROUP BY d.TrangThai;`);
  assert.equal(state, 'Đã hủy|1');
}

test('đọc phiếu quá hạn tự hủy, trả trạng thái mới; đọc lại không hoàn thêm', async () => {
  const id = await create();
  const initial = await readJson(await request(path(id) + '/thanh-toan', session), 200);
  assert.ok(initial.phieu.soGiayConLai > 0 && initial.phieu.soGiayConLai <= 600);
  expire(id);
  for (let i = 0; i < 2; i++) {
    const current = await readJson(await request(path(id) + '/thanh-toan', session), 200);
    assert.equal(current.phieu.trangThai, 'Đã hủy');
  }
  assertRefund(id);
});

test('hủy, thanh toán và job tranh cùng phiếu hết hạn chỉ hoàn một lần', async () => {
  const id = await create(); expire(id);
  const outcomes = await Promise.all([
    request(path(id) + '/huy', { ...session, method: 'POST' }),
    request(path(id) + '/thanh-toan', { ...session, body: { phuongThuc: 'Tiền mặt', soTien: 10000 } }),
    Promise.resolve().then(() => runSql('EXEC dv.sp_TuHuyPhieuQuayQuaHan;')),
  ]);
  assert.equal(outcomes[0].status, 200);
  const payment = await readJson(outcomes[1], 409);
  assert.ok(['PHIEU_DA_HET_HAN', 'PHIEU_KHONG_CHO_THANH_TOAN'].includes(payment.maKetQua));
  assertRefund(id);
});

test('job nền hoàn tồn cho phiếu bỏ dở mà không cần mở lại trình duyệt', async () => {
  const id = await create(); expire(id);
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    const state = runSql(`SET NOCOUNT ON; SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=${id};`);
    if (state === 'Đã hủy') { assertRefund(id); return; }
    await setTimeout(1500);
  }
  assert.fail('Background cleanup did not cancel the abandoned order within 45 seconds');
});

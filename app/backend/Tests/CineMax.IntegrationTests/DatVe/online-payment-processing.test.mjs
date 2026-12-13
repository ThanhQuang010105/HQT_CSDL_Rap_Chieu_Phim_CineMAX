import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

const sql = text => runSql('SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;\n' + text);
const fixture = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const installed = [];
let show, cinema, product, member, demoExpiry;
const cookies = response => response.headers.getSetCookie().map(x => x.split(';')[0]).join('; ');

before(async () => {
  [show, , cinema, product] = sql(fixture('./booking-concessions.fixture.sql')).split('|').map(Number);
  for (const batch of fixture('./payment-contracts.fixture.sql').split(/^GO\s*$/im)) {
    const name = batch.match(/CREATE PROCEDURE ([\w.]+)/)?.[1];
    if (!name || sql(`SELECT IIF(OBJECT_ID(N'${name}',N'P') IS NULL,0,1);`) === '1') continue;
    sql('GO\n' + batch);
    installed.push(name);
  }
  const auth = await request('/api/auth/khach-hang/login', { body: { tenDangNhap:'ci.f2.01', matKhau:'CineMax@123' } });
  await readJson(auth, 200);
  member = cookies(auth);
  demoExpiry = (await readJson(await request('/api/datve/ping'), 200)).moPhongHetHan;
});
after(() => { for (const name of installed) sql('DROP PROCEDURE ' + name); });

async function book(isMember, saveGuest = true) {
  const seat = Number(sql(`SELECT TOP(1) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND TrangThaiGhe=0 ORDER BY MaGhe DESC;`));
  const res = await request('/api/datve/phieu', { cookie:isMember ? member : undefined,
    body:{ maSuatChieu:show,danhSachMaGhe:[seat],yeuCauDangNhap:isMember } });
  const booking = (await readJson(res,200)).phieuDat;
  const cookie = isMember ? member : cookies(res);
  const path = '/api/datve/phieu/' + booking.maDatVe;
  if (!isMember && saveGuest) await readJson(await request(path+'/khach-vang-lai',{method:'PUT',cookie,
    body:{hoTenKhachVangLai:'QA F3',dienThoaiKhachVangLai:'0931888119'}}),200);
  return {booking,cookie,path,seat};
}
const stock = () => sql(`SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${cinema} AND MaSanPham=${product};`);

test('khi có đủ SP, thu Online và chốt vé tại quầy đều đòi hỏi lưu khách trước', async () => {
  const { booking, path, cookie } = await book(false, false);
  const body = { phuongThuc: 'QR', maYeuCau: randomUUID() };
  const response = await request(path + '/thanh-toan', { cookie, body });
  assert.equal((await readJson(response, 409)).maKetQua, 'CHUA_LUU_THONG_TIN_KHACH');
  assert.equal(sql(`SELECT COUNT(*) FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe = ${booking.maDatVe};`), '0');
  assert.equal(sql(`BEGIN TRANSACTION;
    DECLARE @k VARCHAR(32);
    EXEC datve.sp_CapNhatTrangThaiDatVe ${booking.maDatVe}, N'Đã thanh toán', @k OUTPUT;
    SELECT CONCAT(@k, '|', @@TRANCOUNT, '|', XACT_STATE());
    ROLLBACK;`), 'CHUA_LUU_THONG_TIN_KHACH|1|1');

  const contact = { hoTenKhachVangLai: 'QA Lưu khách', dienThoaiKhachVangLai: '0931888124' };
  const save = () => request(path + '/khach-vang-lai', { method: 'PUT', cookie, body: contact });
  const saved = (await readJson(await save(), 200)).phieuDat;
  const repeated = (await readJson(await save(), 200)).phieuDat;
  assert.ok(saved.maKhachHang > 0);
  assert.equal(repeated.maKhachHang, saved.maKhachHang);
  assert.equal(repeated.thoiGianHetHan, booking.thoiGianHetHan);
  assert.equal(repeated.trangThaiHoaDon, 'Chờ thanh toán');
  const result = await readJson(await request(path + '/thanh-toan', { cookie, body }), 200);
  assert.equal(result.phieuDat.maKhachHang, saved.maKhachHang);
  assert.equal(result.phieuDat.trangThaiPhieu, 'Đã thanh toán');
});

test('thành viên thu đúng vé + món một lần, hai POST đồng thời và xem lại theo phiên',async()=>{
  const {booking,cookie,path,seat}=await book(true);
  const order = (await readJson(await request(path+'/dich-vu',{cookie,body:{danhSachMon:[{maSanPham:product,soLuong:1}],yeuCauDangNhap:true}}),200)).phieuDat;
  const oldStock=stock();
  const body={phuongThuc:'Thẻ',maYeuCau:randomUUID(),yeuCauDangNhap:true};
  const [a,b]=await Promise.all([1,2].map(async()=>readJson(await request(path+'/thanh-toan',{cookie,body}),200)));
  assert.deepEqual([a.maKetQua,b.maKetQua].sort(),['DA_GHI_NHAN','OK']);
  assert.equal(a.maThanhToan,b.maThanhToan);
  assert.equal(a.phieuDat.thanhToan.soTien,order.tongThanhToan);
  assert.match(a.phieuDat.thanhToan.maGiaoDich, /^GD[0-9]{14}[a-f0-9]{12}$/i);
  assert.equal(sql(`SELECT MaGiaoDich FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe=${booking.maDatVe};`),
    a.phieuDat.thanhToan.maGiaoDich);
  // Mất kết quả cục bộ sau commit. TV3 phải trả giao dịch cũ, không bán ghế lần hai.
  sql(`UPDATE datve.SU_KIEN_THU_ONLINE SET KetQua=NULL,MaThanhToan=NULL WHERE MaDatVe=${booking.maDatVe};`);
  const replay=await readJson(await request(path+'/thanh-toan',{cookie,body}),200);
  assert.equal(replay.maKetQua,'DA_GHI_NHAN');
  assert.equal(replay.maThanhToan,a.maThanhToan);
  assert.equal(a.phieuDat.donDichVu.trangThai,'Đã thanh toán');
  assert.equal(a.phieuDat.danhSachVe[0].trangThai,'Đã xuất');
  assert.equal(stock(),oldStock);
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`),'2');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon} AND MaNhanVien IS NULL;`),'1');
  const rows=await readJson(await request('/api/datve/ve-da-xuat',{cookie}),200);
  assert.ok(rows.some(x=>x.maDatVe===booking.maDatVe));
  assert.equal((await request('/api/datve/ve-da-xuat')).status,401);
  assert.equal((await request(path+'/thanh-toan',{cookie,body:{...body,phuongThuc:'QR'}})).status,409);
});

test('vãng lai thanh toán hoặc hủy cùng lúc, kết quả cuối đồng bộ vé, ghế và tiền', async () => {
  const { booking, path, cookie, seat } = await book(false);
  const [pay, cancel] = await Promise.all([
    request(path + '/thanh-toan', { cookie, body: { phuongThuc: 'Ví điện tử', maYeuCau: randomUUID() } }),
    request(path + '/huy', { cookie, body: {} }),
  ]);
  assert.deepEqual([pay.status, cancel.status].sort(), [200, 409]);
  const final = await readJson(await request(path, { cookie }), 200);
  const sold = pay.status === 200;
  assert.equal(final.trangThaiPhieu, sold ? 'Đã thanh toán' : 'Đã hủy');
  assert.equal(final.trangThaiHoaDon, final.trangThaiPhieu);
  assert.equal(final.danhSachVe[0].trangThai, sold ? 'Đã xuất' : 'Đã hủy');
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`), sold ? '2' : '0');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`), sold ? '1' : '0');
  assert.equal((await request(path, { cookie: member })).status, 403);
  const memberTickets = await readJson(await request('/api/datve/ve-da-xuat', { cookie: member }), 200);
  assert.ok(memberTickets.every(row => row.maDatVe !== booking.maDatVe));
});

test('đã thu nhưng bán ghế lỗi, phục hồi sau hết hạn chỉ ghi một yêu cầu hoàn',async()=>{
  const {booking,cookie,path}=await book(false);
  const room=Number(sql(`SELECT MaPhong FROM dbo.SUAT_CHIEU WHERE MaSuatChieu=${show};`));
  const old=sql(`SELECT TrangThai FROM dbo.PHONG_CHIEU WHERE MaPhong=${room};`);
  assert.notEqual(old,'Bảo trì');
  try {
    sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Bảo trì' WHERE MaPhong=${room};`);
    const res=await readJson(await request(path+'/thanh-toan',{cookie,body:{phuongThuc:'QR',maYeuCau:randomUUID()}}),409);
    assert.equal(res.maKetQua,'THU_LAI');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`),'0');
    assert.equal(sql(`SELECT COUNT(*) FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe=${booking.maDatVe} AND KetQua IS NULL;`),'1');
    const edit = await request(path + '/khach-vang-lai', {
      method: 'PUT', cookie, body: { hoTenKhachVangLai: 'Sửa sau thu', dienThoaiKhachVangLai: '0931888130' },
    });
    assert.equal((await readJson(edit, 409)).maKetQua, 'PHIEU_DANG_THANH_TOAN');
    assert.equal(sql(`SELECT kh.DienThoai FROM dbo.DAT_VE d JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = d.MaKhachHang
      WHERE d.MaDatVe = ${booking.maDatVe};`), '0931888119');
    assert.equal((await request(path+'/huy',{body:{moPhongHetHan:true,yeuCauDangNhap:true}})).status,401);
    if (demoExpiry) {
      assert.equal((await request(path+'/huy',{cookie:member,body:{moPhongHetHan:true}})).status,403);
      await readJson(await request(path+'/huy',{cookie,body:{moPhongHetHan:true}}),200);
    } else {
      assert.equal((await request(path+'/huy',{cookie,body:{moPhongHetHan:true}})).status,404);
      sql(`UPDATE dbo.DAT_VE SET ThoiGianHetHan=ThoiGianDat WHERE MaDatVe=${booking.maDatVe} AND KenhDat=N'Online';
        EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe=${booking.maDatVe};`);
    }
    sql(`DECLARE @k VARCHAR(32),@tt INT;
      EXEC datve.sp_XuLySuKienThuOnline ${booking.maDatVe},@k OUTPUT,@tt OUTPUT;
      EXEC datve.sp_XuLySuKienThuOnline ${booking.maDatVe},@k OUTPUT,@tt OUTPUT;`);
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${booking.maHoaDon} AND SoTienDaThu=${booking.tongThanhToan} AND TrangThai=N'Chờ duyệt';`),'1');
    assert.equal(sql(`SELECT TrangThai FROM dbo.DAT_VE WHERE MaDatVe=${booking.maDatVe};`),'Hết hạn');
  } finally {sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'${old.replaceAll("'","''")}' WHERE MaPhong=${room};`);}
});

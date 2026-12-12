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

async function book(isMember) {
  const seat = Number(sql(`SELECT TOP(1) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND TrangThaiGhe=0 ORDER BY MaGhe DESC;`));
  const res = await request('/api/datve/phieu', { cookie:isMember ? member : undefined,
    body:{ maSuatChieu:show,danhSachMaGhe:[seat],yeuCauDangNhap:isMember } });
  const booking = (await readJson(res,200)).phieuDat;
  const cookie = isMember ? member : cookies(res);
  const path = '/api/datve/phieu/' + booking.maDatVe;
  if (!isMember) await readJson(await request(path+'/khach-vang-lai',{method:'PUT',cookie,
    body:{hoTenKhachVangLai:'QA F3',dienThoaiKhachVangLai:'0931888119'}}),200);
  return {booking,cookie,path,seat};
}
const stock = () => sql(`SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${cinema} AND MaSanPham=${product};`);

test('thành viên thu đúng vé + món một lần, hai POST đồng thời và xem lại theo phiên',async()=>{
  const {booking,cookie,path,seat}=await book(true);
  const order = (await readJson(await request(path+'/dich-vu',{cookie,body:{danhSachMon:[{maSanPham:product,soLuong:1}],yeuCauDangNhap:true}}),200)).phieuDat;
  const oldStock=stock();
  const body={phuongThuc:'Thẻ',maYeuCau:randomUUID(),yeuCauDangNhap:true};
  const [a,b]=await Promise.all([1,2].map(async()=>readJson(await request(path+'/thanh-toan',{cookie,body}),200)));
  assert.deepEqual([a.maKetQua,b.maKetQua].sort(),['DA_GHI_NHAN','OK']);
  assert.equal(a.maThanhToan,b.maThanhToan);
  assert.equal(a.phieuDat.thanhToan.soTien,order.tongThanhToan);
  assert.notEqual(a.phieuDat.thanhToan.maGiaoDich,body.maYeuCau);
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

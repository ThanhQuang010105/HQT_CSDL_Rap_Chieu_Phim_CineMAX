import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, test } from 'node:test';
import { request, readJson, runSql } from '../DichVu/test-support.mjs';

let rap, nuoc, bap, combo, customer, other;
const base = '/api/datve/mon-rieng';
async function login(name) {
  const response = await request('/api/auth/khach-hang/login', { body: { tenDangNhap: name, matKhau: 'CineMax@123' } });
  await readJson(response, 200);
  return response.headers.getSetCookie().map(row => row.split(';', 1)[0]).join('; ');
}
const stock = id => Number(runSql(`SET NOCOUNT ON; SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${rap} AND MaSanPham=${id};`));
const payload = (items = [{ maCombo: combo, soLuong: 1 }]) => ({ maCumRap: rap, maYeuCau: randomUUID(), danhSachMon: items });
async function create(body = payload(), cookie = customer) {
  return (await readJson(await request(base, { cookie, body }), 200)).donHang;
}
async function cancel(id) { return readJson(await request(`${base}/${id}/huy`, { cookie: customer, body: {} }), 200); }
before(async () => {
  [rap, nuoc, bap, combo] = runSql(readFileSync(new URL('./standalone-concessions.fixture.sql', import.meta.url), 'utf8')).split('|').map(Number);
  assert.ok(combo > 0);
  customer = await login('ci.mon.01'); other = await login('ci.mon.02');
});

test('đơn riêng yêu cầu phiên sở hữu và không cho khách khác đọc, thu hoặc hủy', async () => {
  await readJson(await request(base, { body: payload() }), 401);
  const order = await create();
  for (const [suffix, body] of [['', undefined], ['/huy', {}], ['/thanh-toan', { phuongThuc: 'QR', maYeuCau: randomUUID() }]])
    await readJson(await request(`${base}/${order.maDonHang}${suffix}`, { cookie: other, body }), 404);
  assert.equal((await readJson(await request(base, { cookie: other }), 200)).some(row => row.maDonHang === order.maDonHang), false);
  await cancel(order.maDonHang);
});

test('tạo lại cùng yêu cầu chỉ có một đơn, giá server và trừ kho đúng thành phần', async () => {
  const beforeStock = stock(nuoc);
  const body = payload([{ maCombo: combo, soLuong: 1, donGia: 1 }, { maSanPham: nuoc, soLuong: 1 }]);
  const [one, two] = await Promise.all([create(body), create(body)]);
  assert.equal(one.maDonHang, two.maDonHang);
  assert.equal(one.tongTien, 95000);
  assert.equal(stock(nuoc), beforeStock - 3);
  assert.equal(new Date(one.thoiGianHetHan) - new Date(one.thoiGianDat), 600000);
  await readJson(await request(base, { cookie: customer, body: { ...body, danhSachMon: [{ maSanPham: nuoc, soLuong: 2 }] } }), 409);
  await cancel(one.maDonHang); await cancel(one.maDonHang);
  assert.equal(stock(nuoc), beforeStock);
});

test('validation từ chối món rỗng, XOR sai, số lượng vượt hạn và không tạo hóa đơn', async () => {
  const beforeStock = stock(nuoc);
  for (const items of [[], [{ maSanPham: nuoc, maCombo: combo, soLuong: 1 }], [{ maSanPham: nuoc, soLuong: 100 }], [{ maSanPham: nuoc, soLuong: 80 }, { maSanPham: nuoc, soLuong: 30 }]])
    await readJson(await request(base, { cookie: customer, body: payload(items) }), 400);
  assert.equal(stock(nuoc), beforeStock);
});

test('hai khách cùng mua món cuối: một đơn thành công, không bán âm tồn kho', async () => {
  runSql(`UPDATE dbo.TON_KHO SET SoLuongTon=1 WHERE MaCumRap=${rap} AND MaSanPham=${nuoc};`);
  const responses = await Promise.all([customer, other].map(cookie => request(base, { cookie, body: payload([{ maSanPham: nuoc, soLuong: 1 }]) })));
  assert.deepEqual(responses.map(row => row.status).sort(), [200, 409]);
  assert.equal(stock(nuoc), 0);
  const index = responses.findIndex(row => row.status === 200);
  const order = (await responses[index].json()).donHang;
  await readJson(await request(`${base}/${order.maDonHang}/huy`, { cookie: [customer, other][index], body: {} }), 200);
  assert.equal(stock(nuoc), 1);
  runSql(`UPDATE dbo.TON_KHO SET SoLuongTon=100 WHERE MaCumRap=${rap} AND MaSanPham=${nuoc};`);
});

test('thanh toán giả lập lặp lại chỉ ghi một khoản thu, nhận món đúng một lần', async () => {
  const order = await create();
  const body = { phuongThuc: 'QR', maYeuCau: randomUUID() };
  const paid = await Promise.all([1, 2].map(async () => readJson(await requestPayment(order, body), 200)));
  assert.ok(paid.every(row => row.donHang.trangThai === 'Đã thanh toán'));
  assert.equal(Number(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${order.maHoaDon};`)), 1);
  await readJson(await request(`${base}/${order.maDonHang}/huy`, { cookie: customer, body: {} }), 409);
  runSql(`EXEC dv.sp_XuLyGiaoMon ${order.maHoaDon},${rap},1; EXEC dv.sp_XuLyGiaoMon ${order.maHoaDon},${rap},1;`);
  const fresh = await readJson(await request(`${base}/${order.maDonHang}`, { cookie: customer }), 200);
  assert.equal(fresh.donHang.trangThai, 'Đã giao');
});
async function requestPayment(order, body) { return request(`${base}/${order.maDonHang}/thanh-toan`, { cookie: customer, body }); }

test('hết hạn hoàn kho theo nhật ký cũ, khoản thu trễ chuyển hoàn và phát lại không nhân đôi', async () => {
  const beforeStock = stock(nuoc);
  const order = await create();
  runSql(`UPDATE dbo.CHI_TIET_COMBO SET SoLuong=3 WHERE MaCombo=${combo} AND MaSanPham=${nuoc};
    UPDATE datve.DON_MON_ONLINE SET ThoiGianHetHan=DATEADD(SECOND,-1,quay.fn_BayGio()) WHERE MaDonHang=${order.maDonHang};`);
  const fresh = (await readJson(await request(`${base}/${order.maDonHang}`, { cookie: customer }), 200)).donHang;
  assert.equal(fresh.lyDoHuy, 'HET_HAN'); assert.equal(stock(nuoc), beforeStock);
  await cancel(order.maDonHang); assert.equal(stock(nuoc), beforeStock);
  const tx = 'CI-MON-LATE-' + randomUUID();
  const finalize = `DECLARE @kq VARCHAR(32); EXEC datve.sp_ChotDonMonOnline ${order.maDonHang},${order.maHoaDon},'${order.ngayLap}','${tx}',N'QR',${order.tongTien},@kq OUTPUT; SELECT @kq;`;
  assert.match(runSql(finalize), /DA_CHUYEN_HOAN/); assert.match(runSql(finalize), /DA_CHUYEN_HOAN/);
  assert.equal(Number(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich='${tx}';`)), 1);
  assert.equal(Number(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${order.maHoaDon};`)), 0);
  assert.equal((await readJson(await request(`${base}/${order.maDonHang}`, { cookie: customer }), 200)).donHang.hoanTien[0].trangThai, 'Chờ duyệt');
  runSql(`UPDATE dbo.CHI_TIET_COMBO SET SoLuong=2 WHERE MaCombo=${combo} AND MaSanPham=${nuoc};`);
});

test('khách vãng lai lưu thông tin, thanh toán, xem lại đơn bằng phiên và không lộ cho phiên khác', async () => {
  const prepare = await request(`${base}/phien`, { body: {} });
  await readJson(prepare, 204);
  const guest = prepare.headers.getSetCookie().map(row => row.split(';', 1)[0]).join('; ');
  assert.ok(guest);
  const body = payload([{ maSanPham: nuoc, soLuong: 1 }]);
  const order = await create(body, guest);
  assert.equal(order.maKhachHang, null);
  assert.equal((await create(body, guest)).maDonHang, order.maDonHang);
  const pay = { phuongThuc: 'QR', maYeuCau: randomUUID() };
  assert.equal((await readJson(await request(`${base}/${order.maDonHang}/thanh-toan`, { cookie: guest, body: pay }), 409)).maKetQua, 'CHUA_LUU_THONG_TIN_KHACH');
  const info = { hoTenKhachVangLai: 'Khách món vãng lai', dienThoaiKhachVangLai: '09' + randomInt(10000000, 99999999), emailKhachVangLai: null };
  await readJson(await request(`${base}/${order.maDonHang}/khach-vang-lai`, { cookie: guest, method: 'PUT', body: { ...info, dienThoaiKhachVangLai: '123' } }), 400);
  const saved = (await readJson(await request(`${base}/${order.maDonHang}/khach-vang-lai`, { cookie: guest, method: 'PUT', body: info }), 200)).donHang;
  assert.equal(saved.tenKhachHang, info.hoTenKhachVangLai); assert.equal(saved.dienThoai, info.dienThoaiKhachVangLai);
  const paid = await readJson(await request(`${base}/${order.maDonHang}/thanh-toan`, { cookie: guest, body: pay }), 200);
  assert.equal(paid.donHang.trangThai, 'Đã thanh toán');
  assert.equal((await readJson(await request(`${base}/${order.maDonHang}`, { cookie: guest }), 200)).donHang.trangThai, 'Đã thanh toán');
  for (const cookie of [undefined, other, 'cinemax.kh.mon=1.invalid']) {
    await readJson(await request(`${base}/${order.maDonHang}`, { cookie }), 404);
    await readJson(await request(`${base}/${order.maDonHang}/khach-vang-lai`, { cookie, method: 'PUT', body: info }), cookie === other ? 403 : 400);
  }
  assert.ok((await readJson(await request(base, { cookie: guest }), 200)).some(row => row.maDonHang === order.maDonHang));
  assert.equal((await readJson(await request(base), 200)).some(row => row.maDonHang === order.maDonHang), false);
  await readJson(await request(`${base}/${order.maDonHang}/khach-vang-lai`, { cookie: guest, method: 'PUT', body: info }), 409);
});

test('khởi động lại phục hồi biên nhận đã thu, tự hủy đơn quá hạn và đối soát khoản trễ', async () => {
  const prepared = await request(`${base}/phien`, { body: {} });
  await readJson(prepared, 204);
  const guest = prepared.headers.getSetCookie().map(row => row.split(';', 1)[0]).join('; ');
  let one = await create(payload([{ maSanPham: nuoc, soLuong: 1 }]), guest);
  one = (await readJson(await request(`${base}/${one.maDonHang}/khach-vang-lai`, { cookie: guest, method: 'PUT', body: {
    hoTenKhachVangLai: 'Khách khôi phục vãng lai', dienThoaiKhachVangLai: '09' + randomInt(10000000, 99999999),
  } }), 200)).donHang;
  const late = await create(payload([{ maSanPham: nuoc, soLuong: 1 }]));
  runSql(`UPDATE datve.DON_MON_ONLINE SET ThoiGianHetHan=DATEADD(SECOND,-1,quay.fn_BayGio()) WHERE MaDonHang=${late.maDonHang};`);
  const docker = args => {
    const result = spawnSync('docker', args, { encoding: 'utf8', timeout: 60000 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout.trim();
  };
  const target = '/app/App_Data/cong-thanh-toan-gia-lap/giao-dich.json';
  const container = docker(['compose', 'ps', '-aq', 'api']);
  const folder = mkdtempSync(join(tmpdir(), 'cinemax-mon-recovery-'));
  const file = join(folder, 'giao-dich.json');
  docker(['compose', 'stop', 'api']);
  try {
    docker(['cp', `${container}:${target}`, file]);
    const rows = JSON.parse(readFileSync(file, 'utf8'));
    for (const order of [one, late]) rows.push({
      MaYeuCau: randomUUID(), MaGiaoDich: 'CI-RECOVER-' + randomUUID(),
      MaThamChieu: `MON-${order.maDonHang}-${order.maHoaDon}-${order.ngayLap.replace(/\D/g, '').slice(0, 14)}`,
      MaHoaDon: order.maHoaDon, PhuongThuc: 'QR', SoTienDaThu: order.tongTien,
      TrangThai: 'Thành công', ThoiGianThu: new Date().toISOString(), DaXuLyXong: false,
    });
    writeFileSync(file, JSON.stringify(rows));
    docker(['cp', file, `${container}:${target}`]);
  } finally {
    docker(['compose', 'start', 'api']);
    if (existsSync(file)) unlinkSync(file);
    rmdirSync(folder);
  }
  let restored, expired;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      restored = (await readJson(await request(`${base}/${one.maDonHang}`, { cookie: guest }), 200)).donHang;
      expired = (await readJson(await request(`${base}/${late.maDonHang}`, { cookie: customer }), 200)).donHang;
      if (restored.trangThai === 'Đã thanh toán' && expired.hoanTien.length) break;
    } catch { /* Chờ API khởi động và job đọc lại biên nhận. */ }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  assert.equal(restored?.trangThai, 'Đã thanh toán');
  assert.equal(expired?.trangThai, 'Đã hủy');
  assert.equal(expired?.hoanTien[0]?.trangThai, 'Chờ duyệt');
  const adminResponse = await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: 'admin', matKhau: 'CineMax@123' } });
  await readJson(adminResponse, 200);
  const adminCookie = adminResponse.headers.getSetCookie().map(row => row.split(';', 1)[0]).join('; ');
  const refundCode = expired.hoanTien[0].maGiaoDich;
  const approve = () => request('/api/quan-tri/hoan-thu-tre/duyet', { cookie: adminCookie, body: { maGiaoDich: refundCode } });
  await readJson(await approve(), 200);
  await readJson(await approve(), 200);
  for (let attempt = 0; attempt < 100; attempt++) {
    expired = (await readJson(await request(`${base}/${late.maDonHang}`, { cookie: customer }), 200)).donHang;
    if (expired.hoanTien[0]?.trangThai === 'Đã hoàn') break;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.equal(expired.hoanTien[0]?.trangThai, 'Đã hoàn');
  assert.ok(expired.hoanTien[0]?.thoiGianHoan);
  await readJson(await approve(), 200);
  const refunds = JSON.parse(docker(['compose', 'exec', '-T', 'api', 'cat', '/app/App_Data/cong-thanh-toan-gia-lap/hoan-ve.json']));
  assert.equal(refunds.filter(row => row.MaGiaoDich === refundCode).length, 1);

  assert.equal(Number(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${one.maHoaDon};`)), 1);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID, randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { readJson, request } from '../DichVu/test-support.mjs';
import { sql, setupCheckout } from './online-payment-support.mjs';

const base = '/api/auth/khach-hang/';
const mail = process.env.CINEMAX_TEST_MAILPIT;
const send = (route, body, cookie) => request(base + route, { cookie, body, method: route === 'ho-so' ? 'PUT' : 'POST' });
const get = async path => readJson(await request('/api/datve/' + path), 200);

test('phim theo mã và danh mục món thật, chặn ghi món riêng khi thiếu phiên', async () => {
  const [published, draft] = sql(`
    DECLARE @Now DATETIME2(0) = DATEADD(HOUR,7,SYSUTCDATETIME());
    INSERT dbo.PHIM (TenPhim,ThoiLuong,ChoPhepCongBo,NgayCongBo,NgayKhoiChieu)
      VALUES (N'CI TV2 công khai',95,1,DATEADD(DAY,-1,@Now),CONVERT(DATE,@Now));
    DECLARE @Id INT = SCOPE_IDENTITY();
    INSERT dbo.PHIM (TenPhim,ThoiLuong) VALUES (N'CI TV2 nháp',95);
    SELECT CONCAT(@Id,'|',SCOPE_IDENTITY());`).split('|').map(Number);
  const films = await get('phim');
  assert.ok(films.some(p => p.maPhim === published));
  assert.deepEqual(await get('phim/' + published), films.find(p => p.maPhim === published));
  assert.ok(!films.some(p => p.maPhim === draft));
  assert.equal((await request('/api/datve/phim/' + draft)).status, 404);
  assert.equal((await request('/api/datve/phim/-1')).status, 404);
  const [rap] = await get('mon-rieng/rap');
  const ds = await get('mon-rieng/rap/' + rap.maCumRap);
  assert.equal(ds.choPhepDat, true);
  assert.equal(ds.maCumRap, rap.maCumRap);
  assert.ok(ds.danhSachMon.every(m => m.donGia >= 0 && m.soLuongCoTheBan >= 0));
  assert.equal((await request('/api/datve/mon-rieng/rap/-1')).status, 404);
  const snapshot = () => sql(`SELECT CONCAT((SELECT COUNT(*) FROM dbo.DON_HANG_DICH_VU), '|',
    (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO), '|', (SELECT COUNT(*) FROM dbo.THANH_TOAN));`);
  const before = snapshot();
  for (const part of ['', '/1/thanh-toan', '/1/huy']) {
    const res = await request('/api/datve/mon-rieng' + part, { body: { maCumRap: rap.maCumRap } });
    await readJson(res, part === '' ? 401 : part.endsWith('/thanh-toan') ? 400 : 404);
  }
  assert.equal(snapshot(), before);
});

test('từ chối thao tác thiếu phiên hoặc giả danh chủ hồ sơ', async () => {
  for (const action of ['ho-so', 'doi-mat-khau'])
    for (const cookie of [undefined, 'cinemax.kh=fake'])
      assert.equal((await send(action, {}, cookie)).status, 401);
  assert.equal((await send('dang-ky', { maDatVe: 42 }, 'cinemax.kh.phieu=43.fake')).status, 403);
  assert.equal((await request('/api/datve/hoan-tre')).status, 401);
  assert.equal((await request('/api/datve/hoan-tre/42', { body: { dienThoai: '0900000001' } })).status, 403);
  assert.equal((await send('dang-ky', { dienThoai: '09000000010' })).status, 400);
});

test('đăng ký trùng thông tin không nhận hồ sơ vãng lai, bảo toàn giao tác ngoài', () => {
  const id = randomUUID().slice(0, 8);
  const sdt = '09' + randomInt(10000000, 99999999);
  const result = sql(`BEGIN TRANSACTION;
    INSERT dbo.KHACH_HANG(HoTen,DienThoai,Email) VALUES (N'Khách cũ','${sdt}','${id}@example.test');
    EXEC datve.sp_LuuTaiKhoanOnline N'Mới','${sdt}','${id}@example.test','ci${id}','ci';
    SELECT COUNT(*) FROM dbo.KHACH_HANG WHERE DienThoai='${sdt}' AND TenDangNhap IS NULL AND HoTen=N'Khách cũ';
    SELECT @@TRANCOUNT; ROLLBACK;`);
  assert.deepEqual(result.split(/\s+/), ['CAN_XAC_MINH','1','1']);
});

async function otp(email, mucDich, cookie) {
  const inboxUrl = mail + '/api/v1/search?query=' + encodeURIComponent('to:' + email);
  const old = new Set((await (await fetch(inboxUrl)).json()).messages.map(x => x.ID));
  const res = await readJson(await send('otp', { email, mucDich }, cookie), 200);
  assert.doesNotMatch(JSON.stringify(res), /[0-9]{6}/);
  for (let i = 0; i < 30; i++) {
    const inbox = await (await fetch(inboxUrl)).json();
    const row = inbox.messages.find(x => !old.has(x.ID) && x.To.some(to => to.Address === email));
    if (row) {
      const msg = await (await fetch(mail + '/api/v1/message/' + row.ID)).json();
      return msg.Text.match(/[0-9]{6}/)[0];
    }
    await delay(150);
  }
  assert.fail('Không nhận được thư thử nghiệm');
}

test('OTP Mailpit, đăng ký đồng thời, thu hồi phiên và đặt lại một lần', { skip: !mail }, async () => {
  const dienThoai = '09' + randomInt(10000000, 99999999);
  const matKhau = 'Test-cmx-123';
  async function duLieu() {
    const tenDangNhap = 'ci.' + randomUUID().slice(0, 8);
    const email = tenDangNhap + '@example.test';
    return { tenDangNhap, email, dienThoai, hoTen: 'Khách kiểm thử', matKhau, xacNhan: matKhau, otp: await otp(email, 'dang-ky') };
  }
  const rows = await Promise.all([duLieu(), duLieu()]);
  const results = await Promise.all(rows.map(row => send('dang-ky', row)));
  assert.deepEqual(results.map(r => r.status).sort(), [204, 409]);
  const data = rows[results.findIndex(r => r.ok)];
  const { email, tenDangNhap } = data;
  assert.equal((await send('dang-ky', data)).status, 400);
  async function login(password) {
    const res = await send('login', { tenDangNhap, matKhau: password });
    const kh = await readJson(res, 200);
    assert.equal(kh.email, email);
    assert.doesNotMatch(JSON.stringify(kh), /matKhau|dauPhien|otp/i);
    return res.headers.getSetCookie().find(x => x.startsWith('cinemax.kh=')).split(';')[0];
  }
  const me = cookie => request(base + 'me', { cookie });
  const cookie = await login(matKhau);
  const other = await login(matKhau);
  const kh = await readJson(await me(cookie), 200);
  const hoTen = 'Hồ sơ đã sửa';
  for (const route of ['ho-so', 'doi-mat-khau'])
    assert.equal((await send(route, { ...data, maKhachHang: kh.maKhachHang + 1 }, cookie)).status, 403);
  assert.equal((await send('ho-so', { ...data, matKhau:'sai', hoTen }, cookie)).status, 400);
  assert.equal((await readJson(await me(cookie), 200)).hoTen, data.hoTen);
  assert.equal((await send('ho-so', { ...data, hoTen }, cookie)).status, 204);
  assert.equal((await me(other)).status, 401);
  const fresh = await login(matKhau);
  assert.equal((await send('ho-so', { ...data, email: 'new-' + data.email }, fresh)).status, 400);
  assert.equal((await send('doi-mat-khau', { matKhauCu:'sai', matKhauMoi:'KhachMoi!123', xacNhan:'KhachMoi!123' }, fresh)).status, 400);
  assert.equal((await readJson(await me(fresh), 200)).hoTen, hoTen);
  const changed = { matKhauCu: matKhau, matKhauMoi: 'KhachMoi!123', xacNhan: 'KhachMoi!123' };
  const code = await otp(email, 'quen-mat-khau');
  const reset = { email, otp: code, matKhauMoi: 'DatLai!123', xacNhan: 'DatLai!123' };
  assert.equal((await send('quen-mat-khau', { ...reset, otp:'xxxxxx' })).status, 400);
  const race = await Promise.all([send('quen-mat-khau', reset), send('doi-mat-khau', changed, fresh)]);
  assert.equal(race.filter(r => r.status === 204).length, 1);
  assert.equal((await me(fresh)).status, 401);
  assert.equal((await send('quen-mat-khau', reset)).status, 400);
  assert.equal((await send('login', { tenDangNhap, matKhau })).status, 401);
  await login(race[0].ok ? reset.matKhauMoi : changed.matKhauMoi);
});

test('khách có một vé chứng minh bằng cookie và email, liên kết đúng tài khoản rồi đặt lại mật khẩu', { skip: !mail }, async () => {
  const { book, member } = await setupCheckout();
  const dienThoai = '09' + randomInt(10000000, 99999999);
  const tenDangNhap = 'ci.' + randomUUID().slice(0,8);
  const email = tenDangNhap + '@example.test';
  const { booking, cookie, path } = await book(false, false);
  await readJson(await request(path + '/khach-vang-lai', { cookie, method: 'PUT', body: {
    hoTenKhachVangLai: 'Khách thử', dienThoaiKhachVangLai: dienThoai, emailKhachVangLai: email,
  } }), 200);
  await readJson(await request(path + '/thanh-toan', { cookie, body: { phuongThuc:'QR', maYeuCau: randomUUID() } }), 200);
  const matKhau = 'TaoTK!123';
  const data = { tenDangNhap, hoTen: 'Khách thử', email, dienThoai, matKhau, xacNhan:matKhau,
    maDatVe: booking.maDatVe, otp:await otp(email, 'dang-ky') };
  assert.equal((await send('dang-ky', data, member)).status, 403);
  await readJson(await send('dang-ky', data, cookie), 204);
  assert.equal((await request(path, { cookie })).status, 403);
  const login = await send('login', { tenDangNhap, matKhau });
  const kh = await readJson(login, 200);
  const signed = login.headers.getSetCookie().find(x => x.startsWith('cinemax.kh=')).split(';')[0];
  const tickets = await readJson(await request('/api/datve/ve-da-xuat', { cookie: signed }), 200);
  assert.deepEqual(tickets.map(x => x.maDatVe), [booking.maDatVe]);
  const reset = { email, otp:await otp(email, 'quen-mat-khau'), matKhauMoi:'Reset!123', xacNhan:'Reset!123' };
  await readJson(await send('quen-mat-khau', reset), 204);
  assert.equal((await send('quen-mat-khau', reset)).status, 400);
  assert.equal((await request(base + 'me', { cookie:signed })).status, 401);
  const after = await readJson(await send('login', { tenDangNhap, matKhau:reset.matKhauMoi }), 200);
  assert.equal(after.maKhachHang, kh.maKhachHang);
});

test('lịch sử khoản thu trễ chỉ hiện với thành viên có phiếu Online', async () => {
  const { book, member } = await setupCheckout();
  const { booking } = await book(true);
  const gd = 'CI-' + randomUUID();
  const hd = booking.maHoaDon;
  assert.equal(sql(`UPDATE dbo.DAT_VE SET ThoiGianHetHan=ThoiGianDat WHERE MaDatVe=${booking.maDatVe} AND KenhDat=N'Online';
    EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe=${booking.maDatVe};
    DECLARE @result VARCHAR(32);
    EXEC quay.sp_TiepNhanHoanGiaoDichTre '${gd}',${hd},N'QR',${booking.tongThanhToan},@result OUTPUT;
    SELECT @result;`).split(/\s+/).at(-1), 'OK');
  const list = cookie => request('/api/datve/hoan-tre', { cookie });
  const data = await readJson(await list(member), 200);
  assert.ok(data.some(x => x.maGiaoDich === gd && x.trangThai === 'Chờ duyệt'));
  const res = await send('login', { tenDangNhap: 'kh.an01', matKhau: 'CineMax@123' });
  await readJson(res, 200);
  const other = res.headers.getSetCookie().find(x => x.startsWith('cinemax.kh=')).split(';')[0];
  assert.ok(!(await readJson(await list(other), 200)).some(x => x.maGiaoDich === gd));
});

test('giỏ chỉ đọc phiếu Online còn giữ của chủ, cookie từng phiếu độc lập', async () => {
  const { book, member } = await setupCheckout();
  const mine = await book(true);
  const phone = '09' + randomInt(10000000, 99999999);
  const a = await book(false, true, phone);
  const b = await book(false, false);
  const list = '/api/datve/phieu/dang-giu';
  for (const cookie of [undefined, a.cookie, 'cinemax.kh=fake'])
    assert.equal((await request(list, { cookie })).status, 401);
  const auth = await send('login', { tenDangNhap:'kh.an01', matKhau:'CineMax@123' });
  const other = auth.headers.getSetCookie().find(x => x.startsWith('cinemax.kh=')).split(';')[0];
  assert.ok(!(await readJson(await request(list, { cookie:other }), 200)).includes(mine.booking.maDatVe));
  assert.equal((await request(mine.path, { cookie:other })).status, 403);
  const ids = await readJson(await request(list, { cookie:member }), 200);
  assert.ok(ids.includes(mine.booking.maDatVe));
  assert.ok(!ids.includes(a.booking.maDatVe) && !ids.includes(b.booking.maDatVe));
  const cookie = b.cookie + '; ' + a.cookie;
  const lookup = session => request(a.path + '/tra-cuu-ve', { cookie:session, body:{ dienThoai:phone } });
  assert.equal((await lookup(b.cookie)).status, 403);
  assert.equal((await lookup(other + '; ' + cookie)).status, 403);
  const found = await readJson(await lookup(cookie), 200);
  assert.equal(found.maDatVe, a.booking.maDatVe);
  assert.equal(found.trangThaiPhieu, 'Đang giữ chỗ');
  for (const x of [a,b]) {
    const detail = await readJson(await request(x.path, { cookie }), 200);
    assert.equal(detail.maDatVe, x.booking.maDatVe);
    assert.equal(detail.thoiGianHetHan, x.booking.thoiGianHetHan);
    assert.equal(detail.choDoiSoat, false);
    assert.equal((await request(x.path, { cookie: member + '; ' + cookie })).status, 403);
  }
  assert.equal((await request(a.path, { cookie:b.cookie })).status, 403);
  assert.equal((await request(a.path, { cookie:a.cookie + 'invalid' })).status, 403);
  for (const x of [a, b, mine]) {
    const response = await request(x.path + '/huy', { cookie:x.cookie, body:{ yeuCauDangNhap:x === mine } });
    assert.ok(response.ok);
  }
  assert.ok(!(await readJson(await request(list, { cookie:member }), 200)).includes(mine.booking.maDatVe));
});

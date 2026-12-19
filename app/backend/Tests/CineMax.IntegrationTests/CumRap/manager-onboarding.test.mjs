import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

const root = '/api/quan-tri/tai-khoan-nhan-vien';
const cinemaRoot = '/api/quan-tri/cum-rap';
test('quản trị tạo hồ sơ quản lý, cấp tài khoản và phân công độc lập, không bỏ kiểm tra ca', async () => {
  const { cookie } = await login('admin', 'QuanTri');
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const manager = await login(hour < 12 ? 'ql.nam01' : 'ql.linh02', 'QuanLy');
  const profileBody = () => ({ khoaTao: randomUUID(), hoTen: 'Quản lý mới CI ' + randomUUID().slice(0, 6), ngaySinh: '1990-01-01', gioiTinh: 'Nữ',
    cmndCccd: String(randomInt(100000000000, 999999999999)), dienThoai: '0912345678', luongCoBan: 15000000, loaiHinhLamViec: 'Full-time', hinhThucLuong: 'Theo tháng' });
  const body = profileBody();
  const create = data => request(root + '/ho-so-quan-ly', { cookie, body: data });
  await readJson(await request(root + '/ho-so-quan-ly', { body }), 401);
  await readJson(await request(root + '/ho-so-quan-ly', { cookie: manager.cookie, body }), 403);
  await readJson(await create({ ...body, ngaySinh: '2099-01-01' }), 400);
  await readJson(await create({ ...body, luongCoBan: -1 }), 400);
  const [one, two] = await Promise.all([create(body).then(res => readJson(res, 201)), create(body).then(res => readJson(res, 201))]);
  assert.equal(one.maNhanVien, two.maNhanVien);
  const id = one.maNhanVien;
  const people = await readJson(await request(root, { cookie }), 200);
  const profile = people.find(item => item.maNhanVien === id);
  assert.equal(profile.loaiNV, 'Quản lý');
  assert.equal(profile.trangThai, 'Đang làm');
  assert.equal(profile.trangThaiTaiKhoan, 'Chưa có tài khoản');
  assert.equal(profile.tenDangNhap, null);
  assert.equal(profile.maCumRapQuanLy, null);
  assert.ok(!Object.keys(profile).some(key => /matkhau|hash/i.test(key)));
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien=${id} AND MaViTri='MANAGER';`), '1');
  assert.equal((await readJson(await create({ ...body, khoaTao: randomUUID() }), 409)).maKetQua, 'CCCD_DA_TON_TAI');
  const username = 'ci.new.manager.' + randomUUID().slice(0, 8);
  await readJson(await request(root + '/' + id, { cookie, body: { tenDangNhap: username, matKhau: 'CineMax@123' } }), 201);
  const assign = async (employee, name) => {
    const created = await readJson(await request(cinemaRoot, { cookie, body: { tenCumRap: name, thanhPho: 'Huế', diaChi: '123 Đường CI', maQuanLy: employee, khoaTao: randomUUID() } }), 201);
    return readJson(await request(cinemaRoot + '/' + created.maCumRap, { cookie }), 200);
  };
  const cinema = await assign(id, 'CI Onboarding ' + randomUUID());
  assert.equal(cinema.maQuanLy, id); assert.equal(cinema.quanLyHopLe, true);
  await readJson(await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: username, matKhau: 'CineMax@123' } }), 403);
  const second = await readJson(await create(profileBody()), 201);
  const prep = await assign(second.maNhanVien, 'CI Chưa cấp tài khoản ' + randomUUID());
  assert.equal(prep.maQuanLy, second.maNhanVien); assert.equal(prep.quanLyHopLe, false);
  await readJson(await request(cinemaRoot + '/' + prep.maCumRap + '/trang-thai', { cookie, method: 'PUT', body: { phienBan: prep.phienBan, trangThai: 'Đang hoạt động' } }), 409);
  await readJson(await request(root + '/' + second.maNhanVien, { cookie, body: { tenDangNhap: 'ci.after.assign.' + randomUUID().slice(0, 8), matKhau: 'CineMax@123' } }), 201);
  const refreshed = await readJson(await request(cinemaRoot + '/' + prep.maCumRap, { cookie }), 200);
  assert.equal(refreshed.quanLyHopLe, true);
});

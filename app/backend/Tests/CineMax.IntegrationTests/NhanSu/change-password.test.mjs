import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

const endpoint = '/api/auth/nhan-vien/mat-khau';
const original = 'CineMax@123';
const next = 'MatKhauMoi@456';
const prefix = 'ci.password.' + randomInt(10000000, 99999999);
let sequence = 0;

function seed(loai = 'Quản trị hệ thống') {
  const suffix = String(++sequence).padStart(2, '0');
  const name = prefix + suffix;
  runSql(`
    SET NOCOUNT ON;
    DECLARE @Hash VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin');
    INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
      LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
    VALUES (N'${loai}', N'CI Đổi mật khẩu', '20000101', N'Khác', '88${prefix.slice(-8)}${suffix}',
      '09${prefix.slice(-6)}${suffix}', 8000000, '${name}', @Hash, N'Hoạt động');
    DECLARE @Ma INT = CONVERT(INT, SCOPE_IDENTITY());
    IF N'${loai}' <> N'Quản trị hệ thống'
    BEGIN
      DECLARE @Today DATE = CONVERT(DATE, SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
      DECLARE @Rap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP);
      IF N'${loai}' = N'Quản lý'
        UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=@Rap WHERE MaNhanVien=@Ma;
      INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
      SELECT @Ma, (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin'),
        @Rap, c.MaCa, @Today
      FROM dbo.CA_LAM c WHERE c.TenCa IN (N'Demo 00–12', N'Demo 12–24');
    END
  `);
  return name;
}
const change = (cookie, body) => request(endpoint, { cookie, method: 'PUT', body });
const payload = (matKhauHienTai = original, matKhauMoi = next) =>
  ({ matKhauHienTai, matKhauMoi, xacNhanMatKhau: matKhauMoi });
const signin = (name, password) => request('/api/auth/nhan-vien/login', {
  body: { tenDangNhap: name, matKhau: password },
});

test('cá nhân chỉ đổi mật khẩu bằng phiên nội bộ và chính sách 8–100 ký tự', async () => {
  await readJson(await request(endpoint + '/chinh-sach'), 401);
  await readJson(await change(undefined, payload()), 401);
  const user = await login(seed(), 'QuanTri');
  assert.deepEqual(await readJson(await request(endpoint + '/chinh-sach', user), 200),
    { doDaiToiThieu: 8, doDaiToiDa: 100 });
  await readJson(await change(user.cookie, payload('sai-mat-khau')), 400);
  await readJson(await change(user.cookie, payload(original, 'short')), 400);
  await readJson(await change(user.cookie, payload(original, original)), 400);
  await readJson(await change(user.cookie, { ...payload(), xacNhanMatKhau: 'KhongTrung' }), 400);
  await readJson(await request('/api/auth/me', user), 200);
});

test('đổi thành công thu hồi mọi cookie cũ, đổi đúng tài khoản và đăng nhập được bằng mật khẩu mới', async () => {
  const name = seed();
  const user = await login(name, 'QuanTri');
  const otherSession = await login(name, 'QuanTri');
  const other = await login(seed(), 'QuanTri');
  const result = await readJson(await change(user.cookie, { ...payload(), maNhanVien: other.maNhanVien }), 200);
  assert.equal(result.yeuCauDangNhapLai, true);
  assert.deepEqual(Object.keys(result).sort(), ['message', 'yeuCauDangNhapLai']);
  await readJson(await request('/api/auth/me', user), 401);
  await readJson(await request('/api/auth/me', otherSession), 401);
  await readJson(await request('/api/auth/me', other), 200);
  await readJson(await signin(name, original), 401);
  await readJson(await signin(name, next), 200);
});

test('hai phiên đổi đồng thời chỉ có một mật khẩu thắng', async () => {
  const name = seed();
  const a = await login(name, 'QuanTri');
  const b = await login(name, 'QuanTri');
  const choices = [next, 'MatKhauKhac@789'];
  const results = await Promise.all([
    change(a.cookie, payload(original, choices[0])),
    change(b.cookie, payload(original, choices[1])),
  ]);
  assert.equal(results.filter(res => res.status === 200).length, 1);
  assert.ok(results.every(res => [200, 401, 409].includes(res.status)));
  for (let i = 0; i < choices.length; i++)
    await readJson(await signin(name, choices[i]), results[i].status === 200 ? 200 : 401);
});

test('cấp lại từ quản trị và đổi cá nhân tranh nhau cùng dấu phiên, tránh ghi đè', async () => {
  const name = seed('Bán vé');
  const user = await login(name, 'BanVe');
  const admin = await login('admin', 'QuanTri');
  const stamp = runSql(`SET NOCOUNT ON; SELECT CONVERT(VARCHAR(36), DauPhienTaiKhoan)
    FROM dbo.NHAN_VIEN WHERE TenDangNhap='${name}';`);
  const resetPassword = 'CapLaiMatKhau@789';
  const [personal, reset] = await Promise.all([
    change(user.cookie, payload()),
    request('/api/quan-tri/tai-khoan-nhan-vien/' + user.maNhanVien + '/mat-khau', {
      cookie: admin.cookie, method: 'PUT',
      body: { trangThaiDaXem: 'Hoạt động', phienBanDaXem: stamp, matKhau: resetPassword },
    }),
  ]);
  assert.equal([personal, reset].filter(res => res.status === 200).length, 1);
  assert.ok([personal, reset].every(res => [200, 401, 409].includes(res.status)));
  await readJson(await signin(name, personal.status === 200 ? next : resetPassword), 200);
  await readJson(await signin(name, personal.status === 200 ? resetPassword : next), 401);
  await readJson(await request('/api/auth/me', user), 401);
});

test('giới hạn 5 lần thử mỗi 15 phút cho mỗi tài khoản, phiên khác dùng chung hạn mức', async () => {
  const name = seed();
  const a = await login(name, 'QuanTri');
  const b = await login(name, 'QuanTri');
  for (let i = 0; i < 5; i++) await readJson(await change(a.cookie, payload('sai-mat-khau')), 400);
  const rejected = await change(b.cookie, payload('sai-mat-khau'));
  assert.equal(rejected.status, 429);
  assert.ok(Number(rejected.headers.get('retry-after')) > 0);
  const other = await login(seed(), 'QuanTri');
  await readJson(await change(other.cookie, payload('sai-mat-khau')), 400);
});

for (const [loai, role] of [['Bán vé', 'BanVe'], ['Dịch vụ', 'DichVu'], ['Kỹ thuật', 'KyThuat'],
  ['Quản lý', 'QuanLy'], ['Soát vé', 'SoatVe']]) {
  test('quyền đổi cá nhân cho ' + loai + ' giữ quyền theo ca và thu hồi phiên sau đổi', async () => {
    const name = seed(loai);
    const user = await login(name, role);
    await readJson(await change(user.cookie, payload()), 200);
    const renewed = await readJson(await signin(name, next), 200);
    assert.equal(renewed.vaiTro, role);
    await readJson(await request('/api/auth/me', user), 401);
  });
}

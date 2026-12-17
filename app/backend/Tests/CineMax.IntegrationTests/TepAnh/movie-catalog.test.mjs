import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

const endpoint = '/api/quan-tri/phim';

test('danh mục phim chỉ dành cho quản trị; poster cho quản trị và quản lý', async () => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23',
  }).format(new Date()));
  const manager = await login(hour < 12 ? 'ql.nam01' : 'ql.linh02', 'QuanLy');
  for (const [url, options] of [
    [endpoint, {}],
    [endpoint, { body: {} }],
    [endpoint + '/1', { method: 'PUT', body: {} }],
    [endpoint + '/1/su-dung', { method: 'PUT', body: {} }],
  ]) {
    await readJson(await request(url, options), 401);
    await readJson(await request(url, { ...options, cookie: manager.cookie }), 403);
  }
  const posterPath = '/api/tep-anh/phim/1/poster';
  const admin = await login('admin', 'QuanTri');
  const options = { body: new FormData() };
  await readJson(await request(posterPath, options), 401);
  for (const cookie of [manager.cookie, admin.cookie]) {
    const error = await readJson(await request(posterPath, { ...options, cookie }), 400);
    assert.equal(error.maKetQua, 'ThieuTep');
  }
});

test('danh mục phim chống tạo trùng, phân trang và từ chối ghi đè bản cũ', async () => {
  const { cookie } = await login('admin', 'QuanTri');
  const call = async (path, status, options = {}) => readJson(await request(endpoint + path, { cookie, ...options }), status);
  const key = randomUUID();
  const body = { khoaTao: key, tenPhim: 'CI ' + key, thoiLuong: 120, gioiHanTuoi: 13 };
  try {
    await call('', 400, { body: { ...body, thoiLuong: -1 } });
    await call('', 400, { body: { ...body, choPhepCongBo: true } });
    const [one, two] = await Promise.all([call('', 200, { body }), call('', 200, { body })]);
    assert.equal(one.maPhim, two.maPhim);
    const path = '/' + one.maPhim;
    assert.equal((await call(path, 200)).trangThaiCongBo, 0);
    const posterPath = '/api/tep-anh/phim/' + one.maPhim + '/poster';
    const invalidPoster = new FormData();
    invalidPoster.set('phienBan', one.phienBan);
    invalidPoster.set('file', new Blob(['not an image'], { type: 'image/png' }), 'poster.png');
    await readJson(await request(posterPath, { body: invalidPoster, cookie }), 415);
    const search = '?tim=' + encodeURIComponent(body.tenPhim) + '&coTrang=1';
    const list = await call(search, 200);
    assert.equal(list.tong, 1);
    assert.equal(list.items[0].maPhim, one.maPhim);
    assert.deepEqual((await call(search + '&trang=2', 200)).items, []);
    await call(path, 200, { method: 'PUT', body: { ...body, phienBan: one.phienBan, thoiLuong: 121,
      ngayKhoiChieu: '2099-12-31', ngayCongBo: '2099-12-30T08:00:00', choPhepCongBo: true } });
    await call(path, 409, { method: 'PUT', body: { ...body, phienBan: one.phienBan } });
    let detail = await call(path, 200);
    assert.equal(detail.thoiLuong, 121);
    assert.equal(detail.trangThaiCongBo, 1);
    await call(path + '/cong-bo', 204, { method: 'PUT', body: { phienBan: detail.phienBan, choPhepCongBo: true } });
    detail = await call(path, 200);
    assert.equal(detail.trangThaiCongBo, 2);
    runSql(`
      DECLARE @Ma INT = (SELECT MaPhim FROM dbo.PHIM WHERE KhoaTao = '${key}');
      DECLARE @Nay DATETIME2(0) = DATEADD(HOUR,7,SYSUTCDATETIME());
      INSERT dbo.SUAT_CHIEU (MaPhim,MaPhong,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy,TrangThai)
      SELECT TOP (1) @Ma,MaPhong,MaGia,MaNhanVien,DATEADD(DAY,100,@Nay),DATEADD(DAY,101,@Nay),DATEADD(DAY,99,@Nay),N'Mở bán'
      FROM dbo.SUAT_CHIEU ORDER BY MaSuatChieu;
    `);
    assert.equal((await call(path + '/anh-huong', 200)).soSuatChieu, 1);
    const switchState = (status, phienBan, dangSuDung) => call(path + '/su-dung', status, { method: 'PUT', body: { phienBan, dangSuDung } });
    await switchState(409, detail.phienBan, false);
    runSql(`UPDATE dbo.SUAT_CHIEU SET TrangThai=N'Đã hủy'
      WHERE MaPhim = (SELECT MaPhim FROM dbo.PHIM WHERE KhoaTao = '${key}');`);
    await switchState(204, detail.phienBan, false);
    await switchState(409, detail.phienBan, true);
    detail = await call(path, 200);
    assert.equal(detail.dangSuDung, false);
    await switchState(204, detail.phienBan, true);
    detail = await call(path, 200);
    assert.equal(detail.dangSuDung, true);
    assert.equal(detail.trangThaiCongBo, 0);
    assert.equal(runSql(`SET NOCOUNT ON;
      SELECT COUNT(*) FROM dbo.SUAT_CHIEU
      WHERE MaPhim = (SELECT MaPhim FROM dbo.PHIM WHERE KhoaTao = '${key}');`), '1');
  } finally {
    runSql(`
      DELETE dbo.SUAT_CHIEU WHERE MaPhim = (SELECT MaPhim FROM dbo.PHIM WHERE KhoaTao = '${key}');
      DELETE dbo.PHIM WHERE KhoaTao = '${key}';
    `);
  }
});

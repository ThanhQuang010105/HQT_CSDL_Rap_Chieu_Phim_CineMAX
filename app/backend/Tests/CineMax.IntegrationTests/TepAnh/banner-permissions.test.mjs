import assert from 'node:assert/strict';
import { test } from 'node:test';
import { login, readJson, request } from '../DichVu/test-support.mjs';

const quanLyBanner = '/api/quan-tri/banner';
const taiAnhBanner = '/api/tep-anh/banner';
const duLieuBanner = {
  tieuDe: 'Banner kiểm thử phân quyền',
  thoiGianBatDau: '2026-12-01T00:00:00',
  trangThai: 'Ẩn',
};

test('banner toàn hệ thống: quản trị thao tác được, quản lý rạp bị từ chối', async () => {
  const gio = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23',
  }).format(new Date()));
  const admin = await login('admin', 'QuanTri');
  const quanLy = await login(gio < 12 ? 'ql.nam01' : 'ql.linh02', 'QuanLy');
  const formTao = new FormData();
  for (const [key, value] of Object.entries(duLieuBanner)) formTao.set(key, value);

  const thaoTacBanner = [
    [quanLyBanner, { method: 'GET' }],
    [quanLyBanner + '/2147483647', { method: 'PUT', body: duLieuBanner }],
    [taiAnhBanner, { method: 'POST', body: formTao }],
    [taiAnhBanner + '/1', { method: 'PUT', body: new FormData() }],
  ];
  for (const [url, options] of thaoTacBanner) {
    await readJson(await request(url, options), 401);
    await readJson(await request(url, { ...options, cookie: quanLy.cookie }), 403);
  }

  const goiBangAdmin = ([url, options]) => request(url, { ...options, cookie: admin.cookie });
  assert.ok(Array.isArray(await readJson(await goiBangAdmin(thaoTacBanner[0]), 200)));
  assert.equal((await readJson(await goiBangAdmin(thaoTacBanner[1]), 404)).message, 'Banner không còn tồn tại.');
  for (const thaoTac of thaoTacBanner.slice(2)) {
    const loi = await readJson(await goiBangAdmin(thaoTac), 400);
    assert.equal(loi.maKetQua, 'ThieuTep');
  }

  for (const [url, method] of [
    ['/api/tep-anh/san-pham/1', 'POST'],
    ['/api/tep-anh/combo/1', 'POST'],
    ['/api/tep-anh/combo/1', 'PUT'],
    ['/api/tep-anh/phim/1/poster', 'POST'],
  ]) {
    const options = { method, body: new FormData() };
    const loi = await readJson(await request(url, { ...options, cookie: quanLy.cookie }), 400);
    assert.equal(loi.maKetQua, 'ThieuTep');
    await readJson(await request(url, { ...options, cookie: admin.cookie }), 403);
  }
});

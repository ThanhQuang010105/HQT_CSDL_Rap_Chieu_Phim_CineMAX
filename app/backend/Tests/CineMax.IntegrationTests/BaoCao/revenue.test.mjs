import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

const endpoint = '/api/bao-cao/doanh-thu';
const ky = { tuNgay: '2026-11-17', denNgay: '2026-11-19' };
let rapA;
let rapB;
let quanLyA;
let quanLyB;
let nhanVienDichVu;
let quanTri;

before(async () => {
  [rapA, rapB] = runSql(readFileSync(new URL('./revenue.fixture.sql', import.meta.url), 'utf8')).split(/\s+/).map(Number);
  [quanLyA, quanLyB, nhanVienDichVu, quanTri] = await Promise.all([
    login('ci.ql.ql9a', 'QuanLy'), login('ci.ql.ql9b', 'QuanLy'),
    login('ci.dv.ql9a', 'DichVu'), login('admin', 'QuanTri'),
  ]);
});

function docBaoCao(session, boLoc = ky) {
  return request(endpoint + '?' + new URLSearchParams(boLoc), session);
}

test('QL9 · chỉ quản lý đang trực được đọc số liệu của cụm rạp trong phiên', async () => {
  assert.equal((await docBaoCao()).status, 401);
  assert.equal((await docBaoCao(nhanVienDichVu)).status, 403);
  assert.equal((await docBaoCao(quanTri)).status, 403);
  assert.equal((await docBaoCao(quanLyA, { ...ky, maCumRap: rapB })).status, 403);
  const baoCaoB = await readJson(await docBaoCao(quanLyB), 200);
  assert.equal(baoCaoB.maCumRap, rapB);
  assert.deepEqual(baoCaoB.tongQuan, { doanhThuVe: 0, doanhThuDichVu: 42000, tongDoanhThu: 42000 });
});

test('QL9 · gom theo ngày thu, tách hóa đơn chung sau giảm giá và tính một lần mỗi hóa đơn', async () => {
  const response = await docBaoCao(quanLyA, { ...ky, maCumRap: rapA });
  assert.match(response.headers.get('cache-control'), /no-store/);
  const baoCao = await readJson(response, 200);
  assert.equal(baoCao.maCumRap, rapA);
  assert.equal(baoCao.tenCumRap, 'CineMax CI QL9 A');
  assert.equal(baoCao.tuNgay, ky.tuNgay);
  assert.equal(baoCao.denNgay, ky.denNgay);
  assert.equal(baoCao.daTruHoanTien, false);
  assert.deepEqual(baoCao.chiTietTheoNgay, [
    { ngay: '2026-11-17', doanhThuVe: 250000000, doanhThuDichVu: 60000000, tongDoanhThu: 310000000 },
    { ngay: '2026-11-18', doanhThuVe: 310000000, doanhThuDichVu: 70000000, tongDoanhThu: 380000000 },
    { ngay: '2026-11-19', doanhThuVe: 450000000, doanhThuDichVu: 110000000, tongDoanhThu: 560000000 },
  ]);
  assert.deepEqual(baoCao.tongQuan, { doanhThuVe: 1010000000, doanhThuDichVu: 240000000, tongDoanhThu: 1250000000 });
});

test('QL9 · xếp hạng theo số tiền thực thu và tính combo đúng một lần', async () => {
  const baoCao = await readJson(await docBaoCao(quanLyA, { ...ky, kemXepHang: true }), 200);
  const { topPhim, topDichVu, doanhThuDichVuChuaPhanBo } = baoCao.xepHang;
  const theoMuc = ({ loai, ten, doanhThu }) => [loai, ten, doanhThu];
  assert.deepEqual(topPhim.map(theoMuc), [
    ['Phim', 'Phim CI QL9', 855000000],
    ['Phim', 'Phim thứ hai CI QL9', 155000000],
  ]);
  assert.deepEqual(topDichVu.map(theoMuc), [
    ['Combo', 'Combo CI QL9', 90000000],
    ['MonLe', 'Bắp CI QL9', 40000000],
  ]);
  assert.equal(doanhThuDichVuChuaPhanBo, 110000000);
  assert.equal(topDichVu.reduce((sum, muc) => sum + muc.doanhThu, 0) + doanhThuDichVuChuaPhanBo,
    baoCao.tongQuan.doanhThuDichVu);

  const rapKhac = await readJson(await docBaoCao(quanLyB, { ...ky, kemXepHang: true }), 200);
  assert.deepEqual(rapKhac.xepHang, { topPhim: [], topDichVu: [], doanhThuDichVuChuaPhanBo: 42000 });
});

test('QL9 · kỳ một ngày lấy cả hai biên, kỳ trống trả số 0 và danh sách rỗng', async () => {
  const motNgay = await readJson(await docBaoCao(quanLyA, { tuNgay: ky.tuNgay, denNgay: ky.tuNgay }), 200);
  assert.deepEqual(motNgay.tongQuan, { doanhThuVe: 250000000, doanhThuDichVu: 60000000, tongDoanhThu: 310000000 });
  const kyTrong = { tuNgay: '2026-11-21', denNgay: '2026-11-21' };
  const rong = await readJson(await docBaoCao(quanLyA, kyTrong), 200);
  assert.deepEqual(rong.tongQuan, { doanhThuVe: 0, doanhThuDichVu: 0, tongDoanhThu: 0 });
  assert.deepEqual(rong.chiTietTheoNgay, []);
});

test('QL9 · trả lỗi khi thiếu ngày, đảo khoảng ngày hoặc truyền ngày không hợp lệ', async () => {
  const thieuNgay = await readJson(await docBaoCao(quanLyA, { tuNgay: ky.tuNgay }), 400);
  assert.equal(thieuNgay.maKetQua, 'KY_KHONG_HOP_LE');
  const daoNgay = await readJson(await docBaoCao(quanLyA, { tuNgay: ky.denNgay, denNgay: ky.tuNgay }), 400);
  assert.equal(daoNgay.maKetQua, 'KY_KHONG_HOP_LE');
  assert.equal((await docBaoCao(quanLyA, { ...ky, tuNgay: '2026-02-30' })).status, 400);
});

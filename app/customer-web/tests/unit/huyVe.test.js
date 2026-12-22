import assert from 'node:assert/strict';
import test from 'node:test';
import { coTheXemLichSu } from '../../src/features/refunds/huyVe.js';
import { veDaSanSang } from '../../src/features/payment/thanhToanController.js';
import { guiHuyVe } from '../../src/api/huyVe.js';

const issued = { maVe: 11, trangThai: 'Đã xuất' };
const cancelled = { maVe: 12, trangThai: 'Đã hủy', hoanTien: { maHoanTien: 3 } };
const paid = {
  maDatVe: 42, kenhDat: 'Online', trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
  tongThanhToan: 150000, thanhToan: { maThanhToan: 5, phuongThuc: 'QR', soTien: 150000 },
  danhSachVe: [issued, cancelled],
};

test('F5 · xem lịch sử hủy một phần và hủy hết, không cho F3 xuất lại', () => {
  const all = { ...paid, trangThaiPhieu: 'Đã hủy', danhSachVe: [cancelled] };
  for (const phieu of [paid, all]) {
    assert.equal(coTheXemLichSu(phieu, 42), true);
    assert.equal(veDaSanSang(phieu, 42), false);
    assert.equal(coTheXemLichSu({ ...phieu, kenhDat: 'Quầy' }, 42), false);
    assert.equal(coTheXemLichSu(phieu, 43), false);
  }
});

test('F5 · lịch sử sự cố suất giữ vé đã tự hủy, không hiển thị vé đang chờ như vé hiệu lực', () => {
  const state = 'Chờ hoàn tiền/Đổi suất';
  const incident = { ...cancelled, maVe: 13, trangThai: state, hoanTien: { maHoanTien: 4 } };
  const phieu = { ...paid, trangThaiPhieu: state, danhSachVe: [cancelled, incident] };
  assert.equal(coTheXemLichSu(phieu, 42), true);
  assert.equal(coTheXemLichSu({ ...phieu, danhSachVe: [issued, incident] }, 42), false);
  assert.equal(veDaSanSang(phieu, 42), false);
});

test('F5 · từ chối lịch sử thiếu khoản hoàn, sai tổng, sai trạng thái phiếu hoặc còn món chưa thanh toán', () => {
  for (const delta of [
    { danhSachVe: [issued, { ...cancelled, hoanTien: null }] },
    { danhSachVe: [cancelled] }, { tongThanhToan: 1000 }, { trangThaiPhieu: 'Đã hủy' },
    { donDichVu: { trangThai: 'Chờ thanh toán' } }, { thanhToan: null },
  ]) assert.equal(coTheXemLichSu({ ...paid, ...delta }, 42), false);
});

test('F5 · xác nhận chỉ gửi vé và báo giá đã nhận, giữ thông báo xung đột từ máy chủ', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push([url, JSON.parse(options.body)]);
    return calls.length === 1 ? Response.json({ maKetQua: 'OK', maBaoGia: 'abc' })
      : Response.json({ maKetQua: 'BAO_GIA_DA_THAY_DOI', message: 'Xem lại phí' }, { status: 409 });
  });
  const q = await guiHuyVe(42, [11], true);
  await assert.rejects(guiHuyVe(42, [11], true, q.maBaoGia),
    { status: 409, maKetQua: 'BAO_GIA_DA_THAY_DOI', message: 'Xem lại phí' });
  assert.deepEqual(calls, [
    ['/api/datve/phieu/42/huy-ve/xem-truoc', { danhSachVe: [11], yeuCauDangNhap: true }],
    ['/api/datve/phieu/42/huy-ve', { danhSachVe: [11], yeuCauDangNhap: true, maBaoGia: 'abc' }],
  ]);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

// Kiểm tra tĩnh màn Thanh toán tại quầy: QR không còn chỗ nào để nhân viên nhập mã giao dịch / số tiền
// hay tự tạo khoản tiền về trễ; chỉ có một nút "Xác nhận thanh toán".
const nguon = await readFile(new URL('../../src/pages/quay/ThanhToanVe.jsx', import.meta.url), 'utf8');
const api = await readFile(new URL('../../src/api/quay.js', import.meta.url), 'utf8');

test('QR: không có ô nhập mã giao dịch, không có nút giả lập riêng', () => {
  assert.doesNotMatch(nguon, /id="ma-giao-dich/);
  assert.doesNotMatch(nguon, /setMaGiaoDich|laMaGiaoDichHopLe/);
  assert.doesNotMatch(nguon, /Giả lập thanh toán thành công/i);
  assert.doesNotMatch(nguon, /màn hình ngân hàng/i);
  assert.equal(nguon.match(/Xác nhận thanh toán'/g)?.length, 1);
});

test('không cho tạo yêu cầu hoàn tiền về trễ thủ công', () => {
  assert.doesNotMatch(nguon, /TienQrVeTre|Ghi nhận tiền về trễ|ma-giao-dich-tre/);
  // Nút xử lý lại chỉ hiện khi backend trả về khoản cổng đã thu (hoSo.giaoDichCho).
  assert.match(nguon, /giaoDichCho && <XuLyLaiGiaoDich/);
});

test('API thanh toán QR chỉ gửi phương thức', () => {
  assert.match(api, /phuongThuc === 'QR' \? \{ phuongThuc \}/);
  assert.doesNotMatch(api, /maGiaoDich/);
});

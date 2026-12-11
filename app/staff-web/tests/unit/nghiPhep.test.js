import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homNayVietNam, kiemTraDonNghi, laDonThuHoiDuoc, ngayKetThucMuonNhat, ngayNghiMuonNhat, ngayNghiSomNhat, soNgayNghi } from '../../src/pages/chung/nghiPhep.js';

const homNay = new Date(2030, 0, 10); // 10/01/2030

test('ngày kết thúc tối đa = ngày bắt đầu + 29, không bị chặn bởi mốc 365 ngày của ngày bắt đầu', () => {
  assert.equal(ngayKetThucMuonNhat('2030-01-11', homNay), '2030-02-09'); // đúng 30 ngày
  assert.equal(ngayKetThucMuonNhat('2031-01-10', homNay), '2031-02-08'); // bắt đầu ở mốc 365 ngày, kết thúc vẫn chọn được
  assert.equal(ngayKetThucMuonNhat('', homNay), '2031-02-08'); // chưa chọn ngày bắt đầu: tính từ mốc muộn nhất
  assert.equal(soNgayNghi('2031-01-10', ngayKetThucMuonNhat('2031-01-10', homNay)), 30);
  assert.equal(kiemTraDonNghi({ ngayBatDau: '2031-01-10', ngayKetThuc: '2031-01-15' }, homNay).hopLe, true);
});

test('ngày nghỉ sớm nhất là ngày mai, muộn nhất là 365 ngày sau (khớp thủ tục SQL)', () => {
  assert.equal(ngayNghiSomNhat(homNay), '2030-01-11');
  assert.equal(ngayNghiMuonNhat(homNay), '2031-01-10');
});

test('đếm số ngày nghỉ tính cả hai đầu, qua tháng và năm nhuận', () => {
  assert.equal(soNgayNghi('2030-01-11', '2030-01-11'), 1);
  assert.equal(soNgayNghi('2030-01-30', '2030-02-02'), 4);
  assert.equal(soNgayNghi('2032-02-28', '2032-03-01'), 3);
  assert.equal(soNgayNghi('2030-01-12', '2030-01-11'), null);
  assert.equal(soNgayNghi('2030-02-31', '2030-03-01'), null);
  assert.equal(soNgayNghi('', '2030-03-01'), null);
});

test('đơn hợp lệ: nghỉ một ngày từ ngày mai, lý do để trống', () => {
  assert.deepEqual(kiemTraDonNghi({ ngayBatDau: '2030-01-11', ngayKetThuc: '2030-01-11' }, homNay), { hopLe: true, loi: {} });
});

test('thiếu ngày hoặc ngày không có thật bị báo từng trường', () => {
  const { hopLe, loi } = kiemTraDonNghi({}, homNay);
  assert.equal(hopLe, false);
  assert.ok(loi.ngayBatDau && loi.ngayKetThuc);
  assert.match(kiemTraDonNghi({ ngayBatDau: '2030-02-31', ngayKetThuc: '2030-03-01' }, homNay).loi.ngayBatDau, /không hợp lệ/);
});

test('không cho nghỉ từ hôm nay hoặc quá khứ, hoặc đặt trước quá 365 ngày', () => {
  assert.ok(kiemTraDonNghi({ ngayBatDau: '2030-01-10', ngayKetThuc: '2030-01-12' }, homNay).loi.ngayBatDau);
  assert.ok(kiemTraDonNghi({ ngayBatDau: '2029-12-01', ngayKetThuc: '2029-12-02' }, homNay).loi.ngayBatDau);
  assert.ok(kiemTraDonNghi({ ngayBatDau: '2031-01-11', ngayKetThuc: '2031-01-11' }, homNay).loi.ngayBatDau);
  assert.equal(kiemTraDonNghi({ ngayBatDau: '2031-01-10', ngayKetThuc: '2031-01-10' }, homNay).hopLe, true);
});

test('ngày kết thúc không trước ngày bắt đầu và tối đa 30 ngày mỗi đơn', () => {
  assert.ok(kiemTraDonNghi({ ngayBatDau: '2030-01-15', ngayKetThuc: '2030-01-14' }, homNay).loi.ngayKetThuc);
  assert.equal(kiemTraDonNghi({ ngayBatDau: '2030-01-11', ngayKetThuc: '2030-02-09' }, homNay).hopLe, true); // đúng 30 ngày
  assert.ok(kiemTraDonNghi({ ngayBatDau: '2030-01-11', ngayKetThuc: '2030-02-10' }, homNay).loi.ngayKetThuc); // 31 ngày
});

test('lý do tối đa 300 ký tự sau khi cắt khoảng trắng', () => {
  const base = { ngayBatDau: '2030-01-11', ngayKetThuc: '2030-01-11' };
  assert.equal(kiemTraDonNghi({ ...base, lyDo: `  ${'a'.repeat(300)}  ` }, homNay).hopLe, true);
  assert.ok(kiemTraDonNghi({ ...base, lyDo: 'a'.repeat(301) }, homNay).loi.lyDo);
});

test('chỉ đơn Chờ duyệt mới thu hồi được', () => {
  assert.equal(laDonThuHoiDuoc({ trangThaiDuyet: 'Chờ duyệt' }), true);
  for (const trangThaiDuyet of ['Đã duyệt', 'Từ chối', 'Đã thu hồi']) assert.equal(laDonThuHoiDuoc({ trangThaiDuyet }), false);
  assert.equal(laDonThuHoiDuoc(null), false);
});

test('homNayVietNam lấy ngày theo giờ Việt Nam, không theo múi giờ máy', () => {
  const ngay = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()];
  assert.deepEqual(ngay(homNayVietNam(new Date('2030-01-10T16:59:59Z'))), [2030, 1, 10]); // 23:59:59 ngày 10 ở Việt Nam
  assert.deepEqual(ngay(homNayVietNam(new Date('2030-01-10T17:00:00Z'))), [2030, 1, 11]); // 00:00:00 ngày 11 ở Việt Nam
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { locBangGia, maSuat, ngayGio, ngoaiGioMoCua, sangGio, timSuatTrung, tinhKhoangSuat } from '../../src/pages/quan-ly/lich-chieu/tinhLich.js';

const thamSo = { phutDonDep: 15, phutDongBanTruocGio: 15, gioMoCua: 480, gioDongCua: 1440 };
const suat = (batDau, ketThuc, them = {}) => ({
  maSuatChieu: 1, maPhong: 3, trangThai: 'Mở bán',
  thoiGianBatDau: `2026-12-08T${batDau}:00`, thoiGianKetThuc: `2026-12-08T${ketThuc}:00`, ...them,
});

test('tính giờ kết thúc và hạn đóng đăng ký', () => {
  const khoang = tinhKhoangSuat('21:45', 117, thamSo);
  assert.equal(sangGio(khoang.ketThuc), '23:57');
  assert.equal(sangGio(khoang.hanDongDangKy), '21:30');
});

test('chỉ báo trùng với suất đang mở bán cùng phòng', () => {
  const khoang = tinhKhoangSuat('17:00', 100, thamSo);
  assert.ok(timSuatTrung([suat('18:30', '21:31')], 3, khoang, '2026-12-08'));
  assert.equal(timSuatTrung([suat('18:30', '21:31', { maPhong: 4 })], 3, khoang, '2026-12-08'), undefined);
  assert.equal(timSuatTrung([suat('18:30', '21:31', { trangThai: 'Đã hủy' })], 3, khoang, '2026-12-08'), undefined);
});

test('hai suất nối tiếp nhau không bị coi là trùng', () => {
  const khoang = tinhKhoangSuat('18:55', 100, thamSo);
  assert.equal(timSuatTrung([suat('17:00', '18:55')], 3, khoang, '2026-12-08'), undefined);
});

test('suất qua nửa đêm vẫn được so đúng', () => {
  const quaDem = suat('22:30', '00:45', { thoiGianKetThuc: '2026-12-09T00:45:00' });
  assert.ok(timSuatTrung([quaDem], 3, tinhKhoangSuat('23:00', 90, thamSo), '2026-12-08'));
});

test('giờ bắt đầu ngoài giờ mở cửa', () => {
  assert.equal(ngoaiGioMoCua(tinhKhoangSuat('07:59', 90, thamSo), thamSo), true);
  assert.equal(ngoaiGioMoCua(tinhKhoangSuat('08:00', 90, thamSo), thamSo), false);
});

test('chỉ liệt kê khung giá cùng loại phòng và còn áp dụng', () => {
  const bangGia = [
    { maGia: 1, loaiPhong: '3D', ngayApDung: '2026-01-01', ngayKetThuc: null },
    { maGia: 2, loaiPhong: 'IMAX', ngayApDung: '2026-01-01', ngayKetThuc: null },
    { maGia: 3, loaiPhong: '3D', ngayApDung: '2026-01-01', ngayKetThuc: '2026-12-01' },
  ];
  assert.deepEqual(locBangGia(bangGia, '3D', '2026-12-08').map(gia => gia.maGia), [1]);
});

test('mã suất và ngày giờ hiển thị ở màn hình sự cố', () => {
  assert.equal(maSuat(3, '2026-11-20T19:00:00'), 'SC-2011-03');
  assert.equal(maSuat(1234, '2026-01-05T08:00:00'), 'SC-0501-1234');
  assert.equal(ngayGio('2026-11-18T09:12:45'), '18/11 09:12');
});

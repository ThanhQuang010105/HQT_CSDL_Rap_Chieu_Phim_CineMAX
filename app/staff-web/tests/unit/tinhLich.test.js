import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gioTrongKeTiep, goiYPhim, khopMoiTu, locBangGia, locSuat, maSuat, ngayGio, ngoaiGioMoCua, nhanTuoi, sangGio, sapXepSuCo,
  timSuatTrung, tinhKhoangSuat,
} from '../../src/pages/quan-ly/lich-chieu/tinhLich.js';

const thamSo = { phutDonDep: 15, phutDongBanTruocGio: 15, gioMoCua: 480, gioDongCua: 1440, gioBatDauSuatToi: 1020 };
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

const dongGia = (maGia, khungGio, loaiNgay, them = {}) => ({
  maGia, khungGio, loaiNgay, loaiPhong: '2D Standard', ngayApDung: '2026-01-01', ngayKetThuc: null, ...them,
});
const bangGia = [
  dongGia(1, 'Suất sớm', 'Ngày thường'),
  dongGia(2, 'Suất tối', 'Ngày thường'),
  dongGia(3, 'Suất tối', 'Lễ'),
  dongGia(4, 'Suất tối', 'Cuối tuần'),
  dongGia(5, 'Suất sớm', 'Cuối tuần'),
  dongGia(6, 'Suất tối', 'Cuối tuần', { loaiPhong: 'IMAX' }),
  dongGia(7, 'Suất tối', 'Cuối tuần', { ngayKetThuc: '2026-12-01' }),
];
const maGiaDung = (ngay, gio) => locBangGia(bangGia, '2D Standard', ngay, gio, thamSo).map(gia => gia.maGia);

test('20:00 thứ Bảy không được chọn giá suất sớm ngày thường', () => {
  assert.deepEqual(maGiaDung('2026-12-12', '20:00'), [4, 3]);
});

test('khung giá đổi theo mốc 17:00 và cuối tuần, giá Lễ xếp cuối', () => {
  assert.deepEqual(maGiaDung('2026-12-11', '16:59'), [1]);
  assert.deepEqual(maGiaDung('2026-12-11', '17:00'), [2, 3]);
  assert.deepEqual(maGiaDung('2026-12-13', '10:00'), [5]);
  assert.deepEqual(maGiaDung('2026-12-14', '10:00'), [1]);
  assert.deepEqual(maGiaDung('2026-12-12', ''), []);
});

test('mã suất và ngày giờ hiển thị ở màn hình sự cố', () => {
  assert.equal(maSuat(3, '2026-11-20T19:00:00'), 'SC-2011-03');
  assert.equal(maSuat(1234, '2026-01-05T08:00:00'), 'SC-0501-1234');
  assert.equal(ngayGio('2026-11-18T09:12:45'), '18/11 09:12');
});

const cacPhim = [
  { maPhim: 1, tenPhim: 'Phi Vụ Động Trời 2', thoiLuong: 108, gioiHanTuoi: 0 },
  { maPhim: 2, tenPhim: 'Hoàng Tử Quỷ', thoiLuong: 117, gioiHanTuoi: 18 },
  { maPhim: 3, tenPhim: 'Gangster Về Làng', thoiLuong: 112, gioiHanTuoi: 16 },
  { maPhim: 4, tenPhim: '96 Phút Sinh Tử', thoiLuong: 96, gioiHanTuoi: 16 },
];

test('tìm phim không cần gõ dấu, đủ mọi từ, không cần đúng thứ tự', () => {
  assert.ok(khopMoiTu('Phi Vụ Động Trời 2', 'phi vu'));
  assert.ok(khopMoiTu('Phi Vụ Động Trời 2', 'TROI dong'));
  assert.ok(!khopMoiTu('Phi Vụ Động Trời 2', 'phi quy'));
  assert.deepEqual(goiYPhim(cacPhim, 'phut').map(phim => phim.maPhim), [4]);
  assert.equal(goiYPhim(cacPhim, '').length, 4);
  assert.equal(nhanTuoi(0), 'P');
  assert.equal(nhanTuoi(18), 'T18');
});

test('gợi ý phim: phim có suất trong ngày lên trước, rồi phim bắt đầu bằng từ khóa', () => {
  assert.deepEqual(goiYPhim(cacPhim, '', [{ tenPhim: 'Hoàng Tử Quỷ' }]).map(phim => phim.maPhim), [2, 4, 3, 1]);
  assert.deepEqual(goiYPhim(cacPhim, 'g').map(phim => phim.maPhim), [3, 2, 1]);
});

test('lọc suất theo phòng, tên phim, mã suất và xếp phòng bảo trì lên đầu', () => {
  const cacSuat = [
    suat('10:00', '12:00', { maSuatChieu: 5, maPhong: 1, tenPhong: 'Phòng 01', tenPhim: 'Hoàng Tử Quỷ', trangThaiPhong: 'Sẵn sàng' }),
    suat('09:00', '11:00', { maSuatChieu: 6, maPhong: 2, tenPhong: 'Phòng 02', tenPhim: 'Phi Vụ Động Trời 2', trangThaiPhong: 'Bảo trì' }),
    suat('08:00', '10:00', { maSuatChieu: 7, maPhong: 1, tenPhong: 'Phòng 01', tenPhim: 'Phi Vụ Động Trời 2', trangThaiPhong: 'Sẵn sàng' }),
  ];
  assert.deepEqual(locSuat(cacSuat, { maPhong: '1' }).map(s => s.maSuatChieu), [5, 7]);
  assert.deepEqual(locSuat(cacSuat, { tuKhoa: 'phi vu', maPhong: 1 }).map(s => s.maSuatChieu), [7]);
  assert.deepEqual(locSuat(cacSuat, { tuKhoa: 'sc-0812-05' }).map(s => s.maSuatChieu), [5]);
  assert.deepEqual(sapXepSuCo(cacSuat).map(s => s.maSuatChieu), [6, 7, 5]);
});

test('giờ trống kế tiếp: sau suất cuối, chen vào khoảng trống đủ dài, không trước lúc này', () => {
  const cacSuat = [suat('09:00', '11:00'), suat('13:00', '15:00'), suat('16:00', '18:00', { trangThai: 'Đã hủy' })];
  const homQua = '2026-12-07T23:00';
  assert.equal(gioTrongKeTiep(cacSuat, 3, '2026-12-08', thamSo, homQua), 480); // 08:00, trước suất 09:00
  assert.equal(gioTrongKeTiep(cacSuat, 3, '2026-12-08', thamSo, homQua, 60), 660); // 60+15 phút không vừa trước 09:00
  assert.equal(gioTrongKeTiep(cacSuat, 3, '2026-12-08', thamSo, homQua, 150), 900); // khoảng 11:00-13:00 không đủ
  // Hôm nay: phải sau lúc này + 15 phút đóng bán, làm tròn lên bội 5 phút.
  assert.equal(gioTrongKeTiep(cacSuat, 3, '2026-12-08', thamSo, '2026-12-08T12:30'), 770); // 12:46 -> 12:50, chưa chọn phim
  assert.equal(gioTrongKeTiep(cacSuat, 3, '2026-12-08', thamSo, '2026-12-08T12:30', 60), 900); // phim 60 phút không vừa trước 13:00
  assert.equal(gioTrongKeTiep(cacSuat, 3, '2026-12-08', thamSo, '2026-12-08T15:02'), 920); // 15:18 -> 15:20
  assert.equal(gioTrongKeTiep([], 3, '2026-12-08', thamSo, '2026-12-08T22:51'), 1390); // 23:10, không gợi ý 22:55 đã hết hạn bán
  assert.equal(gioTrongKeTiep([], 3, '2026-12-08', thamSo, '2026-12-08T23:45'), null); // quá giờ đóng cửa
  assert.equal(gioTrongKeTiep([], 3, '2026-12-07', thamSo, '2026-12-08T10:00'), null); // ngày đã qua
  assert.equal(gioTrongKeTiep([], null, '2026-12-08', thamSo, homQua), null);
});

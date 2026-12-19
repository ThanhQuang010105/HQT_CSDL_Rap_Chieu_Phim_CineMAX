import test from 'node:test';
import assert from 'node:assert/strict';
import { dieuKienConThieu, loaiHoatDong, locCumRap, thoiGianHoatDong, tienDoRap } from '../../src/pages/quan-tri/cum-rap/cinemaModel.js';

const rows = [{ maCumRap: 2, tenCumRap: 'CineMax Đà Nẵng', thanhPho: 'Đà Nẵng', diaChi: 'Hải Châu', trangThai: 'Đang hoạt động', ngayTao: '2026-01-01' },
  { maCumRap: 1, tenCumRap: 'CineMax Cần Thơ', thanhPho: 'Cần Thơ', diaChi: 'Ninh Kiều', trangThai: 'Chuẩn bị vận hành', ngayTao: '2026-02-01' }];
test('tìm không dấu theo tên, mã và địa chỉ; kết hợp tỉnh và trạng thái', () => {
  assert.deepEqual(locCumRap(rows, { search: 'da nang' }).map(x => x.maCumRap), [2]);
  assert.deepEqual(locCumRap(rows, { search: 'CR-1' }).map(x => x.maCumRap), [1]);
  assert.deepEqual(locCumRap(rows, { search: 'ninh kieu', city: 'Đà Nẵng' }), []);
  assert.deepEqual(locCumRap(rows, { status: 'Chuẩn bị vận hành', sort: 'newest' }).map(x => x.maCumRap), [1]);
  assert.deepEqual(locCumRap(rows, { sort: 'newest' }).map(x => x.maCumRap), [1, 2]);
});
test('tiến độ được tính từ dữ liệu thật, không yêu cầu ảnh hoặc ngày khai trương', () => {
  assert.equal(tienDoRap({ ...rows[0], quanLyHopLe: true, soPhongSanSang: 1 }).every(x => x.done), true);
  assert.equal(tienDoRap({ ...rows[0], quanLyHopLe: false, soPhongSanSang: 0 }).filter(x => x.done).length, 1);
});
test('nhắc nhở phân biệt chưa có quản lý, tài khoản chưa hoạt động và phòng chưa sẵn sàng', () => {
  assert.deepEqual(dieuKienConThieu({ ...rows[0], soPhong: 0 }), ['Chưa phân công quản lý', 'Chưa thiết lập phòng chiếu']);
  assert.deepEqual(dieuKienConThieu({ ...rows[0], maQuanLy: 7, soPhong: 2 }), ['Quản lý chưa có tài khoản hoạt động', 'Chưa có phòng sẵn sàng với ghế hoạt động']);
  assert.deepEqual(dieuKienConThieu({ ...rows[0], maQuanLy: 7, quanLyHopLe: true, soPhongSanSang: 1 }), []);
});
test('phân loại lịch sử theo sự kiện được ghi nhận và đọc đúng giờ UTC có hoặc không có Z', () => {
  assert.equal(loaiHoatDong('Phân công quản lý: Nguyễn Văn A').kind, 'manager');
  assert.equal(loaiHoatDong('Cập nhật thông tin và phân công quản lý').label, 'Thông tin / quản lý');
  assert.equal(loaiHoatDong('Cập nhật ảnh đại diện').kind, 'image');
  assert.equal(loaiHoatDong('Chuyển trạng thái: Đang hoạt động').kind, 'status');
  assert.equal(loaiHoatDong('Tạo cụm rạp').kind, 'created');
  assert.deepEqual(thoiGianHoatDong('2026-12-19T01:00:00'), thoiGianHoatDong('2026-12-19T01:00:00Z'));
  assert.equal(thoiGianHoatDong('không hợp lệ'), null);
  assert.equal(thoiGianHoatDong(null), null);
});

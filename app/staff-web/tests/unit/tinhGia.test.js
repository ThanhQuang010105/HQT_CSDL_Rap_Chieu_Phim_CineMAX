import test from 'node:test';
import assert from 'node:assert/strict';
import { ngayTruoc, ngayVietNam, timDongTrung, trangThaiGia } from '../../src/pages/quan-tri/tinhGia.js';

const dong = { maGia: 1, loaiPhong: '3D', khungGio: 'Suất tối', loaiNgay: 'Lễ', ngayApDung: '2026-01-01', ngayKetThuc: '2026-12-31' };
const moi = { loaiPhong: '3D', khungGio: 'Suất tối', loaiNgay: 'Lễ', ngayApDung: '2027-01-01', ngayKetThuc: '' };

test('trạng thái dòng giá theo ngày hôm nay', () => {
  assert.equal(trangThaiGia(dong, '2026-12-31'), 'Hiện hành');
  assert.equal(trangThaiGia(dong, '2027-01-01'), 'Đã kết thúc');
  assert.equal(trangThaiGia(dong, '2025-12-31'), 'Sắp áp dụng');
});

test('chỉ báo trùng khi cùng loại và giao khoảng ngày', () => {
  assert.equal(timDongTrung([dong], moi), undefined);
  assert.equal(timDongTrung([dong], { ...moi, ngayApDung: '2026-12-31' }), dong);
  assert.equal(timDongTrung([dong], { ...moi, ngayApDung: '2025-01-01' }), dong);
  assert.equal(timDongTrung([dong], { ...moi, ngayApDung: '2025-01-01', ngayKetThuc: '2025-12-31' }), undefined);
  assert.equal(timDongTrung([dong], { ...moi, ngayApDung: '2026-06-01', loaiNgay: 'Cuối tuần' }), undefined);
  assert.equal(timDongTrung([{ ...dong, ngayKetThuc: null }], moi)?.maGia, 1);
});

test('định dạng ngày và lấy ngày liền trước', () => {
  assert.equal(ngayVietNam('2026-12-08'), '08/12/2026');
  assert.equal(ngayVietNam(null), '—');
  assert.equal(ngayTruoc('2027-01-01'), '2026-12-31');
});

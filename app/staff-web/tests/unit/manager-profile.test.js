import test from 'node:test';
import assert from 'node:assert/strict';
import { hoSoQuanLyRong, kiemTraHoSoQuanLy } from '../../src/pages/quan-tri/tai-khoan/managerProfile.js';

test('hồ sơ quản lý dùng kiểm tra ngày sinh, CCCD, điện thoại và lương hiện có', () => {
  assert.equal(Object.keys(kiemTraHoSoQuanLy(hoSoQuanLyRong, '2026-12-19')).length, 6);
  const valid = { ...hoSoQuanLyRong, hoTen: 'Quản lý QA', ngaySinh: '1990-01-01', gioiTinh: 'Nữ', cmndCccd: '012345678901', dienThoai: '0912345678', luongCoBan: '15000000' };
  assert.deepEqual(kiemTraHoSoQuanLy(valid, '2026-12-19'), {});
  const errors = kiemTraHoSoQuanLy({ ...valid, ngaySinh: '2099-01-01', cmndCccd: '123', dienThoai: '+84912345678', luongCoBan: 0 }, '2026-12-19');
  assert.deepEqual(Object.keys(errors).sort(), ['cmndCccd', 'dienThoai', 'luongCoBan', 'ngaySinh']);
});

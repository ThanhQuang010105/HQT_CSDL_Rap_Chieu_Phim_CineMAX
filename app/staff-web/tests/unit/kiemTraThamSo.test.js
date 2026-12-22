import assert from 'node:assert/strict';
import test from 'node:test';
import { docGiaTri, hienGiaTri } from '../../src/pages/quan-tri/kiemTraThamSo.js';

test('nhận số thập phân viết bằng dấu phẩy', () => {
  assert.deepEqual(docGiaTri('TyLePhatHuySom', ' 0,25 '), { so: 0.25 });
  assert.equal(hienGiaTri(0.25), '0,25');
});

test('từ chối chữ, số âm, số lẻ ở tham số nguyên và giá trị ngoài khoảng', () => {
  for (const [ten, chuoi] of [
    ['ThoiGianGiuGhe', ''], ['ThoiGianGiuGhe', 'mười'], ['ThoiGianGiuGhe', '-5'],
    ['ThoiGianGiuGhe', '10,5'], ['ThoiGianGiuGhe', '0'], ['TyLeHoaHong', '1,2'], ['TyLeHoaHong', '0,00001'],
  ]) {
    assert.ok(docGiaTri(ten, chuoi).loi, `${ten}=${chuoi}`);
  }
});

test('chấp nhận đúng hai đầu khoảng', () => {
  assert.deepEqual(docGiaTri('GioDongCua', '1440'), { so: 1440 });
  assert.deepEqual(docGiaTri('TyLePhatHuyMuon', '1'), { so: 1 });
});

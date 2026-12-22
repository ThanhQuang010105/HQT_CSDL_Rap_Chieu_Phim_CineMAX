import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hopLe, laSoNguyenKhongAm, soLuongToiDa } from '../../src/pages/quan-ly/soLuongNhapKho.js';

test('chấp nhận số 0, số dương và giới hạn INT của SQL Server', () => {
  for (const soLuong of ['0', '08', '25', String(soLuongToiDa)]) {
    assert.equal(hopLe(soLuong), true, soLuong);
  }
});

test('phân biệt ô trống với số 0 và từ chối giá trị sai định dạng hoặc vượt giới hạn', () => {
  for (const soLuong of [undefined, '', '-1', '1.5', '1e3', 'abc', String(soLuongToiDa + 1)]) {
    assert.equal(hopLe(soLuong), false, String(soLuong));
  }
  assert.equal(laSoNguyenKhongAm(String(soLuongToiDa + 1)), true);
});

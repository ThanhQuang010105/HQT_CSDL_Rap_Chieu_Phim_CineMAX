import test from 'node:test';
import assert from 'node:assert/strict';
import { docMaPhieu } from '../../src/utils/maPhieu.js';
import { coTheThem } from '../../src/features/concessions/gioMon.js';

test('cùng chuẩn mã ở đăng ký và tra cứu, giới hạn INT', () => {
  for (const code of [' PD-7 ', 'dv-7', '7']) assert.equal(docMaPhieu(code), 7);
  for (const code of ['HD-7', '0', '1.3', 'PD--1', '2147483648', '7a', ' ']) assert.equal(docMaPhieu(code), null);
});

test('nước lẻ, combo đôi và combo khác dùng chung tồn thực tế', () => {
  const nuoc = { maSanPham: 3, soLuongTon: 100, soLuongCan: 2 };
  const ds = [
    { maSanPham: 3, soLuongCoTheBan: 100 },
    { thanhPhan: [nuoc], soLuongCoTheBan: 50 },
    { thanhPhan: [{ ...nuoc, soLuongCan: 1 }], soLuongCoTheBan: 30 },
  ];
  assert.deepEqual(coTheThem(ds, [0, 50, 0]), [false, false, false]);
  assert.deepEqual(coTheThem(ds, [1, 49, 0]), [true, false, true]);
  assert.deepEqual(coTheThem(ds, [1, 49, 1]), [false, false, false]);
  assert.deepEqual(coTheThem(ds, [0, 48, 1]), [true, true, true]);
  assert.deepEqual(coTheThem([{ thanhPhan: [], soLuongCoTheBan: 2 }], [0]), [false]);
});

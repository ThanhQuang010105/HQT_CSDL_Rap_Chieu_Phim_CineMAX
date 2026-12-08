import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chuanHoaDanhMuc, soLuongCoTheThem, tinhTonConLai } from '../../src/pages/dich-vu/danhMuc.js';

const bap = { ma: 'SP001', soLuongCoTheBan: 6 };
const nuoc = { ma: 'SP002', soLuongCoTheBan: 5 };
const combo = {
  ma: 'CB001',
  soLuongCoTheBan: 2,
  thanhPhan: [{ ma: bap.ma, soLuong: 2 }, { ma: nuoc.ma, soLuong: 2 }],
};

test('danh mục giữ mã và tồn của thành phần khi hiển thị combo cùng món lẻ', () => {
  const { danhMuc, mucTheoMa, ton } = chuanHoaDanhMuc([
    { maCombo: null, maSanPham: 1, ten: 'Bắp rang', donViTinh: 'Phần', donGia: 55_000, soLuongCoTheBan: 6, objectKey: 'dich-vu/san-pham/1/bap.webp' },
    {
      maCombo: 1, maSanPham: null, ten: 'Combo Đôi', donViTinh: 'Combo', donGia: 150_000, soLuongCoTheBan: 2,
      objectKey: 'dich-vu/combo/1/combo.webp',
      thanhPhan: [
        { maSanPham: 1, tenSanPham: 'Bắp rang', donViTinh: 'Phần', soLuongTon: 6, soLuongCan: 2 },
        { maSanPham: 2, tenSanPham: 'Nước ngọt', donViTinh: 'Ly', soLuongTon: 5, soLuongCan: 2 },
      ],
    },
  ]);
  assert.deepEqual(danhMuc.map(muc => muc.ma), ['SP001', 'CB001']);
  assert.equal(mucTheoMa.SP001.objectKey, 'dich-vu/san-pham/1/bap.webp');
  assert.equal(mucTheoMa.CB001.objectKey, 'dich-vu/combo/1/combo.webp');
  assert.deepEqual(ton, { SP001: 6, SP002: 5 });
  assert.equal(mucTheoMa.CB001.thanhPhan[1].ma, 'SP002');
  assert.equal(mucTheoMa.CB001.thanhPhan[1].soLuong, 2);
});

test('combo và món lẻ dùng chung tồn, giữ nguyên dữ liệu tồn gốc', () => {
  const ton = { SP001: 6, SP002: 5 };
  const conLai = tinhTonConLai(ton, [
    { muc: combo, soLuong: 1 },
    { muc: nuoc, soLuong: 2 },
  ]);

  assert.deepEqual(conLai, { SP001: 4, SP002: 1 });
  assert.deepEqual(ton, { SP001: 6, SP002: 5 });
  assert.equal(soLuongCoTheThem(combo, ton), 2);
  assert.equal(soLuongCoTheThem(combo, conLai), 0);
  assert.equal(soLuongCoTheThem(bap, conLai), 4);
  assert.equal(soLuongCoTheThem({ ...bap, soLuongCoTheBan: 0 }, ton), 0);
});

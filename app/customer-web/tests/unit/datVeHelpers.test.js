import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dinhDangDemNguoc,
  dinhDangTien,
  dongBoSoLuongMonKhiTaiLaiMenu,
  gomGheTheoHang,
  kiemTraThongTinKhachVangLai,
  taoDanhSachMonGuiApi,
  taoKhoaMucDichVu,
  tinhGiaGhePA2,
  tinhTamTinhDonVe,
  tinhTamTinhMonVaHoaDon,
} from '../../src/pages/datVeHelpers.js';

test('tinhGiaGhePA2 tính đúng giá Thường, VIP (+20.000) và Đôi (x2)', () => {
  assert.equal(tinhGiaGhePA2(75000, 'Thường', 20000, 2), 75000);
  assert.equal(tinhGiaGhePA2(75000, 'VIP', 20000, 2), 95000);
  assert.equal(tinhGiaGhePA2(75000, 'Đôi', 20000, 2), 150000);
  assert.equal(tinhGiaGhePA2(90000, 'VIP', 25000, 2.5), 115000);
  assert.equal(tinhGiaGhePA2(90000, 'Đôi', 25000, 2.5), 225000);
});

test('tinhTamTinhDonVe tính giảm giá theo từng vé và tổng khớp TongTienGoc - TongGiam', () => {
  const ghe = [
    { maGhe: 1, maGheHienThi: 'A1', giaGhe: 75000 },
    { maGhe: 7, maGheHienThi: 'B1', giaGhe: 95000 },
    { maGhe: 13, maGheHienThi: 'C1', giaGhe: 150000 },
  ];

  const khongThe = tinhTamTinhDonVe(ghe, 0);
  assert.equal(khongThe.tongTienGoc, 320000);
  assert.equal(khongThe.tongGiam, 0);
  assert.equal(khongThe.tongThanhToan, 320000);

  const coThe15 = tinhTamTinhDonVe(ghe, 0.15);
  assert.equal(coThe15.tongTienGoc, 320000);
  assert.equal(coThe15.tongGiam, 48000);
  assert.equal(coThe15.tongThanhToan, 272000);
  assert.deepEqual(
    coThe15.chiTiet.map((v) => v.tienThucTra),
    [63750, 80750, 127500],
  );
  assert.equal(coThe15.tongThanhToan, coThe15.tongTienGoc - coThe15.tongGiam);
});

test('gomGheTheoHang sắp xếp đúng thứ tự hàng và cột', () => {
  const ketQua = gomGheTheoHang([
    { maGhe: 4, hang: 'B', cot: 2 },
    { maGhe: 2, hang: 'A', cot: 2 },
    { maGhe: 3, hang: 'B', cot: 1 },
    { maGhe: 1, hang: 'A', cot: 1 },
  ]);
  assert.deepEqual(
    ketQua.map((h) => [h.hang, h.ghe.map((g) => g.cot)]),
    [
      ['A', [1, 2]],
      ['B', [1, 2]],
    ],
  );
});

test('kiemTraThongTinKhachVangLai bắt lỗi họ tên, SĐT và email', () => {
  assert.notEqual(kiemTraThongTinKhachVangLai({ hoTen: ' ', dienThoai: '0901234567', email: '' }), '');
  assert.notEqual(kiemTraThongTinKhachVangLai({ hoTen: 'An', dienThoai: '1901234567', email: '' }), '');
  assert.notEqual(kiemTraThongTinKhachVangLai({ hoTen: 'An', dienThoai: '090123456', email: '' }), '');
  assert.notEqual(kiemTraThongTinKhachVangLai({ hoTen: 'An', dienThoai: '0901234567', email: 'sai-email' }), '');
  assert.equal(kiemTraThongTinKhachVangLai({ hoTen: 'Nguyễn Văn An', dienThoai: '0901234567', email: '' }), '');
  assert.equal(
    kiemTraThongTinKhachVangLai({ hoTen: 'Nguyễn Văn An', dienThoai: '0901234567', email: 'an@cinemax.vn' }),
    '',
  );
});

test('dinhDangDemNguoc và dinhDangTien hiển thị chính xác', () => {
  assert.equal(dinhDangDemNguoc(600), '10:00');
  assert.equal(dinhDangDemNguoc(65), '01:05');
  assert.equal(dinhDangDemNguoc(-5), '00:00');
  assert.match(dinhDangTien(95000), /95[.,]000 đ/);
});

test('tính toán, gom payload và đồng bộ tồn kho món bắp nước mua kèm', () => {
  const menu = [
    { maSanPham: 10, maCombo: null, ten: 'Pepsi 32oz', donGia: 39000, soLuongCoTheBan: 3 },
    { maSanPham: null, maCombo: 5, ten: 'Combo Solo', donGia: 99000, soLuongCoTheBan: 2 },
  ];
  assert.equal(taoKhoaMucDichVu(menu[0]), 'SP-10');
  assert.equal(taoKhoaMucDichVu(menu[1]), 'CB-5');

  const chon = new Map([
    ['SP-10', 5],
    ['CB-5', 1],
    ['SP-999', 2],
  ]);

  const daDongBo = dongBoSoLuongMonKhiTaiLaiMenu(chon, menu);
  assert.equal(daDongBo.get('SP-10'), 3);
  assert.equal(daDongBo.get('CB-5'), 1);
  assert.equal(daDongBo.has('SP-999'), false);

  assert.deepEqual(taoDanhSachMonGuiApi(menu, daDongBo), [
    { maSanPham: 10, maCombo: null, soLuong: 3 },
    { maSanPham: null, maCombo: 5, soLuong: 1 },
  ]);

  const tamTinh = tinhTamTinhMonVaHoaDon(136000, menu, daDongBo);
  assert.equal(tamTinh.tongTienMon, 216000);
  assert.equal(tamTinh.tongHoaDon, 352000);
  assert.equal(tamTinh.lines.length, 2);
});

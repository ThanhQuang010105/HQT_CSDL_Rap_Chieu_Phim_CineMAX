const ngayTheoGioVietNam = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
export const dinhDangSo = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const miliGiayMoiNgay = 86400000;

export function kyNhanh(loai) {
  const homNay = ngayTheoGioVietNam.format(new Date());
  const soNgay = { 'hom-nay': 1, '7-ngay': 7, '30-ngay': 30 }[loai];
  return {
    tuNgay: soNgay ? cacNgayTrongKhoang(homNay, 1 - soNgay, 1)[0] : homNay.slice(0, 8) + '01',
    denNgay: homNay,
  };
}

export function kyMacDinh() {
  return kyNhanh('thang');
}

export function dinhDangNgay(ngay) {
  return ngay.split('-').reverse().join('/');
}

export function dinhDangTien(soTien) {
  return dinhDangSo.format(soTien) + '\u00a0đ';
}

export function tongSoNgay({ tuNgay, denNgay }) {
  return (Date.parse(denNgay) - Date.parse(tuNgay)) / miliGiayMoiNgay + 1;
}

export function tinhKyTruoc(ky) {
  const soNgay = tongSoNgay(ky);
  const [tuNgay] = cacNgayTrongKhoang(ky.tuNgay, -soNgay, 1);
  const [denNgay] = cacNgayTrongKhoang(ky.tuNgay, -1, 1);
  return tuNgay >= '0001-01-01' ? { tuNgay, denNgay } : null;
}

export function cacNgayTrongKhoang(tuNgay, buoc, soNgay) {
  const moc = Date.parse(tuNgay) + buoc * miliGiayMoiNgay;
  return Array.from({ length: soNgay }, (_, i) => new Date(moc + i * miliGiayMoiNgay).toISOString().slice(0, 10));
}

export function taoNoiDungCsv(baoCao) {
  const { tenCumRap, tuNgay, denNgay, daTruHoanTien, tongQuan, chiTietTheoNgay } = baoCao;
  const tien = ({ doanhThuVe, doanhThuDichVu, tongDoanhThu }) => [doanhThuVe, doanhThuDichVu, tongDoanhThu];
  const dong = [
    ['Báo cáo doanh thu'],
    ['Cụm rạp', tenCumRap],
    ['Từ ngày', dinhDangNgay(tuNgay), 'Đến ngày', dinhDangNgay(denNgay)],
    ['Cơ sở tính', daTruHoanTien ? 'Số tiền sau hoàn tiền' : 'Số tiền đã thu trước hoàn tiền'],
    ['Ngày', 'Doanh thu vé (VND)', 'Doanh thu dịch vụ (VND)', 'Tổng doanh thu (VND)'],
    ...chiTietTheoNgay.map(item => [dinhDangNgay(item.ngay), ...tien(item)]),
    ['Tổng cộng', ...tien(tongQuan)],
  ];
  function oCsv(value) {
    if (typeof value === 'number') return value.toString();
    const text = /^[\s]*[=+@-]|^[\r\t\n]/.test(value) ? "'" + value : value;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  return '\uFEFF' + dong.map(row => row.map(oCsv).join(',')).join('\r\n') + '\r\n';
}

export const nguonDoanhThu = [
  { nhan: 'Doanh thu vé', ma: 'doanhThuVe', mau: 've', icon: 'ticket' },
  { nhan: 'Doanh thu dịch vụ', ma: 'doanhThuDichVu', mau: 'dich-vu', icon: 'bag' },
];
export const tongDoanhThu = { nhan: 'Tổng doanh thu', ma: 'tongDoanhThu', mau: 'tong', icon: 'bars' };
export const cacChiSo = [...nguonDoanhThu, tongDoanhThu];
const phanTram = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });

const thayDoi = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });

export function dinhDangThayDoi(giaTri) {
  return thayDoi.format(giaTri);
}

export function tyTrong(muc, tong) {
  return phanTram.format(tong ? muc / tong : 0);
}

function diemDoanhThu(ngay, denNgay = ngay) {
  return { ngay, denNgay, doanhThuVe: 0, doanhThuDichVu: 0, tongDoanhThu: 0 };
}

export function diemTheoNgay(baoCao, trang, soNgayMoiTrang) {
  const offset = trang * soNgayMoiTrang;
  const theoNgay = new Map(baoCao.chiTietTheoNgay.map(dong => [dong.ngay, dong]));
  return cacNgayTrongKhoang(baoCao.tuNgay, offset, Math.min(tongSoNgay(baoCao) - offset, soNgayMoiTrang))
    .map(ngay => theoNgay.get(ngay) ?? diemDoanhThu(ngay));
}

export function chuoiDoanhThu(baoCao) {
  const soNgay = tongSoNgay(baoCao);
  const buoc = soNgay <= 31 ? 1 : Math.max(7, Math.ceil(soNgay / 31));
  const mocDau = Date.parse(baoCao.tuNgay);
  const cacNhom = Array.from({ length: Math.ceil(soNgay / buoc) }, (_, i) => {
    const batDau = i * buoc;
    const [ngay] = cacNgayTrongKhoang(baoCao.tuNgay, batDau, 1);
    const [denNgay] = cacNgayTrongKhoang(baoCao.tuNgay, Math.min(batDau + buoc, soNgay) - 1, 1);
    return diemDoanhThu(ngay, denNgay);
  });
  baoCao.chiTietTheoNgay.forEach(dong => {
    const nhom = cacNhom[Math.floor((Date.parse(dong.ngay) - mocDau) / miliGiayMoiNgay / buoc)];
    cacChiSo.forEach(({ ma }) => { nhom[ma] += dong[ma]; });
  });

  let luyKe = 0;
  return { buoc, diem: cacNhom.map(nhom => ({ ...nhom, luyKe: luyKe += nhom.tongDoanhThu })) };
}

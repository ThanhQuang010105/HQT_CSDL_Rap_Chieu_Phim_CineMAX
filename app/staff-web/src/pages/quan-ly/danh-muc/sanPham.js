export const loaiSanPham = {
  'Bắp': 'Bắp rang',
  'Nước': 'Nước uống',
  Souvenir: 'Lưu niệm',
  'Khác': 'Khác',
};

export const dangBan = 'Đang bán';
export const ngungBan = 'Ngừng bán';
export const oNhap = 'min-h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand';

export const maHienThi = ma => 'SP' + String(ma).padStart(3, '0');
export const formRong = { tenSanPham: '', loaiSanPham: '', donViTinh: '', donGia: '' };

const nhomSo = new Intl.NumberFormat('vi-VN');

// Giữ dạng chuỗi để không mất độ chính xác của DECIMAL(18,2).
export function docGiaBan(gia) {
  const chuoi = gia.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(chuoi))
    return chuoi.replaceAll('.', '').replace(',', '.');
  return chuoi.replace(',', '.');
}

export function giaBanHopLe(gia) {
  return /^\d{1,16}(\.\d{1,2})?$/.test(gia) && /[1-9]/.test(gia);
}

export function hienThiGiaBan(gia) {
  const [nguyen, le = ''] = String(gia).split('.');
  const phanLe = le.replace(/0+$/, '');
  return nhomSo.format(BigInt(nguyen)) + (phanLe ? ',' + phanLe : '');
}

export function soSanhGiaBan(a, b) {
  function doiSangDonViNho(row) {
    const [nguyen, le = ''] = String(row.donGiaVanBan ?? row.donGia).split('.');
    return BigInt(nguyen + le.padEnd(2, '0'));
  }
  const giaA = doiSangDonViNho(a);
  const giaB = doiSangDonViNho(b);
  return giaA === giaB ? 0 : giaA < giaB ? -1 : 1;
}

export const formTuSanPham = sp => ({
  tenSanPham: sp.tenSanPham,
  loaiSanPham: sp.loaiSanPham,
  donViTinh: sp.donViTinh,
  donGia: hienThiGiaBan(sp.donGiaVanBan ?? sp.donGia),
});

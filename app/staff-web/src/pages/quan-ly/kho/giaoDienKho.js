export const kieuOQuanLy = 'min-h-11 rounded-lg border border-line bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-1';
const kieuNut = 'inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed';
export const kieuNutChinh = kieuNut + ' bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted';
export const kieuNutPhu = kieuNut + ' border border-line bg-white text-ink hover:bg-canvas';
export const dinhDangSo = new Intl.NumberFormat('vi-VN');
export const maHienThi = ma => `SP${String(ma).padStart(3, '0')}`;
export const boDau = chu => chu.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/\p{Mark}/gu, '').replaceAll('đ', 'd');
export const khopTuKhoa = (mon, tuKhoa) =>
  boDau(`${maHienThi(mon.maSanPham)} ${mon.maSanPham} ${mon.tenSanPham}`).includes(tuKhoa);

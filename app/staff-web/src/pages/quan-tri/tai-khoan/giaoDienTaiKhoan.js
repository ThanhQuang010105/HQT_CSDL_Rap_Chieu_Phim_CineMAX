export const cacTrangThai = [
  ['', 'Tất cả'], ['Chưa có tài khoản', 'Chưa cấp tài khoản'],
  ['Hoạt động', 'Đang hoạt động'], ['Khóa', 'Đã khóa'],
];
export const nhanTrangThai = Object.fromEntries(cacTrangThai);
export const mauTrangThai = {
  'Chưa có tài khoản': 'text-muted', 'Hoạt động': 'text-emerald-700', 'Khóa': 'text-danger',
};
export const chuVietTat = ten => ten.trim().split(/\s+/u).slice(-2).map(t => t[0]).join('').toLocaleUpperCase('vi');

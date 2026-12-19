export const hoSoQuanLyRong = { hoTen: '', ngaySinh: '', gioiTinh: '', cmndCccd: '', dienThoai: '', diaChi: '',
  chucVu: 'Quản lý rạp', luongCoBan: '', loaiHinhLamViec: 'Full-time', hinhThucLuong: 'Theo tháng' };

export function kiemTraHoSoQuanLy(form, today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())) {
  const errors = {};
  if (!form.hoTen.trim()) errors.hoTen = 'Nhập họ và tên quản lý.';
  if (!form.ngaySinh) errors.ngaySinh = 'Chọn ngày sinh.';
  else if (form.ngaySinh > today) errors.ngaySinh = 'Ngày sinh không được ở tương lai.';
  if (!['Nam', 'Nữ', 'Khác'].includes(form.gioiTinh)) errors.gioiTinh = 'Chọn giới tính.';
  if (!/^\d{9}(\d{3})?$/.test(form.cmndCccd)) errors.cmndCccd = 'CMND / CCCD gồm 9 hoặc 12 chữ số.';
  if (!/^0\d{9}$/.test(form.dienThoai)) errors.dienThoai = 'Điện thoại gồm 10 số, bắt đầu bằng 0.';
  if (!Number.isFinite(Number(form.luongCoBan)) || Number(form.luongCoBan) <= 0) errors.luongCoBan = 'Nhập mức lương lớn hơn 0.';
  return errors;
}

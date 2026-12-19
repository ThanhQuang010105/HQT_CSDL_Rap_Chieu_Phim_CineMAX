export const trangThaiRap = ['Chuẩn bị vận hành', 'Đang hoạt động', 'Tạm ngừng hoạt động', 'Ngừng hoạt động'];
export function tienDoRap(item) {
  return [
    { label: 'Thông tin cụm rạp', done: !!(item.tenCumRap?.trim() && item.thanhPho?.trim() && item.diaChi?.trim()) },
    { label: 'Quản lý có tài khoản hoạt động', done: !!item.quanLyHopLe },
    { label: 'Phòng sẵn sàng có sơ đồ ghế', done: item.soPhongSanSang > 0 },
  ];
}
export function dieuKienConThieu(item) {
  const steps = tienDoRap(item);
  return [
    !steps[0].done && 'Thiếu thông tin cụm rạp',
    !steps[1].done && (item.maQuanLy ? 'Quản lý chưa có tài khoản hoạt động' : 'Chưa phân công quản lý'),
    !steps[2].done && (item.soPhong > 0 ? 'Chưa có phòng sẵn sàng với ghế hoạt động' : 'Chưa thiết lập phòng chiếu'),
  ].filter(Boolean);
}
export function loaiHoatDong(noiDung = '') {
  if (noiDung.startsWith('Tạo cụm rạp')) return { kind: 'created', label: 'Tạo cụm rạp' };
  if (noiDung.startsWith('Chuyển trạng thái')) return { kind: 'status', label: 'Trạng thái' };
  if (noiDung.startsWith('Khởi tạo phòng') || noiDung.startsWith('Xóa phòng')) return { kind: 'updated', label: 'Phòng chiếu' };
  if (noiDung.startsWith('Phân công quản lý') || noiDung.startsWith('Thay đổi quản lý')) return { kind: 'manager', label: 'Phân công quản lý' };
  if (noiDung.includes('ảnh đại diện')) return { kind: 'image', label: 'Ảnh đại diện' };
  return { kind: 'updated', label: noiDung.includes('và phân công quản lý') ? 'Thông tin / quản lý' : 'Thông tin cụm rạp' };
}
export function thoiGianHoatDong(value) {
  if (!value) return null;
  const iso = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value + 'Z';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : { iso: date.toISOString(), label: date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) };
}
export function locCumRap(rows, { search = '', city = '', status = '', sort = 'name' }) {
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const query = normalize(search.trim());
  return rows.filter(item => (!city || item.thanhPho === city) && (!status || item.trangThai === status)
    && normalize([item.tenCumRap, item.maCumRap, 'CR-' + item.maCumRap, item.diaChi, item.thanhPho].join(' ')).includes(query))
    .sort((a, b) => sort === 'newest' ? String(b.ngayTao).localeCompare(String(a.ngayTao)) || b.maCumRap - a.maCumRap
      : a.tenCumRap.localeCompare(b.tenCumRap, 'vi'));
}

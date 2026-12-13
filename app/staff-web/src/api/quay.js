import staffFetch from './staffFetch';

// Gọi API quầy bán vé (/api/quay) và ưu đãi (/api/quay/uu-dai).
// Lỗi nghiệp vụ trả về { maKetQua, message, chiTiet, duLieu }: giữ nguyên để màn hình
// xử lý từng mã (vd. TY_LE_GIAM_DA_DOI kèm tỷ lệ mới, GHE_DA_CO_NGUOI kèm ghế trùng).
async function goi(duongDan, { method = 'GET', body, signal, quyen = 'bán vé', goc = '/api/quay/' } = {}) {
  const response = await staffFetch(`${goc}${duongDan}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (response.ok) return response.status === 204 ? null : response.json();

  const data = await response.json().catch(() => null);
  const message = response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403 && !data?.maKetQua
      ? `Tài khoản hiện tại chưa có quyền ${quyen} (hoặc không đang trong ca).`
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.';
  throw Object.assign(new Error(message), {
    status: response.status,
    maKetQua: data?.maKetQua,
    chiTiet: data?.chiTiet,
    duLieu: data?.duLieu,
  });
}

const POST = (duongDan, body) => goi(duongDan, { method: 'POST', body: body ?? {} });

// ---------- BV1-BV3: suất chiếu, sơ đồ ghế, khách hàng ----------
export const laySuatChieu = (ngay, signal) => goi(`suat-chieu?ngay=${encodeURIComponent(ngay)}`, { signal });
export const laySoDoGhe = (maSuatChieu, signal) => goi(`suat-chieu/${maSuatChieu}/so-do-ghe`, { signal });
export const traCuuKhachHang = (dienThoai, signal) =>
  goi(`khach-hang?dienThoai=${encodeURIComponent(dienThoai)}`, { signal });
export const layDanhMucMon = signal => goi('danh-muc-mon', { signal });
export const layLoaiThe = signal => goi('loai-the', { signal });

// ---------- Thành viên: tìm, hồ sơ, đăng ký tại quầy ----------
export const timKhachHang = (tuKhoa, signal) => goi(`khach-hang/tim?tuKhoa=${encodeURIComponent(tuKhoa)}`, { signal });
export const layHoSoKhachHang = (maKhachHang, signal) => goi(`khach-hang/${maKhachHang}`, { signal });
export const dangKyThanhVien = ({ hoTen, dienThoai, email, ngaySinh, gioiTinh, maKhachHangDaCo }) =>
  POST('thanh-vien', {
    hoTen, dienThoai, email: email || null, ngaySinh: ngaySinh || null, gioiTinh: gioiTinh || null,
    cmndCccd: null, maKhachHangDaCo: maKhachHangDaCo ?? null,
  });

export const capThe = (maKhachHang, { tenLoaiThe, ngayKetThuc }) =>
  POST(`khach-hang/${maKhachHang}/the`, { tenLoaiThe, ngayKetThuc });

// ---------- GT1: lập phiếu khi khách đã đồng ý giá vé (ghế + ưu đãi từng vé); GT2: thêm bắp nước vào phiếu ----------
export const lapPhieu = ({ maSuatChieu, danhSachGhe, maKhachHang, maThe, tyLeGiamDaBao }) =>
  goi('phieu', { method: 'POST', body: { maSuatChieu, danhSachGhe, maKhachHang, maThe, tyLeGiamDaBao } });
export const themMonKem = (maHoaDon, mon) => POST(`phieu/${maHoaDon}/mon-kem`, { mon });

// ---------- Phiếu: đọc, tra cứu, chờ thanh toán ----------
export const layPhieuChoThanhToan = signal => goi('phieu/cho-thanh-toan', { signal });
export const traCuuPhieu = (ma, signal) => goi(`phieu/tra-cuu?ma=${encodeURIComponent(ma)}`, { signal });
export const docPhieu = (maHoaDon, signal) => goi(`phieu/${maHoaDon}`, { signal });

// ---------- BV5 / BV6 / BV8 ----------
// Tiền mặt: { phuongThuc: 'Tiền mặt', soTienKhachDua }. QR: chỉ { phuongThuc: 'QR' }; backend tự đọc tổng tiền
// từ CSDL và gọi cổng thanh toán giả lập, màn hình không gửi số tiền hay mã giao dịch.
export const thanhToan = (maHoaDon, { phuongThuc, soTienKhachDua }) =>
  POST(`phieu/${maHoaDon}/thanh-toan`, phuongThuc === 'QR' ? { phuongThuc } : { phuongThuc, soTienKhachDua });
// Xử lý lại khoản QR cổng ĐÃ thu (không tạo khoản thu mới); danh sách khoản đang chờ của cụm rạp.
export const xuLyLaiGiaoDich = maHoaDon => POST(`phieu/${maHoaDon}/xu-ly-lai-giao-dich`);
export const layGiaoDichChoXuLy = signal => goi('giao-dich-cho-xu-ly', { signal });
export const huyPhieu = maHoaDon => POST(`phieu/${maHoaDon}/huy`);
export const huyVe = (maHoaDon, danhSachVe) => POST(`phieu/${maHoaDon}/huy-ve`, { danhSachVe });
export const xacNhanDaHoanTien = (maHoaDon, { danhSachHoanTien, tongTien }) =>
  POST(`phieu/${maHoaDon}/xac-nhan-hoan-tien`, { danhSachHoanTien, tongTien });

// ---------- Xin nghỉ phép (/api/nghi-phep, dùng chung mọi vai trò ca trừ Quản lý) ----------
// Chỉ đơn của chính nhân viên đang đăng nhập; quản lý duyệt ở màn Duyệt đơn nghỉ phép.
const goiNghiPhep = (options = {}, duongDan = 'nghi-phep') => goi(duongDan, { ...options, goc: '/api/', quyen: 'xin nghỉ phép' });
export const layDonNghiPhep = signal => goiNghiPhep({ signal });
export const guiDonNghiPhep = ({ ngayBatDau, ngayKetThuc, lyDo }) =>
  goiNghiPhep({ method: 'POST', body: { ngayBatDau, ngayKetThuc, lyDo: lyDo?.trim() || null } });
// Thu hồi đơn đang chờ duyệt của chính mình; đơn được giữ lại với trạng thái Đã thu hồi.
export const thuHoiDonNghiPhep = maDonNghiPhep => goiNghiPhep({ method: 'POST', body: {} }, `nghi-phep/${maDonNghiPhep}/thu-hoi`);

// ---------- QL10: ưu đãi (vai trò Quản lý) ----------
const goiUuDai = (duongDan, options = {}) => goi(`uu-dai/${duongDan}`, { ...options, quyen: 'quản lý ưu đãi' });

export const layLoaiTheQuanLy = signal => goiUuDai('loai-the', { signal });
export const capNhatTyLeGiam = (maLoaiThe, tyLeGiamMoi, tyLeGiamCuDaXem) =>
  goiUuDai(`loai-the/${maLoaiThe}/ty-le-giam`, { method: 'PUT', body: { tyLeGiamMoi, tyLeGiamCuDaXem } });
export function layLichSuTyLeGiam({ maLoaiThe, tuNgay, denNgay } = {}, signal) {
  const query = new URLSearchParams();
  if (maLoaiThe) query.set('maLoaiThe', maLoaiThe);
  if (tuNgay) query.set('tuNgay', tuNgay);
  if (denNgay) query.set('denNgay', denNgay);
  const chuoi = query.toString();
  return goiUuDai(`lich-su${chuoi ? `?${chuoi}` : ''}`, { signal });
}

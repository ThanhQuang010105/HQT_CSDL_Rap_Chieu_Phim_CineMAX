import { ngayISO } from '../quay/banVe.js';

// Quy tắc xin nghỉ phép: khớp thủ tục quay.sp_GuiDonNghiPhep (thủ tục mới là nơi quyết định, đây chỉ để báo lỗi sớm).
export const SO_NGAY_NGHI_TOI_DA = 30;
export const SO_NGAY_DAT_TRUOC_TOI_DA = 365;
export const LY_DO_TOI_DA = 300;

const DANG_NGAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// "Hôm nay" theo lịch Việt Nam (như quay.fn_BayGio ở SQL), không phụ thuộc múi giờ của máy quầy.
// Trả về Date có ngày/tháng/năm địa phương trùng ngày ở Việt Nam, để các hàm bên dưới dùng như cũ.
export function homNayVietNam(bayGio = new Date()) {
  const [nam, thang, ngay] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(bayGio).split('-').map(Number);
  return new Date(nam, thang - 1, ngay);
}

const congNgay = (homNay, soNgay) => new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate() + soNgay);

export const ngayNghiSomNhat = (homNay = new Date()) => ngayISO(congNgay(homNay, 1));
export const ngayNghiMuonNhat = (homNay = new Date()) => ngayISO(congNgay(homNay, SO_NGAY_DAT_TRUOC_TOI_DA));

// Ngày cuối: thủ tục chỉ giới hạn ngày bắt đầu (365 ngày) và độ dài đơn (30 ngày), nên ngày cuối được
// phép vượt mốc 365 ngày. Tối đa = ngày bắt đầu + 29; chưa chọn ngày bắt đầu thì tính từ mốc muộn nhất.
export function ngayKetThucMuonNhat(ngayBatDau, homNay = new Date()) {
  const goc = ngaySo(ngayBatDau) === null ? ngayNghiMuonNhat(homNay) : ngayBatDau;
  const [nam, thang, ngay] = goc.split('-').map(Number);
  return ngayISO(new Date(nam, thang - 1, ngay + SO_NGAY_NGHI_TOI_DA - 1));
}

// "2030-01-10" -> số ngày kể từ mốc chung; null nếu không phải ngày có thật (vd. 2030-02-31).
function ngaySo(chuoi) {
  const khop = DANG_NGAY.exec(chuoi ?? '');
  if (!khop) return null;
  const [nam, thang, ngay] = khop.slice(1).map(Number);
  const d = new Date(Date.UTC(nam, thang - 1, ngay));
  return d.getUTCFullYear() === nam && d.getUTCMonth() === thang - 1 && d.getUTCDate() === ngay ? d.getTime() / 86_400_000 : null;
}

// Số ngày nghỉ tính cả hai đầu; null khi chưa đủ hai ngày hợp lệ hoặc ngược nhau.
export function soNgayNghi(ngayBatDau, ngayKetThuc) {
  const batDau = ngaySo(ngayBatDau);
  const ketThuc = ngaySo(ngayKetThuc);
  return batDau === null || ketThuc === null || ketThuc < batDau ? null : ketThuc - batDau + 1;
}

// Trả { hopLe, loi: { ngayBatDau, ngayKetThuc, lyDo } }.
export function kiemTraDonNghi({ ngayBatDau = '', ngayKetThuc = '', lyDo = '' } = {}, homNay = new Date()) {
  const loi = {};
  if (!ngayBatDau) loi.ngayBatDau = 'Chọn ngày bắt đầu nghỉ.';
  else if (ngaySo(ngayBatDau) === null) loi.ngayBatDau = 'Ngày bắt đầu không hợp lệ.';
  else if (ngayBatDau < ngayNghiSomNhat(homNay)) loi.ngayBatDau = 'Chỉ xin nghỉ từ ngày mai trở đi.';
  else if (ngayBatDau > ngayNghiMuonNhat(homNay)) loi.ngayBatDau = `Chỉ xin nghỉ trước tối đa ${SO_NGAY_DAT_TRUOC_TOI_DA} ngày.`;

  if (!ngayKetThuc) loi.ngayKetThuc = 'Chọn ngày nghỉ cuối cùng.';
  else if (ngaySo(ngayKetThuc) === null) loi.ngayKetThuc = 'Ngày kết thúc không hợp lệ.';
  else if (!loi.ngayBatDau && ngayKetThuc < ngayBatDau) loi.ngayKetThuc = 'Ngày kết thúc không được trước ngày bắt đầu.';
  else if (!loi.ngayBatDau && soNgayNghi(ngayBatDau, ngayKetThuc) > SO_NGAY_NGHI_TOI_DA) loi.ngayKetThuc = `Mỗi đơn nghỉ tối đa ${SO_NGAY_NGHI_TOI_DA} ngày.`;

  if (lyDo.trim().length > LY_DO_TOI_DA) loi.lyDo = `Lý do tối đa ${LY_DO_TOI_DA} ký tự.`;
  return { hopLe: Object.keys(loi).length === 0, loi };
}

// Chỉ đơn đang chờ duyệt mới thu hồi được; thủ tục quay.sp_ThuHoiDonNghiPhep kiểm tra lại cùng điều kiện và quyền chủ đơn.
export const laDonThuHoiDuoc = don => don?.trangThaiDuyet === 'Chờ duyệt';

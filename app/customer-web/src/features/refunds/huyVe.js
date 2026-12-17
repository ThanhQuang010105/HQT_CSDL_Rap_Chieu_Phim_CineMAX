import { veDaSanSang } from '../payment/thanhToanController.js';

export function coTheXemLichSu(phieu, id) {
  if (phieu?.maDatVe !== id || phieu?.kenhDat !== 'Online' || !Array.isArray(phieu.danhSachVe)) return false;
  if (veDaSanSang(phieu, id)) return true;
  const coVeHieuLuc = phieu.danhSachVe.some(v => v.trangThai === 'Đã xuất');
  const coSuCo = phieu.danhSachVe.some(v => v.trangThai === 'Chờ hoàn tiền/Đổi suất');
  if (coSuCo && coVeHieuLuc) return false;
  const trangThai = coVeHieuLuc ? 'Đã thanh toán' : coSuCo ? 'Chờ hoàn tiền/Đổi suất' : 'Đã hủy';
  return phieu.trangThaiPhieu === trangThai && Boolean(phieu.thanhToan?.phuongThuc)
    && (!phieu.donDichVu || ['Đã thanh toán', 'Đã giao'].includes(phieu.donDichVu.trangThai))
    && phieu.trangThaiHoaDon === 'Đã thanh toán' && phieu.thanhToan?.maThanhToan > 0
    && phieu.thanhToan.soTien > 0 && phieu.thanhToan.soTien === phieu.tongThanhToan
    && phieu.danhSachVe.some(ve => ve.hoanTien?.maHoanTien > 0)
    && phieu.danhSachVe.every(ve => ve.maVe > 0 && (ve.trangThai === 'Đã xuất'
      || (['Đã hủy', 'Chờ hoàn tiền/Đổi suất'].includes(ve.trangThai) && ve.hoanTien?.maHoanTien > 0)));
}


export function validateQuote(quote, ids, phieu) {
  const rows = quote?.danhSachVe;
  const selected = phieu.danhSachVe.filter(ticket => ids.includes(ticket.maVe));
  if (!quote?.maBaoGia || !Array.isArray(rows) || rows.length !== ids.length || selected.length !== ids.length ||
      !selected.every(ticket => rows.some(row => row.maVe === ticket.maVe && row.tienThucTra === ticket.tienThucTra &&
        row.tienHoan >= 0 && row.tienPhat >= 0 && row.tienHoan + row.tienPhat === row.tienThucTra))) {
    throw new Error('Không đối chiếu được chi tiết vé. Hãy tải lại phiếu.');
  }
  return quote;
}

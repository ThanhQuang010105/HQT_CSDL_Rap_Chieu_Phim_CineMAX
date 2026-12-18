import { goiKhach } from '../../api/khach.js';
import { thanhToanOnline } from '../../api/thanhToan.js';
import { docChiTietPhieuDat } from '../../api/datVe.js';

const phuongThucTheoKenh = { momo: 'Ví điện tử', vnpay: 'QR', qr: 'QR', card: 'Thẻ' };

export function dongHoPhieu(phieu, lucNhan = Date.now()) {
  const raw = phieu.thoiGianHetHan;
  const coMuiGio = typeof raw === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(raw);
  const hanSql = typeof raw === 'string' ? Date.parse(coMuiGio ? raw : raw + '+07:00') : NaN;
  const conLai = Math.max(0, Number(phieu.soGiayConLai) || 0);
  return { hanSql, mocDemNguoc: lucNhan + conLai * 1000 };
}

export function veDaSanSang(phieu, maDatVe) {
  return phieu?.maDatVe === maDatVe
    && phieu.trangThaiPhieu === 'Đã thanh toán' && phieu.trangThaiHoaDon === 'Đã thanh toán'
    && phieu.thanhToan?.maThanhToan > 0 && Boolean(phieu.thanhToan.phuongThuc)
    && phieu.thanhToan.soTien > 0 && phieu.thanhToan.soTien === phieu.tongThanhToan
    && (!phieu.donDichVu || ['Đã thanh toán', 'Đã giao'].includes(phieu.donDichVu.trangThai))
    && phieu.danhSachVe?.length > 0 && phieu.danhSachVe.every(ve => ve.maVe > 0 && ve.trangThai === 'Đã xuất');
}

export function taoDieuPhoiThanhToan(getOrder) {
  let phien = 0;
  let dangGui = false;

  async function xacNhan(kenh, maYeuCau) {
    const order = getOrder();
    const maDatVe = order?.liveBookingId;
    const phuongThuc = phuongThucTheoKenh[kenh];
    if (!maDatVe || !phuongThuc || !maYeuCau || dangGui || order.reconciling) return;

    const phienGui = phien;
    const conHieuLuc = () => phienGui === phien && getOrder()?.liveBookingId === maDatVe;
    const xuLyThanhCong = (phieu) => {
      if (!conHieuLuc() || !veDaSanSang(phieu, maDatVe)) return false;
      order.completeLivePaymentSuccess?.(phieu);
      order.refreshLiveShowtimes?.();
      return true;
    };

    dangGui = true;
    order.setLivePaymentBusy?.(true);
    try {
      if (!order.isLoggedIn) {
        await goiKhach('datve/hoan-tre/' + maDatVe + '/chuan-bi', { maYeuCau });
        if (!conHieuLuc() || getOrder()?.isLoggedIn) return;
      }
      const ketQua = await thanhToanOnline(maDatVe, {
        phuongThuc, maYeuCau, yeuCauDangNhap: Boolean(order.isLoggedIn),
      });
      if (!conHieuLuc()) return;
      if (!['OK', 'DA_GHI_NHAN'].includes(ketQua?.maKetQua) || !xuLyThanhCong(ketQua.phieuDat)) {
        order.showLivePaymentError?.('Chưa nhận được xác nhận thanh toán và vé hợp lệ. Vui lòng kiểm tra lại.');
      }
    } catch (err) {
      if (!conHieuLuc()) return;
      if (err.chiTiet?.choDoiSoat) {
        order.markReconciling();
        return;
      }
      if (err.maKetQua === 'DA_CHUYEN_HOAN') {
        order.clearBooking();
        order.openHome();
        order.refreshLiveShowtimes();
        order.showToast(err.message);
        return;
      }
      // Mất phản hồi sau commit: đọc lại phiếu trước khi báo lỗi và giữ nguyên mã khi thử lại.
      if (!err.status || err.status >= 500) {
        try {
          const phieu = await docChiTietPhieuDat(maDatVe, undefined, Boolean(order.isLoggedIn));
          if (!conHieuLuc() || xuLyThanhCong(phieu)) return;
          if (phieu.choDoiSoat) {
            order.markReconciling();
            return;
          }
        } catch {
          // Không suy diễn trạng thái thanh toán khi không đọc được phiếu.
        }
      }
      if (conHieuLuc()) order.showLivePaymentError?.(err.message || 'Chưa thể xác nhận thanh toán. Vui lòng thử lại.');
    } finally {
      if (conHieuLuc()) {
        dangGui = false;
        order.setLivePaymentBusy?.(false);
      }
    }
  }

  return {
    handleLivePaymentResolve: xacNhan,
    resetLivePayment() { phien += 1; dangGui = false; },
  };
}

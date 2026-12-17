import { huyPhieuOnline } from '../api/datVe.js';

export function taoDieuPhoiHuyPhieu(getBridge) {
  let dangHuy = false;
  return async function huyPhieuHienTai() {
    const bridge = getBridge();
    const maDatVe = bridge?.liveBookingId;
    if (!maDatVe) return true;
    if (dangHuy || bridge.reconciling) return false;
    dangHuy = true;
    try {
      await huyPhieuOnline(maDatVe, Boolean(bridge.isLoggedIn));
      if (getBridge()?.liveBookingId !== maDatVe) return false;
      bridge.clearBooking?.();
      bridge.refreshLiveShowtimes?.();
      return true;
    } catch (err) {
      if (getBridge()?.liveBookingId === maDatVe) bridge.showToast(err.message);
      return false;
    } finally {
      dangHuy = false;
    }
  };
}

import { huyPhieuOnline } from '../../api/datVe.js';

export async function cancelCurrentBooking({ id, member, isCurrent, onCancelled, simulateExpiry = false }) {
  const result = await huyPhieuOnline(id, member, simulateExpiry);
  if (result?.maKetQua && result.maKetQua !== 'OK') {
    throw new Error(result.message || 'Không thể hủy phiếu đặt vé.');
  }
  if (!isCurrent()) return false;
  onCancelled();
  return true;
}


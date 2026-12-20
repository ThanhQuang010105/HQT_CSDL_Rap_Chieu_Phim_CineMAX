import { goiKhach } from '../../api/khach';

const keyFor = customer => 'cinemax.mon.request.' + customer;
const requestsInMemory = new Map();

export function pendingOrderRequest(customer) {
  try {
    const row = JSON.parse(sessionStorage.getItem(keyFor(customer)));
    return row?.maYeuCau && row.maCumRap > 0 && Array.isArray(row.danhSachMon) ? row : requestsInMemory.get(customer) ?? null;
  } catch { return requestsInMemory.get(customer) ?? null; }
}

export async function createStandaloneOrder(customer, cinema, items) {
  if (customer === 'guest') await goiKhach('datve/mon-rieng/phien', {});
  // Giữ yêu cầu gốc qua reload hoặc mất phản hồi; server trả lại đúng đơn đã lập.
  const pending = pendingOrderRequest(customer);
  if (!pending && (!cinema || !items?.length)) throw new Error('Không có yêu cầu lập đơn để tiếp tục.');
  const request = pending ?? { maCumRap: Number(cinema), maYeuCau: crypto.randomUUID(), danhSachMon: items };
  requestsInMemory.set(customer, request);
  try { sessionStorage.setItem(keyFor(customer), JSON.stringify(request)); } catch { /* API vẫn chống gửi trùng trong lần gọi này. */ }
  try {
    const result = await goiKhach('datve/mon-rieng', { ...request, yeuCauDangNhap: customer !== 'guest' });
    if (!result?.donHang?.maDonHang) throw new Error('Chưa xác nhận được đơn. Vui lòng thử lại.');
    requestsInMemory.delete(customer);
    try { sessionStorage.removeItem(keyFor(customer)); } catch { /* Có thể gửi lại cùng khóa một cách an toàn. */ }
    return result.donHang;
  } catch (error) {
    if (error.status === 400 || ['KHONG_DU_TON', 'QUA_NHIEU_DON_DANG_GIU'].includes(error.maKetQua)) {
      requestsInMemory.delete(customer);
      try { sessionStorage.removeItem(keyFor(customer)); } catch { /* Không đổi kết quả API. */ }
    }
    throw error;
  }
}

export function standalonePaymentAttempt(customer, id) {
  const storageKey = `cinemax.mon.payment.${customer}.${id}`;
  try {
    const row = JSON.parse(sessionStorage.getItem(storageKey));
    if (row?.key && ['QR', 'Thẻ', 'Ví điện tử'].includes(row.method)) return row;
  } catch { /* Tạo yêu cầu mới trước lần thanh toán đầu tiên. */ }
  return null;
}

export function saveStandalonePaymentAttempt(customer, id, attempt) {
  try { sessionStorage.setItem(`cinemax.mon.payment.${customer}.${id}`, JSON.stringify(attempt)); } catch { /* Vẫn giữ trong state của hộp thoại. */ }
}

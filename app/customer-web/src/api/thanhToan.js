import customerFetch, { ApiError, docJsonAnToan } from './customerFetch.js';

export async function thanhToanOnline(maDatVe, payload) {
  const response = await customerFetch(`/api/datve/phieu/${maDatVe}/thanh-toan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await docJsonAnToan(response);
  if (!response.ok) {
    throw new ApiError(body?.message || 'Không thể xác nhận thanh toán.', {
      status: response.status,
      chiTiet: { choDoiSoat: body?.choDoiSoat === true },
      maKetQua: body?.maKetQua ?? null,
    });
  }
  return body;
}

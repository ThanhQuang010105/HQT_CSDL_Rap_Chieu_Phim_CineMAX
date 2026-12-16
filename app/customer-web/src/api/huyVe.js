import customerFetch, { ApiError, docJsonAnToan } from './customerFetch.js';

export async function guiHuyVe(maDatVe, danhSachVe, yeuCauDangNhap, maBaoGia) {
  const action = maBaoGia ? 'huy-ve' : 'huy-ve/xem-truoc';
  const response = await customerFetch(`/api/datve/phieu/${maDatVe}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ danhSachVe, yeuCauDangNhap, maBaoGia }),
  });
  const data = await docJsonAnToan(response);
  if (!response.ok || !['OK', 'DA_HUY'].includes(data?.maKetQua)) {
    throw new ApiError(data?.message || 'Chưa nhận được kết quả. Vui lòng tra cứu lại vé.', {
      status: response.status, maKetQua: data?.maKetQua,
    });
  }
  return data;
}

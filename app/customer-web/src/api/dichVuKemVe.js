import customerFetch, { ApiError, docJsonAnToan } from './customerFetch.js';

async function parseDichVuOrThrow(response, fallbackMessage) {
  const body = await docJsonAnToan(response);
  if (!response.ok) {
    throw new ApiError(body?.message || fallbackMessage, {
      status: response.status,
      maKetQua: body?.maKetQua ?? null,
      chiTiet: body?.chiTiet ?? null,
    });
  }
  return body;
}

export async function docDanhMucDichVuTheoSuat(maSuatChieu, signal) {
  const response = await fetch(`/api/datve/suat-chieu/${maSuatChieu}/dich-vu`, {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });
  return parseDichVuOrThrow(response, 'Không thể tải danh mục bắp nước tại rạp.');
}

export async function themMonKemVeOnline(maDatVe, payload, signal) {
  const response = await customerFetch(`/api/datve/phieu/${maDatVe}/dich-vu`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  return parseDichVuOrThrow(response, 'Không thể thêm bắp nước vào phiếu đặt vé.');
}

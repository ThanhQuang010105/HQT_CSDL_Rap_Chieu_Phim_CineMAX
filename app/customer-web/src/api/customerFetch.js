export const customerSessionExpiredEvent = 'cinemax:customer-session-expired';

export class ApiError extends Error {
  constructor(message, { status = 0, maKetQua = null, cacGheTrung = null, soVeDaDatHomNay = null, veToiDaMoiNgay = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.maKetQua = maKetQua;
    this.cacGheTrung = cacGheTrung;
    this.soVeDaDatHomNay = soVeDaDatHomNay;
    this.veToiDaMoiNgay = veToiDaMoiNgay;
  }
}

export async function docJsonAnToan(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export default async function customerFetch(url, options) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  if (response.status === 401) {
    window.dispatchEvent(new Event(customerSessionExpiredEvent));
  }
  return response;
}

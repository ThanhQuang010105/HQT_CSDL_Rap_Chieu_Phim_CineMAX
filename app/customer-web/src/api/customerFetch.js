export const customerSessionExpiredEvent = 'cinemax:customer-session-expired';

let sessionVersion = 0;
export function changeCustomerSession() { sessionVersion++; }

export class ApiError extends Error {
  constructor(message, {
    status = 0,
    maKetQua = null,
    cacGheTrung = null,
    soVeDaDatHomNay = null,
    veToiDaMoiNgay = null,
    chiTiet = null,
  } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.maKetQua = maKetQua;
    this.cacGheTrung = cacGheTrung;
    this.soVeDaDatHomNay = soVeDaDatHomNay;
    this.veToiDaMoiNgay = veToiDaMoiNgay;
    this.chiTiet = chiTiet;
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
  const version = sessionVersion;
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  if (response.status === 401 && version === sessionVersion) {
    window.dispatchEvent(new Event(customerSessionExpiredEvent));
  }
  return response;
}

import staffFetch from './staffFetch';

export default async function docBaoCaoDoanhThu(ky, signal) {
  const query = new URLSearchParams(ky);
  const response = await staffFetch('/api/bao-cao/doanh-thu?' + query, { signal });
  if (response.ok) return response.json();

  const data = await response.json().catch(() => null);
  const message = response.status === 401 ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403 ? 'Chỉ quản lý đang trực tại cụm rạp mới xem được báo cáo.'
    : data?.message ?? 'Chưa tải được báo cáo doanh thu. Vui lòng thử lại.';
  throw new Error(message);
}

import staffFetch from './staffFetch';

async function goiDichVu(duongDan, { method = 'GET', body, signal } = {}) {
  const response = await staffFetch(`/api/dichvu/${duongDan}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (response.ok) return response.json();

  const data = await response.json().catch(() => null);
  const message = response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403
      ? 'Tài khoản hiện tại chưa có quyền thao tác tại quầy dịch vụ.'
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.';
  throw Object.assign(new Error(message), { status: response.status, maKetQua: data?.maKetQua });
}

export const layDanhMuc = signal => goiDichVu('danh-muc', { signal });
export const lapPhieuDichVu = mon => goiDichVu('phieu', { method: 'POST', body: { mon } });
export const huyPhieuDichVu = maDonHang => goiDichVu(`phieu/${maDonHang}/huy`, { method: 'POST' });
export const layPhieuThanhToan = (maDonHang, signal) => goiDichVu(`phieu/${maDonHang}/thanh-toan`, { signal });
export const xacNhanThanhToan = (maDonHang, phuongThuc, soTien) => goiDichVu(`phieu/${maDonHang}/thanh-toan`, {
  method: 'POST',
  body: { phuongThuc, soTien },
});
export const layDonGiaoMon = maHoaDon => goiDichVu(`hoa-don/${maHoaDon}/giao-mon`);
export const xacNhanGiaoMon = maHoaDon => goiDichVu(`hoa-don/${maHoaDon}/giao-mon`, { method: 'POST' });

import staffFetch from './staffFetch';

async function goiKho(duongDan, { method = 'GET', cacDong, body = cacDong ? { cacDong } : undefined, signal } = {}) {
  const response = await staffFetch(`/api/dichvu/kho/${duongDan}`, {
    method,
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.ok) return response.json();
  const data = await response.json().catch(() => null);
  const message = response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403
      ? 'Bạn cần quyền quản lý tại cụm rạp được phân công để thao tác.'
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.';
  throw Object.assign(new Error(message), { status: response.status, maKetQua: data?.maKetQua });
}

export const docKho = (nhapDauKy, signal) => goiKho(nhapDauKy ? 'nhap-dau-ky' : 'ton-hien-tai', { signal });
export const nhapTonDauKy = cacDong => goiKho('nhap-dau-ky', { method: 'POST', cacDong });
export const docKhoKiemKe = signal => goiKho('kiem-ke', { signal });
export const luuKiemKe = cacDong => goiKho('kiem-ke', { method: 'POST', cacDong });
export const capNhatNguongTon = (maSanPham, mucTonToiThieu) =>
  goiKho(`san-pham/${maSanPham}/muc-ton-toi-thieu`, { method: 'PATCH', body: { mucTonToiThieu } });

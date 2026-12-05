import staffFetch from './staffFetch';

async function goiKho(duongDan, { method = 'GET', cacDong, signal } = {}) {
  const response = await staffFetch(`/api/dichvu/kho/${duongDan}`, {
    method,
    signal,
    headers: cacDong ? { 'Content-Type': 'application/json' } : undefined,
    body: cacDong ? JSON.stringify({ cacDong }) : undefined,
  });

  if (response.ok) return response.json();
  const data = await response.json().catch(() => null);
  const message = response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403
      ? 'Bạn cần quyền quản lý trong ca tại cụm rạp để thao tác.'
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.';
  throw Object.assign(new Error(message), { status: response.status, maKetQua: data?.maKetQua });
}

export const docKho = (nhapDauKy, signal) => goiKho(nhapDauKy ? 'nhap-dau-ky' : 'ton-hien-tai', { signal });
export const nhapTonDauKy = cacDong => goiKho('nhap-dau-ky', { method: 'POST', cacDong });

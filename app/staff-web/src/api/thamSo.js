import staffFetch from './staffFetch';

async function goi(duongDan, { body, signal } = {}) {
  const response = await staffFetch(`/api/dichvu/tham-so${duongDan}`, {
    method: body ? 'POST' : 'GET',
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.ok) return response.json();
  const data = await response.json().catch(() => null);
  throw new Error(response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403
      ? 'Chỉ Quản trị hệ thống được xem và sửa tham số.'
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.');
}

export const docThamSo = signal => goi('', { signal });
export const capNhatThamSo = (tenThamSo, giaTri) => goi(`/${encodeURIComponent(tenThamSo)}`, { body: { giaTri } });

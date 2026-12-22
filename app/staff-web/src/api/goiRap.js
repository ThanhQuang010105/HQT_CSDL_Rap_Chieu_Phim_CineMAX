import staffFetch from './staffFetch';

// Gọi API module Rạp; lỗi trả về kèm câu thông báo tiếng Việt của máy chủ.
export default async function goiRap(duongDan, { body, method, signal, loiQuyen } = {}) {
  const response = await staffFetch(`/api/rap${duongDan}`, {
    method: method ?? (body ? 'POST' : 'GET'),
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.ok) return response.json();
  const data = await response.json().catch(() => null);
  const message = response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403
      ? loiQuyen ?? 'Bạn không có quyền thực hiện thao tác này.'
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.';
  throw Object.assign(new Error(message), { status: response.status, maKetQua: data?.maKetQua });
}

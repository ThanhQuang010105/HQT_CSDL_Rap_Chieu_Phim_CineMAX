import staffFetch from './staffFetch';

export async function goiTaiKhoan({ maNhanVien, body, signal, action } = {}) {
  const response = await staffFetch('/api/quan-tri/tai-khoan-nhan-vien' + (maNhanVien ? '/' + maNhanVien : '') + (action ? '/' + action : ''), {
    method: action ? 'PUT' : body ? 'POST' : 'GET', signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data;
  throw Object.assign(new Error(response.status === 403 ? 'Chức năng dành cho quản trị hệ thống.'
    : data?.message ?? 'Chưa thể xử lý tài khoản. Vui lòng thử lại.'), { maKetQua: data?.maKetQua });
}

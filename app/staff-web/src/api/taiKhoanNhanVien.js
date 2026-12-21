import staffFetch from './staffFetch';

export async function taoHoSoQuanLy(body) {
  const response = await staffFetch('/api/quan-tri/tai-khoan-nhan-vien/ho-so-quan-ly', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  throw Object.assign(new Error(data?.message || Object.values(data?.errors ?? {}).flat().join(' ') || 'Chưa tạo được hồ sơ quản lý.'),
    { fields: data?.errors, maKetQua: data?.maKetQua });
}

export async function goiTaiKhoan({ maNhanVien, body, signal, action } = {}) {
  const response = await staffFetch('/api/quan-tri/tai-khoan-nhan-vien' + (maNhanVien ? '/' + maNhanVien : '') + (action ? '/' + action : ''), {
    method: action && body ? 'PUT' : body ? 'POST' : 'GET', signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data;
  throw Object.assign(new Error(response.status === 403 ? 'Chức năng dành cho quản trị hệ thống.'
    : data?.message ?? 'Chưa thể xử lý tài khoản. Vui lòng thử lại.'), { maKetQua: data?.maKetQua });
}

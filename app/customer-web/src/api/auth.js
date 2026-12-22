import { ApiError, docJsonAnToan } from './customerFetch';

export async function login(tenDangNhap, matKhau) {
  const response = await fetch('/api/auth/khach-hang/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ tenDangNhap, matKhau }),
  });
  const body = await docJsonAnToan(response);
  if (!response.ok) {
    throw new ApiError(
      body?.message || 'Chưa thể đăng nhập. Vui lòng kiểm tra tài khoản hoặc kết nối API.',
      { status: response.status },
    );
  }
  return body;
}

export async function logout() {
  const response = await fetch('/api/auth/khach-hang/logout', {
    method: 'POST',
    credentials: 'same-origin',
  });
  if (!response.ok && response.status !== 401) throw new ApiError('Chưa thể đăng xuất. Vui lòng thử lại.', { status: response.status });
}

export async function getCurrentCustomer(signal) {
  const response = await fetch('/api/auth/khach-hang/me', {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new ApiError('Không thể kiểm tra phiên đăng nhập.', { status: response.status });
  }
  return docJsonAnToan(response);
}

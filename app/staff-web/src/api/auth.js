export async function login(maNguoiDung, matKhau) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ maNguoiDung, matKhau }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Chưa thể đăng nhập. Vui lòng kiểm tra tài khoản hoặc kết nối API.');
  }
}

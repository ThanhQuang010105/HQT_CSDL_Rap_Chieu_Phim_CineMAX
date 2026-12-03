const json = { 'Content-Type': 'application/json' };

// Đăng nhập nhân viên. Thành công: trả về thông tin phiên { maNhanVien, hoTen, vaiTro, tenVaiTro, tenCumRap }.
export async function login(tenDangNhap, matKhau) {
  let response;
  try {
    response = await fetch('/api/auth/nhan-vien/login', {
      method: 'POST',
      headers: json,
      credentials: 'same-origin',
      body: JSON.stringify({ tenDangNhap, matKhau }),
    });
  } catch {
    throw new Error('Không kết nối được máy chủ. Vui lòng kiểm tra API rồi thử lại.');
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Chưa thể đăng nhập. Vui lòng thử lại.');
  }
  return response.json();
}

export async function getMe() {
  const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Chưa kiểm tra được phiên đăng nhập.');
  return response.json();
}

export async function logout() {
  const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  if (!response.ok) throw new Error('Đăng xuất chưa thành công.');
}

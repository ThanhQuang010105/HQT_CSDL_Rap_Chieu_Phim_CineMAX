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

// Phiên hiện tại; null nếu chưa đăng nhập hoặc không gọi được API.
export async function getMe() {
  try {
    const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export async function logout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    /* mất kết nối vẫn cho thoát khỏi giao diện */
  }
}

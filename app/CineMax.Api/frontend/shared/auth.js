// TODO: nối với /api/auth/login | /logout | /me khi AuthController làm xong.
const auth = {
  me:     () => api.get('/api/auth/me'),
  login:  (maNguoiDung, matKhau) => api.post('/api/auth/login', { maNguoiDung, matKhau }),
  logout: async () => { await api.post('/api/auth/logout'); location.href = '/index.html'; },
};

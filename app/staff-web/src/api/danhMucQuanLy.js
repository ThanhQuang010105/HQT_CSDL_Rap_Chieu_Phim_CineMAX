import staffFetch from './staffFetch';

const sanPham = '/api/dichvu/quan-ly/danh-muc/san-pham';
const combo = '/api/dichvu/quan-ly/danh-muc/combo';

async function goiApi(url, options) {
  const response = await staffFetch(url, options);
  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data;

  const message = response.status === 401 ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403 ? 'Bạn cần quyền quản lý để sử dụng chức năng này.'
    : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.';
  throw new Error(message);
}

function guiJson(url, method, data) {
  return goiApi(url, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
}

export function laySanPham(filters, signal) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value.trim()));
  return goiApi(query.size ? `${sanPham}?${query}` : sanPham, { signal });
}

export function layCombo({ tuKhoa, trangThai }, signal) {
  const query = new URLSearchParams();
  if (tuKhoa.trim()) query.set('tuKhoa', tuKhoa.trim());
  if (trangThai) query.set('trangThai', trangThai);
  return goiApi(query.size ? `${combo}?${query}` : combo, { signal });
}

export function layChiTietCombo(ma, signal) {
  return goiApi(`${combo}/${ma}`, { signal });
}

export function luuCombo(ma, data) {
  return ma ? guiJson(`${combo}/${ma}`, 'PUT', data) : guiJson(combo, 'POST', data);
}

export function doiTrangThaiCombo(ma, trangThai) {
  return guiJson(`${combo}/${ma}/trang-thai`, 'PATCH', { trangThai });
}

export function luuSanPham(ma, data) {
  return ma ? guiJson(`${sanPham}/${ma}`, 'PUT', data) : guiJson(sanPham, 'POST', data);
}

export function doiTrangThaiSanPham(ma, trangThai) {
  return guiJson(`${sanPham}/${ma}/trang-thai`, 'PATCH', { trangThai });
}

export function taiAnhSanPham(ma, file) {
  return guiAnh(`/api/tep-anh/san-pham/${ma}`, 'POST', file);
}

export function taiAnhCombo(ma, file) {
  return guiAnh(`/api/tep-anh/combo/${ma}`, 'PUT', file);
}

function guiAnh(url, method, file) {
  const body = new FormData();
  body.append('file', file);
  return goiApi(url, { method, body });
}

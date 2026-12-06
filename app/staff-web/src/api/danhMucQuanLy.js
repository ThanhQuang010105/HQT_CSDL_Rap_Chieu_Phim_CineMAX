import staffFetch from './staffFetch';

const sanPham = '/api/dichvu/quan-ly/danh-muc/san-pham';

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

export function luuSanPham(ma, data) {
  return ma ? guiJson(`${sanPham}/${ma}`, 'PUT', data) : guiJson(sanPham, 'POST', data);
}

export function doiTrangThaiSanPham(ma, trangThai) {
  return guiJson(`${sanPham}/${ma}/trang-thai`, 'PATCH', { trangThai });
}

export function taiAnhSanPham(ma, file) {
  const body = new FormData();
  body.append('file', file);
  return goiApi(`/api/tep-anh/san-pham/${ma}`, { method: 'POST', body });
}

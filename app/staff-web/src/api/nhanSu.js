import staffFetch from './staffFetch';

export function duongDanNhanSu(path, filters = {}) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '' && value != null));
  return '/api/nhan-su/' + path + (query.size ? '?' + query.toString() : '');
}

export async function goiNhanSu(url, { signal, method = 'GET', body } = {}) {
  const res = await staffFetch(url, {
    method, signal,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (res.ok && data !== null) return data;
  const message = res.status === 403 ? 'Chức năng dành cho quản lý đang trực tại cụm rạp.'
    : data?.message ?? (res.status === 400 ? 'Kiểm tra lại thông tin đã nhập.' : 'Không thể tải hoặc lưu dữ liệu nhân sự.');
  throw Object.assign(new Error(message), { maKetQua: data?.maKetQua, xungDot: data?.xungDot, maPhanCong: data?.maPhanCong });
}

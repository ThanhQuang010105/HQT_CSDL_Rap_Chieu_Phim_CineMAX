import staffFetch, { staffSessionExpiredEvent } from './staffFetch';

const root = '/api/quan-tri/cum-rap';
async function request(path = '', options = {}) {
  const response = await staffFetch(root + path, options);
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.message || Object.values(result?.errors ?? {}).flat().join(' ') || 'Không xử lý được dữ liệu cụm rạp.');
    error.fields = result?.errors;
    error.status = response.status;
    throw error;
  }
  return result;
}
const json = data => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
export const docCumRap = signal => request('', { signal });
export const docChiTietCumRap = (ma, signal) => request('/' + ma, { signal });
export const docQuanLyCumRap = signal => request('/quan-ly', { signal });
export const luuCumRap = (ma, data) => request(ma ? '/' + ma : '', { method: ma ? 'PUT' : 'POST', ...json(data) });
export const doiTrangThaiCumRap = (item, trangThai) => request('/' + item.maCumRap + '/trang-thai', { method: 'PUT', ...json({ phienBan: item.phienBan, trangThai }) });
export const xoaAnhCumRap = item => request('/' + item.maCumRap + '/anh', { method: 'DELETE', ...json({ phienBan: item.phienBan }) });
export const taoPhongCumRap = (item, data) => request('/' + item.maCumRap + '/phong', { method: 'POST', ...json({ ...data, phienBan: item.phienBan }) });
export const xoaPhongCumRap = (item, room) => request('/' + item.maCumRap + '/phong/' + room.maPhong, {
  method: 'DELETE', ...json({ phienBan: item.phienBan, phienBanPhong: room.phienBan }),
});

export function taiAnhCumRap(item, file, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', '/api/tep-anh/cum-rap/' + item.maCumRap);
    xhr.timeout = 60000;
    xhr.upload.onprogress = event => { if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => {
      let data;
      try { data = JSON.parse(xhr.responseText); } catch { /* Error fallback below. */ }
      if (xhr.status === 401) window.dispatchEvent(new Event(staffSessionExpiredEvent));
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else { const error = new Error(data?.message || 'Không tải được ảnh. Hãy thử lại.'); error.status = xhr.status; reject(error); }
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('Mất kết nối khi tải ảnh. Kiểm tra ảnh hiện tại trước khi thử lại.'));
    const form = new FormData();
    form.append('file', file);
    form.append('phienBan', item.phienBan);
    xhr.send(form);
  });
}

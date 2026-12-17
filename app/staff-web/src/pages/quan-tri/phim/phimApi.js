import staffFetch, { staffSessionExpiredEvent } from '../../../api/staffFetch';

export const endpoint = '/api/quan-tri/phim';

function loiApi(status, body) {
  const error = new Error(body?.message || 'Không thể xử lý yêu cầu. Vui lòng thử lại.');
  error.status = status;
  error.body = body;
  error.fields = body?.errors ?? {};
  return error;
}

export async function goiPhim(path = '', { method, data, signal } = {}) {
  const response = await staffFetch(endpoint + path, {
    method, signal,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw loiApi(response.status, body);
  return body;
}

export function taiPoster(maPhim, phienBan, file, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', '/api/tep-anh/phim/' + maPhim + '/poster');
    request.responseType = 'json';
    request.timeout = 60000;
    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    request.onload = () => {
      if (request.status === 401) window.dispatchEvent(new Event(staffSessionExpiredEvent));
      if (request.status === 200 && request.response?.objectKey) resolve(request.response);
      else reject(loiApi(request.status, request.response));
    };
    request.onerror = request.ontimeout = () => reject(loiApi(0, null));
    const form = new FormData();
    form.append('file', file);
    form.append('phienBan', phienBan);
    request.send(form);
  });
}

export function idTrailer(value) {
  const match = value?.trim().match(/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&][^\s#]*)?$/i);
  return match?.[1];
}

export const nhanCongBo = ['Chưa công bố', 'Đã lên lịch công bố', 'Đã công bố'];
export const nhanTuoi = value => value ? 'T' + value : 'P';
export const ngayViet = value => value ? value.slice(0, 10).split('-').reverse().join('/') : '—';
export const gioViet = value => value ? ngayViet(value) + ' ' + value.slice(11, 16) : '—';

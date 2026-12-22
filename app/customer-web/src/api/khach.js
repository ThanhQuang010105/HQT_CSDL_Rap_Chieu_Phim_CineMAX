import customerFetch, { ApiError, docJsonAnToan } from './customerFetch.js';

export async function goiKhach(path, data, method = data ? 'POST' : 'GET') {
  const response = await customerFetch('/api/' + path, {
    method, cache: 'no-store',
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  if (response.status === 204) return null;
  const body = await docJsonAnToan(response);
  if (!response.ok) {
    const msg = response.status === 429 ? 'Bạn đã thử nhiều lần. Vui lòng thử lại sau.' : 'Không thể xử lý yêu cầu.';
    throw new ApiError(body?.message || msg, { status: response.status, maKetQua: body?.maKetQua });
  }
  return body;
}

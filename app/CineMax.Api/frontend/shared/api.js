// Gọi API cùng origin. Ví dụ: const r = await api.get('/api/rap/ping');
const api = {
  async request(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    if (res.status === 401) { location.href = '/index.html'; return; }
    const isJson = (res.headers.get('content-type') || '').includes('json');
    const data = isJson ? await res.json() : null;
    if (!res.ok) throw Object.assign(new Error((data && data.message) || res.statusText), { status: res.status, data });
    return data;
  },
  get:  (url)       => api.request('GET', url),
  post: (url, body) => api.request('POST', url, body),
  put:  (url, body) => api.request('PUT', url, body),
  del:  (url)       => api.request('DELETE', url),
};

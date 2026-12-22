export function assetUrl(key, baseUrl = import.meta.env.R2__PublicUrl) {
  if (!key || !baseUrl || key.split('/').some(part => part === '.' || part === '..')) return null;
  try {
    const base = baseUrl === '/media' ? new URL('/media/', location.origin)
      : new URL(baseUrl.trim().replace(/\/+$/, '') + '/');
    if (!['http:', 'https:'].includes(base.protocol)) return null;
    return new URL(key.split('/').map(encodeURIComponent).join('/'), base).href;
  } catch { return null; }
}

export function safeLink(value) {
  if (!value || value.startsWith('//') || value.includes('\\') || Array.from(value).some(char => char.charCodeAt(0) < 32)) return null;
  try {
    const url = new URL(value, location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

export async function listBanners(signal) {
  const response = await fetch('/api/banner', { cache: 'no-store', signal });
  if (!response.ok) return [];
  const rows = await response.json();
  return Array.isArray(rows) ? rows.map(row => ({ ...row, image: assetUrl(row.objectKey) })).filter(row => row.image) : [];
}

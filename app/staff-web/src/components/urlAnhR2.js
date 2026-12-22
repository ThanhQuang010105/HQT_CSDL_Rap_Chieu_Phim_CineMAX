const gocAnh = (import.meta.env.R2__PublicUrl ?? '').trim().replace(/\/+$/, '');

export default function urlAnhR2(objectKey) {
  return gocAnh && objectKey
    ? `${gocAnh}/${objectKey.split('/').map(encodeURIComponent).join('/')}`
    : null;
}

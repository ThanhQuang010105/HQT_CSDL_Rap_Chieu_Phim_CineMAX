import staffFetch from './staffFetch';

async function goiLichChieu(duongDan, { body, signal } = {}) {
  const response = await staffFetch(`/api/rap/lich-chieu${duongDan}`, {
    method: body ? 'POST' : 'GET',
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.ok) return response.json();
  const data = await response.json().catch(() => null);
  const message = response.status === 401
    ? 'Phiên đăng nhập đã hết hiệu lực.'
    : response.status === 403
      ? 'Bạn cần quyền quản lý tại cụm rạp được phân công để thao tác.'
      : data?.message ?? 'Máy chủ chưa xử lý được yêu cầu.';
  throw Object.assign(new Error(message), { status: response.status, maKetQua: data?.maKetQua });
}

export const docDuLieuLapLich = (ngay, signal) => goiLichChieu(`/du-lieu?ngay=${encodeURIComponent(ngay)}`, { signal });
export const docLichChieuNgay = (ngay, signal) => goiLichChieu(`?ngay=${encodeURIComponent(ngay)}`, { signal });
export const taoSuatChieu = body => goiLichChieu('', { body });
export const doiTrangThaiSuatNhap = (ma, moBan) => goiLichChieu(`/${ma}/trang-thai-nhap?moBan=${moBan}`, { body: {} });
export const docDuLieuSuCo = signal => goiLichChieu('/su-co', { signal });
export const huySuat = (maSuatChieu, body) => goiLichChieu(`/${maSuatChieu}/huy`, { body });
export const chuyenPhong = (maSuatChieu, body) => goiLichChieu(`/${maSuatChieu}/chuyen-phong`, { body });

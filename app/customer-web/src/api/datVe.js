import customerFetch, { ApiError, docJsonAnToan } from './customerFetch.js';

async function parseOrThrow(response, fallbackMessage) {
  const body = await docJsonAnToan(response);
  if (!response.ok) {
    throw new ApiError(body?.message || fallbackMessage, {
      status: response.status,
      maKetQua: body?.maKetQua ?? null,
      cacGheTrung: body?.cacGheTrung ?? null,
      soVeDaDatHomNay: body?.soVeDaDatHomNay ?? null,
      veToiDaMoiNgay: body?.veToiDaMoiNgay ?? null,
    });
  }
  return body;
}

export async function docDanhSachSuatMoBan(signal) {
  const response = await fetch('/api/datve/suat-chieu', {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });
  return parseOrThrow(response, 'Không thể tải danh sách suất chiếu đang mở bán.');
}

export async function docSuatVaSoDoGhe(maSuatChieu, signal) {
  const response = await fetch(`/api/datve/suat-chieu/${maSuatChieu}/so-do-ghe`, {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });
  return parseOrThrow(response, 'Không thể tải sơ đồ ghế của suất chiếu.');
}

export async function docTheUuDaiConHieuLuc(signal) {
  const response = await customerFetch('/api/datve/the-uu-dai', {
    cache: 'no-store',
    signal,
  });
  if (response.status === 401) return [];
  return parseOrThrow(response, 'Không thể tải danh sách thẻ ưu đãi.');
}

export async function taoPhieuDat(payload, signal) {
  const response = await customerFetch('/api/datve/phieu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  return parseOrThrow(response, 'Không thể lập phiếu đặt vé.');
}

export async function capNhatKhachVangLaiPhieuDat(maDatVe, payload, signal) {
  const response = await fetch(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
    signal,
  });
  return parseOrThrow(response, 'Không thể cập nhật thông tin người nhận vé.');
}

export async function capNhatGheGiu(maDatVe, maGhe, giu, yeuCauDangNhap) {
  const response = await customerFetch(`/api/datve/phieu/${maDatVe}/ghe/${maGhe}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ giu, yeuCauDangNhap }),
  });
  return parseOrThrow(response, 'Không thể thay đổi ghế đang giữ.');
}

export async function traCuuVeVangLai(id, dienThoai) {
  const response = await customerFetch(`/api/datve/phieu/${id}/tra-cuu-ve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dienThoai }),
    cache: 'no-store',
  });
  return parseOrThrow(response, 'Kiểm tra lại mã phiếu, số điện thoại và trình duyệt đã đặt vé.');
}

export async function docChiTietPhieuDat(maDatVe, signal, yeuCauDangNhap = false) {
  const response = await customerFetch(`/api/datve/phieu/${maDatVe}?yeuCauDangNhap=${yeuCauDangNhap}`, {
    cache: 'no-store',
    signal,
  });
  return parseOrThrow(response, 'Không thể đọc chi tiết phiếu đặt vé.');
}

export async function huyPhieuOnline(maDatVe, yeuCauDangNhap = false, moPhongHetHan = false) {
  const response = await customerFetch(`/api/datve/phieu/${maDatVe}/huy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ yeuCauDangNhap, moPhongHetHan }),
  });
  return parseOrThrow(response, 'Không thể hủy phiếu đặt vé.');
}

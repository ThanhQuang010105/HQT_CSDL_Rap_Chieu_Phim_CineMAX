export const dinhDangSoLuong = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function tienLuong(value) {
  return value == null ? '—' : dinhDangSoLuong.format(value) + ' đ';
}

export function gioLuong(seconds) {
  return seconds == null ? '—' : dinhDangSoLuong.format(seconds / 3600);
}

export function tongCotLuong(rows, cot) {
  let tong = null;
  for (const row of rows) {
    if (row[cot] != null) tong = (tong ?? 0) + Math.round(row[cot] * 100);
  }
  return tong == null ? null : tong / 100;
}

export function vanDeDongLuong(row, coCanhBao) {
  return [
    row.soCaChuaXacNhan > 0 && `${row.soCaChuaXacNhan} ca chưa xác nhận`,
    row.trungGioLam && 'Chấm công trùng giờ',
    row.nghiTrungCong && 'Giờ nghỉ trùng công',
    row.hoaHongChuaChot && 'Hoa hồng chưa chốt',
    !row.hinhThucLuong && 'Thiếu cấu hình lương',
    row.tongDuTinh == null && row.hinhThucLuong && !row.trungGioLam && 'Chưa tính đủ tiền lương',
    coCanhBao && 'Cần đối chiếu đơn nghỉ',
  ].filter(Boolean);
}

// Ngày đều ở dạng yyyy-MM-dd nên so sánh chuỗi là đúng thứ tự thời gian.
const VO_HAN = '9999-12-31';

export function trangThaiGia(gia, homNay) {
  if (gia.ngayKetThuc && gia.ngayKetThuc < homNay) return 'Đã kết thúc';
  return gia.ngayApDung > homNay ? 'Sắp áp dụng' : 'Hiện hành';
}

// Cùng quy tắc với rap.sp_ThemBangGia: cùng loại phòng, khung giờ, loại ngày và giao khoảng ngày.
export function timDongTrung(bangGia, moi) {
  if (!moi.ngayApDung) return undefined;
  return bangGia.find(gia => gia.loaiPhong === moi.loaiPhong
    && gia.khungGio === moi.khungGio
    && gia.loaiNgay === moi.loaiNgay
    && gia.ngayApDung <= (moi.ngayKetThuc || VO_HAN)
    && (gia.ngayKetThuc || VO_HAN) >= moi.ngayApDung);
}

export const ngayVietNam = ngay => ngay ? ngay.split('-').reverse().join('/') : '—';

export function ngayTruoc(ngay) {
  const [nam, thang, ngayTrongThang] = ngay.split('-').map(Number);
  return new Date(Date.UTC(nam, thang - 1, ngayTrongThang - 1)).toISOString().slice(0, 10);
}

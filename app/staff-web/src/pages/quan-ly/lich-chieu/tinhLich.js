// Tính trước trên màn hình để báo lỗi sớm. Stored procedure vẫn là nơi quyết định.
export const sangPhut = gio => {
  const khop = /^(\d{2}):(\d{2})/.exec(gio ?? '');
  return khop ? Number(khop[1]) * 60 + Number(khop[2]) : null;
};

export const sangGio = phut => {
  const trongNgay = ((phut % 1440) + 1440) % 1440;
  return `${String(Math.floor(trongNgay / 60)).padStart(2, '0')}:${String(trongNgay % 60).padStart(2, '0')}`;
};

// "2026-12-08T21:45:00" -> "21:45"
export const gioCua = thoiGian => thoiGian.slice(11, 16);

// Số phút tính từ 0 giờ của ngày chiếu; suất qua nửa đêm cho giá trị lớn hơn 1440.
const phutTuNgay = (thoiGian, ngay) =>
  sangPhut(gioCua(thoiGian)) + Math.round((Date.parse(thoiGian.slice(0, 10)) - Date.parse(ngay)) / 86400000) * 1440;

export function tinhKhoangSuat(gioBatDau, thoiLuong, thamSo) {
  const batDau = sangPhut(gioBatDau);
  if (batDau === null || !thoiLuong || !thamSo) return null;
  return {
    batDau,
    ketThuc: batDau + thoiLuong + thamSo.phutDonDep,
    hanDongDangKy: batDau - thamSo.phutDongBanTruocGio,
  };
}

export const timSuatTrung = (cacSuat, maPhong, khoang, ngay) => khoang && cacSuat.find(suat =>
  suat.maPhong === maPhong && suat.trangThai === 'Mở bán' &&
  phutTuNgay(suat.thoiGianBatDau, ngay) < khoang.ketThuc &&
  phutTuNgay(suat.thoiGianKetThuc, ngay) > khoang.batDau);

export const ngoaiGioMoCua = (khoang, thamSo) =>
  Boolean(khoang) && (khoang.batDau < thamSo.gioMoCua || khoang.batDau >= thamSo.gioDongCua);

// Cùng quy tắc với rap.sp_TaoSuatChieu. Giá "Lễ" xếp cuối để không bị chọn mặc định.
export function locBangGia(bangGia, loaiPhong, ngay, gioBatDau, thamSo) {
  const phut = sangPhut(gioBatDau);
  if (phut === null) return [];
  const khungGio = phut >= thamSo.gioBatDauSuatToi ? 'Suất tối' : 'Suất sớm';
  const loaiNgay = [0, 6].includes(new Date(`${ngay}T00:00:00Z`).getUTCDay()) ? 'Cuối tuần' : 'Ngày thường';
  return bangGia
    .filter(gia => gia.loaiPhong === loaiPhong && gia.khungGio === khungGio &&
      (gia.loaiNgay === loaiNgay || gia.loaiNgay === 'Lễ') &&
      gia.ngayApDung <= ngay && (!gia.ngayKetThuc || gia.ngayKetThuc >= ngay))
    .sort((a, b) => Number(a.loaiNgay === 'Lễ') - Number(b.loaiNgay === 'Lễ'));
}

// "2026-11-20T19:00:00" -> "20/11 19:00"
export const ngayGio = thoiGian => `${thoiGian.slice(8, 10)}/${thoiGian.slice(5, 7)} ${gioCua(thoiGian)}`;

// Mã hiển thị của suất: SC-ngày tháng chiếu-mã trong CSDL.
export const maSuat = (ma, thoiGianBatDau) =>
  `SC-${thoiGianBatDau.slice(8, 10)}${thoiGianBatDau.slice(5, 7)}-${String(ma).padStart(2, '0')}`;

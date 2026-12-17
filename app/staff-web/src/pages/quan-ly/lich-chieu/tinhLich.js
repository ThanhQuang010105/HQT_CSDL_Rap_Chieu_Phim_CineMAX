// Tính trước trên màn hình để báo lỗi sớm. Stored procedure vẫn là nơi quyết định.
import { boDau } from '../kho/giaoDienKho.js';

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
export const phutTuNgay = (thoiGian, ngay) =>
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
  suat.maPhong === maPhong && suat.trangThai !== 'Đã hủy' &&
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

// ---------- Tìm kiếm ----------
// Mọi từ gõ vào đều phải có trong chuỗi, không phân biệt dấu và hoa thường.
export function khopMoiTu(chuoi, tuKhoa) {
  const cacTu = boDau(tuKhoa ?? '').split(/\s+/).filter(Boolean);
  const nguon = boDau(chuoi);
  return cacTu.every(tu => nguon.includes(tu));
}

export const nhanTuoi = gioiHanTuoi => (gioiHanTuoi ? `T${gioiHanTuoi}` : 'P');

// Gợi ý phim: phim đang có suất trong ngày lên trước, rồi phim có tên bắt đầu bằng từ khóa, rồi theo tên.
export function goiYPhim(cacPhim, tuKhoa, cacSuat = []) {
  const coSuat = new Set(cacSuat.map(suat => suat.tenPhim));
  const dau = boDau((tuKhoa ?? '').trim());
  const diem = phim => (coSuat.has(phim.tenPhim) ? 0 : 2) + (dau && boDau(phim.tenPhim).startsWith(dau) ? 0 : 1);
  return cacPhim
    .filter(phim => khopMoiTu(`${phim.tenPhim} PH${phim.maPhim}`, tuKhoa))
    .sort((a, b) => diem(a) - diem(b) || a.tenPhim.localeCompare(b.tenPhim, 'vi'));
}

// Lọc suất theo phòng và từ khóa (tên phim, tên phòng hoặc mã suất SC-ddMM-xx).
export const locSuat = (cacSuat, { tuKhoa = '', maPhong = '' } = {}) => cacSuat.filter(suat =>
  (!maPhong || String(suat.maPhong) === String(maPhong)) &&
  khopMoiTu(`${suat.tenPhim} ${suat.tenPhong} ${maSuat(suat.maSuatChieu, suat.thoiGianBatDau)}`, tuKhoa));

// Sự cố: suất của phòng đang bảo trì cần xử lý trước, sau đó theo giờ chiếu.
export const sapXepSuCo = cacSuat => [...cacSuat].sort((a, b) =>
  Number(b.trangThaiPhong === 'Bảo trì') - Number(a.trangThaiPhong === 'Bảo trì') ||
  a.thoiGianBatDau.localeCompare(b.thoiGianBatDau));

// ---------- Giờ trống kế tiếp ----------
const lenNamPhut = phut => Math.ceil(phut / 5) * 5;

// Giờ bắt đầu sớm nhất (bội 5 phút) còn trống trong phòng: không trước giờ mở cửa,
// hôm nay thì phải còn thời gian bán vé (sau lúc này + số phút đóng bán trước giờ chiếu),
// và đủ chỗ cho phim (nếu đã chọn) cộng thời gian dọn.
// bayGio dạng "YYYY-MM-DDTHH:mm". Hết chỗ trước giờ đóng cửa thì trả null.
export function gioTrongKeTiep(cacSuat, maPhong, ngay, thamSo, bayGio, thoiLuong = 0) {
  if (!maPhong || !ngay || !thamSo) return null;
  let tu = thamSo.gioMoCua;
  if (ngay < bayGio.slice(0, 10)) return null;
  if (ngay === bayGio.slice(0, 10)) tu = Math.max(tu, sangPhut(bayGio.slice(11, 16)) + thamSo.phutDongBanTruocGio + 1);
  const doDai = thoiLuong ? thoiLuong + thamSo.phutDonDep : 1;
  const cacKhoang = cacSuat
    .filter(suat => suat.maPhong === maPhong && suat.trangThai !== 'Đã hủy')
    .map(suat => [phutTuNgay(suat.thoiGianBatDau, ngay), phutTuNgay(suat.thoiGianKetThuc, ngay)]);
  const ungVien = [tu, ...cacKhoang.map(([, ketThuc]) => ketThuc)]
    .map(lenNamPhut).filter(phut => phut >= tu).sort((a, b) => a - b);
  return ungVien.find(batDau => batDau < thamSo.gioDongCua &&
    cacKhoang.every(([bd, kt]) => batDau + doDai <= bd || batDau >= kt)) ?? null;
}

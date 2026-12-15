// Thông tin hiển thị và kiểm tra nhanh. Máy chủ (dv.sp_CapNhatThamSo) mới là nơi quyết định.
export const THAM_SO = {
  ThoiGianGiuGhe: { ten: 'Giữ ghế đặt online', donVi: 'phút', min: 1, max: 60 },
  PhutDongBanTruocGio: { ten: 'Đóng bán trước giờ chiếu', donVi: 'phút', min: 0, max: 120 },
  PhutDonDep: { ten: 'Dọn dẹp sau suất chiếu', donVi: 'phút', min: 0, max: 120 },
  PhutKiemTraPhong: { ten: 'Kiểm tra phòng trước giờ chiếu', donVi: 'phút', min: 0, max: 120 },
  VeToiDaMoiNgay: { ten: 'Số vé tối đa mỗi khách mỗi ngày', donVi: 'vé', min: 1, max: 20 },
  SoGioHuySom: { ten: 'Mốc phân biệt hủy sớm và hủy muộn', donVi: 'giờ', min: 0, max: 72 },
  TyLePhatHuySom: { ten: 'Tỷ lệ phạt khi hủy sớm', donVi: 'tỷ lệ', min: 0, max: 1, soLe: 4 },
  TyLePhatHuyMuon: { ten: 'Tỷ lệ phạt khi hủy muộn', donVi: 'tỷ lệ', min: 0, max: 1, soLe: 4 },
  TyLeHoaHong: { ten: 'Tỷ lệ hoa hồng dịch vụ', donVi: 'tỷ lệ', min: 0, max: 1, soLe: 4 },
  HeSoTangCa: { ten: 'Hệ số tăng ca', donVi: 'lần', min: 1, max: 5, soLe: 4 },
  GioMoCua: { ten: 'Giờ mở cửa (số phút từ 0:00)', donVi: 'phút', min: 0, max: 1439 },
  GioDongCua: { ten: 'Giờ đóng cửa (số phút từ 0:00)', donVi: 'phút', min: 1, max: 1440 },
  GioBatDauSuatToi: { ten: 'Bắt đầu suất tối (số phút từ 0:00)', donVi: 'phút', min: 0, max: 1439 },
  PhuThuGheVIP: { ten: 'Phụ thu ghế VIP', donVi: 'VNĐ', min: 0, max: 1000000 },
  HeSoGheDoi: { ten: 'Hệ số giá ghế đôi', donVi: 'lần', min: 1, max: 5, soLe: 4 },
};

export const hienGiaTri = so => String(so).replace('.', ',');

// Nhận số kiểu Việt Nam (0,2). Trả { so } khi hợp lệ, { loi } khi không.
export function docGiaTri(tenThamSo, chuoi) {
  const gon = String(chuoi).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(gon)) return { loi: 'Nhập một số không âm.' };

  const quyTac = THAM_SO[tenThamSo];
  const so = Number(gon);
  if (!quyTac) return { so };

  const soChuSoLe = gon.split('.')[1]?.replace(/0+$/, '').length ?? 0;
  if (soChuSoLe > (quyTac.soLe ?? 0)) {
    return { loi: quyTac.soLe ? `Tối đa ${quyTac.soLe} chữ số lẻ.` : 'Giá trị phải là số nguyên.' };
  }
  if (so < quyTac.min || so > quyTac.max) {
    return { loi: `Giá trị phải từ ${hienGiaTri(quyTac.min)} đến ${hienGiaTri(quyTac.max)}.` };
  }
  return { so };
}

// Hàm thuần cho các màn hình quầy bán vé (kiểm thử bằng node --test, không phụ thuộc React).

export const SO_GHE_TOI_DA = 10;
export const TY_LE_GIAM_TOI_THIEU = 0.05;
export const TY_LE_GIAM_TOI_DA = 0.2;
export const TIEN_MAT = 'Tiền mặt';
export const QR = 'QR';

// Ghế chuyển phiếu từ màn Bán vé sang màn Thanh toán (route hash không mang tham số).
export const KHOA_PHIEU_CHUYEN_THANH_TOAN = 'cinemax:quay:phieu-cho-thu';
export const KHOA_PHIEU_CHUYEN_HUY_VE = 'cinemax:quay:phieu-huy-ve';

const soTien = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const KHOANG_TRANG_LIEN = String.fromCharCode(160); // "93.500 đ" không bị xuống dòng giữa số và đơn vị
export const dinhDangTien = giaTri => `${soTien.format(Number(giaTri) || 0)}${KHOANG_TRANG_LIEN}đ`;

// Ô nhập tiền: chỉ giữ chữ số (tối đa 13) và hiển thị có dấu chấm ngăn cách hàng nghìn.
export const locSoTien = chuoi => String(chuoi ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13);
export const themDauNghin = chuoi => (chuoi ? soTien.format(Number(chuoi)) : '');

const hai = n => String(n).padStart(2, '0');

// API trả thời gian giờ Việt Nam dạng "2026-12-07T19:36:44" (không kèm múi giờ) -> đọc như giờ máy quầy.
export function docThoiGian(chuoi) {
  if (!chuoi) return null;
  const [ngay, gio = '00:00:00'] = String(chuoi).split('T');
  const [nam, thang, ngayTrongThang] = ngay.split('-').map(Number);
  const [h, m, s] = gio.split(':').map(phan => Number.parseFloat(phan) || 0);
  return new Date(nam, thang - 1, ngayTrongThang, h, m, Math.floor(s));
}

export const ngayISO = (d = new Date()) => `${d.getFullYear()}-${hai(d.getMonth() + 1)}-${hai(d.getDate())}`;
export const gioPhut = chuoi => { const d = docThoiGian(chuoi); return d ? `${hai(d.getHours())}:${hai(d.getMinutes())}` : ''; };
export const ngayThang = chuoi => { const d = docThoiGian(chuoi); return d ? `${hai(d.getDate())}/${hai(d.getMonth() + 1)}/${d.getFullYear()}` : ''; };
export const ngayGio = chuoi => (chuoi ? `${gioPhut(chuoi)} ${ngayThang(chuoi)}` : '');

export function cacNgayBan(homNay = new Date(), soNgay = 3) {
  return Array.from({ length: soNgay }, (_, i) => {
    const d = new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate() + i);
    return { giaTri: ngayISO(d), nhan: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : `${hai(d.getDate())}/${hai(d.getMonth() + 1)}` };
  });
}

// Gom suất chiếu theo phim, giữ thứ tự giờ chiếu.
export function nhomSuatTheoPhim(dsSuat) {
  const theoPhim = new Map();
  for (const suat of [...dsSuat].sort((a, b) => String(a.thoiGianBatDau).localeCompare(String(b.thoiGianBatDau)))) {
    if (!theoPhim.has(suat.maPhim)) {
      theoPhim.set(suat.maPhim, {
        maPhim: suat.maPhim, tenPhim: suat.tenPhim, thoiLuong: suat.thoiLuong, theLoai: suat.theLoai,
        gioiHanTuoi: suat.gioiHanTuoi, posterObjectKey: suat.posterObjectKey, suat: [],
      });
    }
    theoPhim.get(suat.maPhim).suat.push(suat);
  }
  return [...theoPhim.values()].sort((a, b) => a.tenPhim.localeCompare(b.tenPhim, 'vi'));
}

// Sơ đồ ghế: nhóm theo hàng (A, B, ...), mỗi hàng sắp theo cột.
export function nhomGheTheoHang(dsGhe) {
  const theoHang = new Map();
  for (const ghe of dsGhe) {
    if (!theoHang.has(ghe.hang)) theoHang.set(ghe.hang, []);
    theoHang.get(ghe.hang).push(ghe);
  }
  return [...theoHang.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([hang, ghe]) => ({ hang, ghe: ghe.sort((a, b) => a.cot - b.cot) }));
}

// Giống thủ tục quay.sp_LapPhieuTaiQuay: TienGiam = ROUND(Gia × TyLe, 0), TienThucTra = Gia − TienGiam.
export function tinhTienVe(giaGhe, tyLeGiam = 0) {
  const gia = Number(giaGhe) || 0;
  const giam = Math.round(gia * (Number(tyLeGiam) || 0));
  return { gia, giam, thucTra: gia - giam };
}

export function tongTienVe(dsGhe, tyLeGiam = 0) {
  return dsGhe.reduce((tong, ghe) => {
    const { gia, giam, thucTra } = tinhTienVe(ghe.giaGhe, tyLeGiam);
    return { goc: tong.goc + gia, giam: tong.giam + giam, thucTra: tong.thucTra + thucTra };
  }, { goc: 0, giam: 0, thucTra: 0 });
}

export function demLoaiGhe(dsGhe) {
  const dem = {};
  for (const ghe of dsGhe) dem[ghe.loaiGhe] = (dem[ghe.loaiGhe] ?? 0) + 1;
  return dem;
}

// Mã tra cứu tại quầy: HD-12 (hóa đơn), PD-12 (phiếu đặt vé) hoặc số hóa đơn.
export function chuanHoaMaTraCuu(giaTri) {
  const chuoi = String(giaTri ?? '').trim().toUpperCase().replace(/\s+/g, '');
  const khop = /^(?:(HD|PD)-?)?(\d{1,9})$/.exec(chuoi);
  if (!khop || Number(khop[2]) < 1) return null;
  return khop[1] ? `${khop[1]}-${Number(khop[2])}` : String(Number(khop[2]));
}

export const maHoaDon = ma => `HD-${ma}`;
export const maPhieuDat = ma => `PD-${ma}`;

export const laSoDienThoai = giaTri => /^0\d{9}$/.test(String(giaTri ?? '').trim());

export function conLaiGiay(hetHan, bayGio = new Date()) {
  const han = hetHan instanceof Date ? hetHan : docThoiGian(hetHan);
  if (!han) return 0;
  return Math.max(0, Math.floor((han.getTime() - bayGio.getTime()) / 1000));
}

// Độ lệch (ms) giữa giờ máy chủ và đồng hồ máy quầy. Cộng vào giờ máy quầy trước khi xét hạn,
// để máy chạy nhanh không báo "hết hạn" khi máy chủ còn cho thu tiền.
export function lechDongHo(gioMayChu, bayGioMay = Date.now()) {
  const gio = docThoiGian(gioMayChu);
  return gio ? gio.getTime() - bayGioMay : 0;
}

export function dinhDangDemNguoc(giay) {
  const s = Math.max(0, Math.floor(giay));
  return `${hai(Math.floor(s / 60))}:${hai(s % 60)}`;
}

// Gợi ý tiền khách đưa: đúng số tiền, rồi làm tròn lên theo mệnh giá thường gặp.
export function goiYTienMat(tong) {
  const can = Math.ceil(Number(tong) || 0);
  if (can <= 0) return [];
  const goiY = new Set([can]);
  for (const buoc of [10_000, 50_000, 100_000, 200_000, 500_000]) {
    goiY.add(Math.ceil(can / buoc) * buoc);
  }
  return [...goiY].sort((a, b) => a - b).slice(0, 5);
}

export function kiemTraTienKhachDua(chuoi, tong) {
  const giaTri = String(chuoi ?? '').replace(/[.\s,đ]/g, '');
  if (!giaTri) return { hopLe: false, loi: null, soTien: null, tienThoi: 0 };
  if (!/^\d{1,13}$/.test(giaTri)) return { hopLe: false, loi: 'Chỉ nhập chữ số.', soTien: null, tienThoi: 0 };
  const soTienDua = Number(giaTri);
  if (soTienDua < tong) return { hopLe: false, loi: `Còn thiếu ${dinhDangTien(tong - soTienDua)}.`, soTien: soTienDua, tienThoi: 0 };
  return { hopLe: true, loi: null, soTien: soTienDua, tienThoi: soTienDua - tong };
}

// BV5: dữ liệu gửi khi bấm "Xác nhận thanh toán". QR chỉ gửi phương thức: số tiền, mã giao dịch và
// trạng thái đã thu do backend lấy từ SQL Server + cổng thanh toán giả lập, không lấy từ màn hình.
export function yeuCauThanhToan(phuongThuc, kiemTraTienMat) {
  if (phuongThuc === QR) return { phuongThuc: QR };
  return { phuongThuc: TIEN_MAT, soTienKhachDua: kiemTraTienMat?.hopLe ? kiemTraTienMat.soTien : null };
}

// Phiên yêu cầu đọc phiếu: mỗi lần mở phiếu mới hủy (abort) yêu cầu trước và chỉ phiên mới nhất
// được cập nhật màn hình, nên phản hồi trễ của phiếu A không ghi đè phiếu B đang mở.
export function taoPhienYeuCau() {
  let soHieu = 0;
  let dieuKhien = null;
  return {
    batDau() {
      dieuKhien?.abort();
      const ctrl = new AbortController();
      dieuKhien = ctrl;
      const cuaToi = ++soHieu;
      return { signal: ctrl.signal, conHieuLuc: () => cuaToi === soHieu && !ctrl.signal.aborted };
    },
    huy() {
      soHieu++;
      dieuKhien?.abort();
      dieuKhien = null;
    },
  };
}

// Chặn gửi trùng (bấm liên tiếp trước khi React kịp khóa nút): chỉ lần giữ chốt đầu tiên được gửi.
export function taoChotGui() {
  let dangGiu = false;
  return {
    giu() {
      if (dangGiu) return false;
      dangGiu = true;
      return true;
    },
    nha() { dangGiu = false; },
    get dangGiu() { return dangGiu; },
  };
}

// Lỗi thanh toán QR có khoản cổng đã thu đang được giữ để xử lý lại (backend gắn giaoDichChoXuLy).
export const coGiaoDichChoXuLy = error => Boolean(error?.duLieu?.giaoDichChoXuLy)
  || ['GIAO_DICH_CHO_XU_LY', 'CO_GIAO_DICH_QR_CHO_XU_LY'].includes(error?.maKetQua);

// BV5: phiếu Online của khách vãng lai chưa gắn khách thì thủ tục từ chối (PHIEU_ONLINE_CHUA_CO_KHACH),
// nên màn hình không mở khung thu tiền. Phiếu Online chỉ thu tại quầy, không hủy tại quầy (BV6 chỉ cho phiếu Quầy).
export const laPhieuOnline = phieu => phieu?.kenhDat === 'Online';
export const phieuOnlineChuaCoKhach = phieu => laPhieuOnline(phieu) && phieu.maKhachHang == null;
export const tenKenhDat = phieu => (laPhieuOnline(phieu) ? 'Đặt Online' : 'Lập tại quầy');

// QL10: quản lý nhập theo %, nguyên từ 5 đến 20 (tỷ lệ tối đa 2 chữ số thập phân).
export function kiemTraPhanTram(chuoi) {
  const giaTri = String(chuoi ?? '').trim().replace(',', '.');
  if (!giaTri) return { hopLe: false, loi: 'Nhập tỷ lệ giảm.', tyLe: null };
  if (!/^\d{1,3}$/.test(giaTri)) return { hopLe: false, loi: 'Nhập số nguyên phần trăm, ví dụ 12.', tyLe: null };
  const phanTram = Number(giaTri);
  if (phanTram < TY_LE_GIAM_TOI_THIEU * 100 || phanTram > TY_LE_GIAM_TOI_DA * 100) {
    return { hopLe: false, loi: 'Tỷ lệ giảm phải từ 5% đến 20%.', tyLe: null };
  }
  return { hopLe: true, loi: null, tyLe: phanTram / 100 };
}

export const dinhDangPhanTram = tyLe => `${Math.round((Number(tyLe) || 0) * 10_000) / 100}%`;

export function soSanhTyLe(cu, moi) {
  const chenh = Math.round(((Number(moi) || 0) - (Number(cu) || 0)) * 10_000) / 100;
  return { chenh, huong: chenh > 0 ? 'tang' : chenh < 0 ? 'giam' : 'bang' };
}

// BV8: tổng phạt/hoàn dự kiến của các vé được chọn (số liệu do thủ tục tính sẵn trên từng vé).
export function tomTatHuyVe(dsVe, cacMaChon) {
  const chon = new Set(cacMaChon);
  return dsVe.filter(ve => chon.has(ve.maVe)).reduce((tong, ve) => ({
    soVe: tong.soVe + 1,
    thucTra: tong.thucTra + (Number(ve.tienThucTra) || 0),
    phat: tong.phat + (Number(ve.tienPhatDuKien) || 0),
    hoan: tong.hoan + (Number(ve.tienHoanDuKien) || 0),
  }), { soVe: 0, thucTra: 0, phat: 0, hoan: 0 });
}

// Hàng đợi chờ thanh toán: sắp phiếu sắp hết hạn lên trước.
export function sapXepPhieuCho(dsPhieu) {
  return [...dsPhieu].sort((a, b) => String(a.thoiGianHetHan).localeCompare(String(b.thoiGianHetHan)));
}

// Món kèm (GT2): danh sách gửi API từ giỏ { ma: { muc, soLuong } }.
export function danhSachMonGui(gio) {
  return Object.values(gio)
    .filter(({ soLuong }) => soLuong > 0)
    .map(({ muc, soLuong }) => (muc.maCombo
      ? { maSanPham: null, maCombo: muc.maCombo, soLuong }
      : { maSanPham: muc.maSanPham, maCombo: null, soLuong }));
}

export const tongTienMon = gio => Object.values(gio).reduce((tong, { muc, soLuong }) => tong + muc.gia * soLuong, 0);

export const laThanhVienHoatDong = khach => Boolean(khach && khach.khachHang.trangThaiTaiKhoan === 'Hoạt động');

// Thẻ trong hồ sơ dùng được hôm nay (tài khoản bị khóa thì không thẻ nào dùng được).
export const theDungDuoc = khach => (laThanhVienHoatDong(khach) ? khach.the.filter(t => t.conHieuLuc) : []);

// Tỷ lệ giảm hiện hành theo tên loại thẻ, ưu tiên danh sách loại thẻ vừa tải.
export function tyLeTheoLoai(dsLoaiThe = [], khach = null) {
  const bang = {};
  for (const t of khach?.the ?? []) bang[t.tenLoaiThe] = Number(t.tyLeGiam);
  for (const l of dsLoaiThe) bang[l.tenLoaiThe] = Number(l.tyLeGiam);
  return bang;
}

export function theCoLoiNhat(khach, tyLe = {}) {
  let tot = null;
  for (const t of theDungDuoc(khach)) {
    const muc = tyLe[t.tenLoaiThe] ?? Number(t.tyLeGiam);
    if (!tot || muc > tot.muc) tot = { the: t, muc };
  }
  return tot?.the ?? null;
}

// Báo giá từng vé + tổng (ưu đãi chỉ tính trên tiền vé).
export function baoGiaVe(dsGhe, uuDai = null) {
  const dong = dsGhe.map(ghe => {
    return { ghe, uuDai, ...tinhTienVe(ghe.giaGhe, uuDai?.tyLe ?? 0) };
  });
  const tong = dong.reduce((t, d) => ({ goc: t.goc + d.gia, giam: t.giam + d.giam, thucTra: t.thucTra + d.thucTra }),
    { goc: 0, giam: 0, thucTra: 0 });
  return { dong, tong };
}

// Form đăng ký thành viên tại quầy: { hopLe, loi: { truong: thông báo } }.
export function kiemTraDangKy({ hoTen = '', dienThoai = '', email = '', ngaySinh = '' } = {}, homNay = new Date()) {
  const loi = {};
  const ten = hoTen.trim();
  if (ten.length < 2) loi.hoTen = 'Nhập họ tên (ít nhất 2 ký tự).';
  else if (ten.length > 100) loi.hoTen = 'Họ tên tối đa 100 ký tự.';
  if (!laSoDienThoai(dienThoai)) loi.dienThoai = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.';
  const mail = email.trim();
  if (mail && (mail.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))) loi.email = 'Email không hợp lệ.';
  if (ngaySinh) {
    const d = docThoiGian(ngaySinh);
    if (!d || Number.isNaN(d.getTime()) || d > homNay || d.getFullYear() < 1900) loi.ngaySinh = 'Ngày sinh không hợp lệ.';
  }
  return { hopLe: Object.keys(loi).length === 0, loi };
}

// Các khoản đang chờ hoàn trên phiếu: mã khoản và tổng tiền nhân viên đối chiếu rồi gửi lên khi xác nhận.
export function khoanChoHoan(ve) {
  const cho = ve.filter(v => v.trangThaiHoan === 'Chờ hoàn tiền');
  return {
    danhSachHoanTien: cho.map(v => v.maHoanTien),
    tongTien: Math.round(cho.reduce((tong, v) => tong + Number(v.tienHoan), 0) * 100) / 100,
  };
}

// Món đã thu tiền nhưng chưa giao: vé bị hủy thì khách vẫn nhận món bằng mã hóa đơn.
export const monChoGiao = mon => mon.filter(m => m.trangThaiDon === 'Đã thanh toán');

// Dòng ghi cạnh vé mất hiệu lực do sự cố. Chuyển phòng cũng đặt trạng thái này nhưng suất vẫn "Mở bán".
export const ghiChuVeSuCo = (ve, phieu) => (ve.trangThai === 'Chờ hoàn tiền/Đổi suất'
  ? `${phieu.trangThaiSuat === 'Mở bán' ? 'Suất đã đổi phòng' : 'Suất đã hủy'} · Vé không còn hiệu lực`
  : null);

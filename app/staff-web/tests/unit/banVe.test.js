import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cacNgayBan, chuanHoaMaTraCuu, conLaiGiay, danhSachMonGui, dinhDangDemNguoc, dinhDangPhanTram, docThoiGian, goiYTienMat,
  kiemTraPhanTram, kiemTraTienKhachDua, laPhieuOnline, laSoDienThoai, phieuOnlineChuaCoKhach, tenKenhDat, locSoTien, themDauNghin, nhomGheTheoHang, nhomSuatTheoPhim, sapXepPhieuCho,
  soSanhTyLe, tinhTienVe, tomTatHuyVe, tongTienMon, tongTienVe, lechDongHo, khoanChoHoan, monChoGiao, ghiChuVeSuCo,
  yeuCauThanhToan, taoPhienYeuCau, taoChotGui, coGiaoDichChoXuLy, QR, TIEN_MAT,
} from '../../src/pages/quay/banVe.js';

test('giá vé sau giảm làm tròn giống ROUND(Gia × TyLe, 0) của thủ tục lập phiếu', () => {
  assert.deepEqual(tinhTienVe(110_000, 0.15), { gia: 110_000, giam: 16_500, thucTra: 93_500 });
  assert.deepEqual(tinhTienVe(180_000, 0.15), { gia: 180_000, giam: 27_000, thucTra: 153_000 });
  assert.deepEqual(tinhTienVe(85_000, 0.05), { gia: 85_000, giam: 4250, thucTra: 80_750 });
  assert.deepEqual(tinhTienVe(90_000), { gia: 90_000, giam: 0, thucTra: 90_000 });
  assert.deepEqual(tongTienVe([{ giaGhe: 110_000 }, { giaGhe: 110_000 }], 0.05), { goc: 220_000, giam: 11_000, thucTra: 209_000 });
});

test('ô nhập tiền hiện dấu chấm hàng nghìn nhưng giữ giá trị là chữ số', () => {
  assert.equal(themDauNghin('150250'), '150.250');
  assert.equal(themDauNghin(''), '');
  assert.equal(locSoTien('1.502.500'), '1502500');
  assert.equal(locSoTien('007a'), '7');
  assert.equal(locSoTien('0'), '0');
});

test('sơ đồ ghế gom theo hàng, sắp theo cột', () => {
  const hang = nhomGheTheoHang([
    { maGhe: 3, hang: 'B', cot: 2 }, { maGhe: 1, hang: 'A', cot: 2 }, { maGhe: 2, hang: 'A', cot: 1 },
  ]);
  assert.deepEqual(hang.map(h => [h.hang, h.ghe.map(g => g.maGhe)]), [['A', [2, 1]], ['B', [3]]]);
});

test('suất chiếu gom theo phim, mỗi phim theo giờ chiếu', () => {
  const phim = nhomSuatTheoPhim([
    { maSuatChieu: 2, maPhim: 1, tenPhim: 'Phim B', thoiGianBatDau: '2026-12-07T20:00:00' },
    { maSuatChieu: 1, maPhim: 1, tenPhim: 'Phim B', thoiGianBatDau: '2026-12-07T09:00:00' },
    { maSuatChieu: 3, maPhim: 2, tenPhim: 'Phim A', thoiGianBatDau: '2026-12-07T10:00:00' },
  ]);
  assert.deepEqual(phim.map(p => [p.tenPhim, p.suat.map(s => s.maSuatChieu)]), [['Phim A', [3]], ['Phim B', [1, 2]]]);
});

test('mã tra cứu nhận HD-/PD-/số, bỏ khoảng trắng, từ chối mã sai', () => {
  assert.equal(chuanHoaMaTraCuu(' hd-012 '), 'HD-12');
  assert.equal(chuanHoaMaTraCuu('PD 7'), 'PD-7');
  assert.equal(chuanHoaMaTraCuu('HD15'), 'HD-15');
  assert.equal(chuanHoaMaTraCuu('42'), '42');
  for (const sai of ['', 'HD-', 'XX-1', 'HD-0', '0', 'HD-1a', '1234567890']) assert.equal(chuanHoaMaTraCuu(sai), null, sai);
});

test('thời gian API (giờ Việt Nam, không múi giờ) được đọc như giờ máy quầy và đếm ngược không âm', () => {
  const han = docThoiGian('2026-12-07T19:36:44');
  assert.equal(han.getHours(), 19);
  assert.equal(han.getMinutes(), 36);
  assert.equal(conLaiGiay('2026-12-07T19:36:44', new Date(2026, 11, 7, 19, 30, 0)), 404);
  assert.equal(conLaiGiay('2026-12-07T19:36:44', new Date(2026, 11, 7, 20, 0, 0)), 0);
  assert.equal(conLaiGiay(null), 0);
  assert.equal(dinhDangDemNguoc(404), '06:44');
  assert.equal(dinhDangDemNguoc(-5), '00:00');
});

test('ngày bán: hôm nay, ngày mai, rồi dd/mm', () => {
  const ngay = cacNgayBan(new Date(2026, 11, 31), 3);
  assert.deepEqual(ngay.map(n => n.giaTri), ['2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(ngay.map(n => n.nhan), ['Hôm nay', 'Ngày mai', '02/01']);
});

test('gợi ý tiền mặt bắt đầu bằng đúng số tiền, không trùng, tối đa 5', () => {
  assert.deepEqual(goiYTienMat(427_000), [427_000, 430_000, 450_000, 500_000, 600_000]);
  assert.deepEqual(goiYTienMat(500_000), [500_000, 600_000]);
  assert.deepEqual(goiYTienMat(0), []);
  assert.ok(goiYTienMat(93_500).length <= 5);
});

test('kiểm tra tiền khách đưa và tiền thối', () => {
  assert.deepEqual(kiemTraTienKhachDua('500000', 427_000), { hopLe: true, loi: null, soTien: 500_000, tienThoi: 73_000 });
  assert.equal(kiemTraTienKhachDua('427.000', 427_000).hopLe, true);
  assert.equal(kiemTraTienKhachDua('400000', 427_000).hopLe, false);
  assert.match(kiemTraTienKhachDua('400000', 427_000).loi, /thiếu/);
  assert.equal(kiemTraTienKhachDua('', 1).loi, null);
  assert.equal(kiemTraTienKhachDua('12a', 1).hopLe, false);
});

test('số điện thoại', () => {
  assert.ok(laSoDienThoai('0911000002'));
  assert.ok(!laSoDienThoai('911000002'));
  assert.ok(!laSoDienThoai('09110000021'));
});

test('BV5: kênh đặt vé và chặn thu phiếu Online chưa gắn khách', () => {
  assert.ok(phieuOnlineChuaCoKhach({ kenhDat: 'Online', maKhachHang: null }));
  assert.ok(phieuOnlineChuaCoKhach({ kenhDat: 'Online' }));
  assert.ok(!phieuOnlineChuaCoKhach({ kenhDat: 'Online', maKhachHang: 7 }));
  assert.ok(!phieuOnlineChuaCoKhach({ kenhDat: 'Quầy', maKhachHang: null }));
  assert.ok(!phieuOnlineChuaCoKhach(null));
  assert.ok(laPhieuOnline({ kenhDat: 'Online' }));
  assert.ok(!laPhieuOnline({ kenhDat: 'Quầy' }));
  assert.equal(tenKenhDat({ kenhDat: 'Online' }), 'Đặt Online');
  assert.equal(tenKenhDat({ kenhDat: 'Quầy' }), 'Lập tại quầy');
});

test('QL10: tỷ lệ nhập theo % nguyên từ 5 đến 20', () => {
  assert.deepEqual(kiemTraPhanTram('12'), { hopLe: true, loi: null, tyLe: 0.12 });
  assert.equal(kiemTraPhanTram('5').tyLe, 0.05);
  assert.equal(kiemTraPhanTram('20').tyLe, 0.2);
  for (const sai of ['', '4', '21', '12.5', 'abc', '-5']) assert.equal(kiemTraPhanTram(sai).hopLe, false, sai);
  assert.equal(dinhDangPhanTram(0.15), '15%');
  assert.equal(dinhDangPhanTram(0.05), '5%');
  assert.deepEqual(soSanhTyLe(0.15, 0.18), { chenh: 3, huong: 'tang' });
  assert.deepEqual(soSanhTyLe(0.2, 0.15), { chenh: -5, huong: 'giam' });
});

test('BV8: tổng phạt/hoàn của các vé được chọn', () => {
  const ve = [
    { maVe: 1, tienThucTra: 104_500, tienPhatDuKien: 20_900, tienHoanDuKien: 83_600 },
    { maVe: 2, tienThucTra: 104_500, tienPhatDuKien: 104_500, tienHoanDuKien: 0 },
    { maVe: 3, tienThucTra: 90_000, tienPhatDuKien: 18_000, tienHoanDuKien: 72_000 },
  ];
  assert.deepEqual(tomTatHuyVe(ve, [1, 2]), { soVe: 2, thucTra: 209_000, phat: 125_400, hoan: 83_600 });
  assert.deepEqual(tomTatHuyVe(ve, []), { soVe: 0, thucTra: 0, phat: 0, hoan: 0 });
});

test('món kèm gửi API: combo gửi maCombo, món lẻ gửi maSanPham; bỏ dòng số lượng 0', () => {
  const gio = {
    SP001: { muc: { maSanPham: 1, maCombo: null, gia: 69_000 }, soLuong: 2 },
    CB002: { muc: { maSanPham: null, maCombo: 2, gia: 149_000 }, soLuong: 1 },
    SP004: { muc: { maSanPham: 4, maCombo: null, gia: 20_000 }, soLuong: 0 },
  };
  assert.deepEqual(danhSachMonGui(gio), [
    { maSanPham: 1, maCombo: null, soLuong: 2 },
    { maSanPham: null, maCombo: 2, soLuong: 1 },
  ]);
  assert.equal(tongTienMon(gio), 287_000);
});

test('hàng chờ thanh toán: phiếu sắp hết hạn lên trước', () => {
  const ds = sapXepPhieuCho([{ maHoaDon: 1, thoiGianHetHan: '2026-12-07T19:40:00' }, { maHoaDon: 2, thoiGianHetHan: '2026-12-07T19:35:00' }]);
  assert.deepEqual(ds.map(p => p.maHoaDon), [2, 1]);
});

// ---------- Thành viên & ưu đãi từng vé ----------
import {
  baoGiaVe, kiemTraDangKy, theCoLoiNhat, tyLeTheoLoai,
} from '../../src/pages/quay/banVe.js';

const loaiThe = [
  { tenLoaiThe: 'Học sinh', tyLeGiam: 0.1 }, { tenLoaiThe: 'Sinh viên', tyLeGiam: 0.15 }, { tenLoaiThe: 'Thành viên', tyLeGiam: 0.05 },
];
// Bạn An: sinh viên đã là thành viên (thẻ SV + thẻ Thành viên còn hiệu lực, thẻ HS đã hết hạn).
const an = {
  khachHang: { maKhachHang: 1, hoTen: 'An', trangThaiTaiKhoan: 'Hoạt động' },
  the: [
    { maThe: 1, tenLoaiThe: 'Sinh viên', tyLeGiam: 0.15, conHieuLuc: true },
    { maThe: 7, tenLoaiThe: 'Thành viên', tyLeGiam: 0.05, conHieuLuc: true },
    { maThe: 3, tenLoaiThe: 'Học sinh', tyLeGiam: 0.1, conHieuLuc: false },
  ],
};
const ghe = [{ maGhe: 11, tenGhe: 'A1', giaGhe: 75_000 }, { maGhe: 12, tenGhe: 'A2', giaGhe: 75_000 }];

test('vé của thành viên mặc định thẻ có lợi hơn (SV 15% thay vì Thành viên 5%); tài khoản khóa không dùng thẻ', () => {
  assert.equal(theCoLoiNhat(an, tyLeTheoLoai(loaiThe, an)).maThe, 1);
  assert.equal(theCoLoiNhat({ ...an, khachHang: { ...an.khachHang, trangThaiTaiKhoan: 'Khóa' } }), null);
  assert.equal(theCoLoiNhat(null), null);
});

test('một thẻ giảm giá tất cả vé trên phiếu', () => {
  assert.deepEqual(baoGiaVe(ghe, { loai: 'Sinh viên', tyLe: 0.15 }).tong,
    { goc: 150_000, giam: 22_500, thucTra: 127_500 });
  assert.equal(baoGiaVe(ghe).tong.giam, 0);
});

test('tỷ lệ mới nhất của loại thẻ (quản lý vừa đổi) được ưu tiên hơn tỷ lệ trong hồ sơ đã tải', () => {
  const tyLe = tyLeTheoLoai([{ tenLoaiThe: 'Sinh viên', tyLeGiam: 0.2 }], an);
  assert.equal(tyLe['Sinh viên'], 0.2);
  assert.equal(tyLe['Thành viên'], 0.05);
});

test('form đăng ký thành viên tại quầy', () => {
  const homNay = new Date(2026, 11, 7);
  assert.deepEqual(kiemTraDangKy({ hoTen: 'Ngô Văn A', dienThoai: '0912345678' }, homNay), { hopLe: true, loi: {} });
  const sai = kiemTraDangKy({ hoTen: ' A ', dienThoai: '912345678', email: 'a@b', ngaySinh: '2027-01-01' }, homNay);
  assert.equal(sai.hopLe, false);
  assert.deepEqual(Object.keys(sai.loi).sort(), ['dienThoai', 'email', 'hoTen', 'ngaySinh']);
});

test('đếm ngược theo giờ máy chủ khi đồng hồ máy quầy chạy nhanh', () => {
  const mayQuay = docThoiGian('2026-12-07T19:45:00'); // nhanh 5 phút
  const lech = lechDongHo('2026-12-07T19:40:00', mayQuay.getTime());
  assert.equal(lech, -5 * 60_000);
  assert.equal(conLaiGiay('2026-12-07T19:42:00', mayQuay), 0);
  assert.equal(conLaiGiay('2026-12-07T19:42:00', new Date(mayQuay.getTime() + lech)), 120);
  assert.equal(lechDongHo(undefined), 0);
});

test('chỉ gửi xác nhận các khoản đang chờ hoàn, kèm đúng tổng tiền', () => {
  const ve = [
    { maHoanTien: 7, tienHoan: 80000, trangThaiHoan: 'Chờ hoàn tiền' },
    { maHoanTien: 8, tienHoan: 50000, trangThaiHoan: 'Đã hoàn tiền' },
    { maHoanTien: null, tienHoan: null, trangThaiHoan: null },
    { maHoanTien: 9, tienHoan: 0.2, trangThaiHoan: 'Chờ hoàn tiền' },
  ];
  assert.deepEqual(khoanChoHoan(ve), { danhSachHoanTien: [7, 9], tongTien: 80000.2 });
});

test('chỉ nhắc khách nhận món đã thu tiền nhưng chưa giao', () => {
  const mon = [{ maChiTiet: 1, trangThaiDon: 'Đã thanh toán' }, { maChiTiet: 2, trangThaiDon: 'Đã giao' }, { maChiTiet: 3, trangThaiDon: 'Đã hủy' }];
  assert.deepEqual(monChoGiao(mon), [mon[0]]);
});

test('hóa đơn ghi đúng lý do vé mất hiệu lực: suất hủy khác chuyển phòng', () => {
  const ve = { trangThai: 'Chờ hoàn tiền/Đổi suất' };
  assert.equal(ghiChuVeSuCo(ve, { trangThaiSuat: 'Đã hủy' }), 'Suất đã hủy · Vé không còn hiệu lực');
  assert.equal(ghiChuVeSuCo(ve, { trangThaiSuat: 'Mở bán' }), 'Suất đã đổi phòng · Vé không còn hiệu lực');
  assert.equal(ghiChuVeSuCo({ trangThai: 'Đã xuất' }, { trangThaiSuat: 'Mở bán' }), null);
});

test('BV5 QR: chỉ gửi phương thức, không gửi số tiền hay mã giao dịch', () => {
  const tienMat = kiemTraTienKhachDua('500000', 427_000);
  assert.deepEqual(yeuCauThanhToan(QR, tienMat), { phuongThuc: QR });
  assert.deepEqual(Object.keys(yeuCauThanhToan(QR)), ['phuongThuc']);
  assert.deepEqual(yeuCauThanhToan(TIEN_MAT, tienMat), { phuongThuc: TIEN_MAT, soTienKhachDua: 500_000 });
  assert.equal(yeuCauThanhToan(TIEN_MAT, kiemTraTienKhachDua('400000', 427_000)).soTienKhachDua, null);
});

test('BV5: phản hồi của phiếu cũ không được ghi đè phiếu mới đang mở', () => {
  const phien = taoPhienYeuCau();
  const phieuA = phien.batDau();
  const phieuB = phien.batDau();       // chuyển sang phiếu B khi A chưa trả lời
  assert.equal(phieuA.signal.aborted, true);
  assert.equal(phieuA.conHieuLuc(), false);
  assert.equal(phieuB.conHieuLuc(), true);
  phien.huy();                          // đóng phiếu
  assert.equal(phieuB.conHieuLuc(), false);
  assert.equal(phieuB.signal.aborted, true);
});

test('BV5: bấm xác nhận liên tục chỉ gửi một lần cho tới khi xong', () => {
  const chot = taoChotGui();
  assert.equal(chot.giu(), true);
  assert.equal(chot.giu(), false);
  assert.equal(chot.dangGiu, true);
  chot.nha();
  assert.equal(chot.giu(), true);
});

test('BV5: nhận biết khoản QR cổng đã thu đang chờ xử lý lại', () => {
  assert.ok(coGiaoDichChoXuLy({ maKetQua: 'TRA_GHE_THAT_BAI', duLieu: { giaoDichChoXuLy: true } }));
  assert.ok(coGiaoDichChoXuLy({ maKetQua: 'GIAO_DICH_CHO_XU_LY' }));
  assert.ok(coGiaoDichChoXuLy({ maKetQua: 'CO_GIAO_DICH_QR_CHO_XU_LY' }));
  assert.ok(!coGiaoDichChoXuLy({ maKetQua: 'PHIEU_HET_HAN', duLieu: { ketQuaHoan: 'OK' } }));
  assert.ok(!coGiaoDichChoXuLy(null));
});

const SO_DIEN_THOAI_REGEX = /^0\d{9}$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function tinhGiaGhePA2(giaVeCoBan, loaiGhe, phuThuGheVIP = 20000, heSoGheDoi = 2) {
  const coBan = Number(giaVeCoBan) || 0;
  if (loaiGhe === 'VIP') return coBan + (Number(phuThuGheVIP) || 0);
  if (loaiGhe === 'Đôi') return Math.round(coBan * (Number(heSoGheDoi) || 2));
  return coBan;
}

export function tinhTamTinhDonVe(danhSachGheChon, tyLeGiam = 0) {
  const tyLe = Number(tyLeGiam) || 0;
  let tongTienGoc = 0;
  let tongGiam = 0;
  let tongThanhToan = 0;

  const chiTiet = (danhSachGheChon || []).map((ghe) => {
    const giaGoc = Number(ghe.giaGhe) || 0;
    const tienGiam = Math.round(giaGoc * tyLe);
    const tienThucTra = giaGoc - tienGiam;
    tongTienGoc += giaGoc;
    tongGiam += tienGiam;
    tongThanhToan += tienThucTra;
    return { ...ghe, giaGoc, tienGiam, tienThucTra };
  });

  return { tongTienGoc, tongGiam, tongThanhToan, chiTiet };
}

export function gomGheTheoHang(danhSachGhe) {
  const map = new Map();
  for (const ghe of danhSachGhe || []) {
    const hang = ghe.hang || '';
    if (!map.has(hang)) map.set(hang, []);
    map.get(hang).push(ghe);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([hang, ghe]) => ({
      hang,
      ghe: [...ghe].sort((x, y) => x.cot - y.cot),
    }));
}

export function kiemTraThongTinKhachVangLai({ hoTen, dienThoai, email }) {
  const ten = (hoTen || '').trim();
  const sdt = (dienThoai || '').trim();
  const mail = (email || '').trim();

  if (!ten) return 'Vui lòng nhập họ tên khách hàng.';
  if (ten.length > 100) return 'Họ tên không vượt quá 100 ký tự.';
  if (!SO_DIEN_THOAI_REGEX.test(sdt)) return 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0.';
  if (mail && (mail.length > 100 || !EMAIL_REGEX.test(mail))) return 'Địa chỉ email không hợp lệ.';
  return '';
}

export function dinhDangTien(soTien) {
  const value = Math.round(Number(soTien) || 0);
  return `${value.toLocaleString('vi-VN')} đ`;
}

export function dinhDangDemNguoc(soGiay) {
  const giay = Math.max(0, Math.floor(Number(soGiay) || 0));
  const phut = Math.floor(giay / 60);
  const conLai = giay % 60;
  return `${String(phut).padStart(2, '0')}:${String(conLai).padStart(2, '0')}`;
}

export function dinhDangNgayGio(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

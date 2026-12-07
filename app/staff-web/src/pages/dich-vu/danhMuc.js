const maHienThi = (tienTo, ma) => tienTo + String(ma).padStart(3, '0');
const donVi = giaTri => giaTri.toLocaleLowerCase('vi-VN');

export const maDanhMuc = ({ maSanPham, maCombo }) => maCombo != null
  ? maHienThi('CB', maCombo) : maHienThi('SP', maSanPham);

export function chuanHoaDanhMuc(items) {
  const ton = {};
  const mucTonToiThieu = {};
  const mucTheoMa = {};
  const danhMuc = items.map(item => {
    const laCombo = item.maCombo != null;
    const ma = maDanhMuc(item);
    const thanhPhan = laCombo ? item.thanhPhan.map(part => {
      const maThanhPhan = maHienThi('SP', part.maSanPham);
      ton[maThanhPhan] = part.soLuongTon;
      mucTonToiThieu[maThanhPhan] = part.mucTonToiThieu ?? 0;
      return { ma: maThanhPhan, ten: part.tenSanPham, donVi: donVi(part.donViTinh), soLuong: part.soLuongCan };
    }) : null;

    if (!laCombo) {
      ton[ma] = item.soLuongCoTheBan;
      mucTonToiThieu[ma] = item.mucTonToiThieu ?? 0;
    }
    const muc = {
      ma,
      maSanPham: item.maSanPham,
      maCombo: item.maCombo,
      loaiSanPham: item.loaiSanPham,
      objectKey: item.objectKey ?? null,
      ten: item.ten,
      gia: item.donGia,
      donVi: donVi(item.donViTinh),
      thanhPhan,
      soLuongCoTheBan: item.soLuongCoTheBan,
    };
    mucTheoMa[ma] = muc;
    return muc;
  });

  return { danhMuc, mucTheoMa, ton, mucTonToiThieu };
}

function thanhPhanCua(muc) {
  return muc.thanhPhan ?? [{ ma: muc.ma, soLuong: 1 }];
}

export function sapHetHang(muc, tonConLai, mucTonToiThieu) {
  return thanhPhanCua(muc).some(({ ma }) => (tonConLai[ma] ?? 0) <= (mucTonToiThieu[ma] ?? 0));
}

export function tinhTonConLai(ton, cacDong) {
  const conLai = { ...ton };
  for (const { muc, soLuong } of cacDong) {
    for (const thanhPhan of thanhPhanCua(muc)) {
      conLai[thanhPhan.ma] = (conLai[thanhPhan.ma] ?? 0) - thanhPhan.soLuong * soLuong;
    }
  }
  return conLai;
}

export function soLuongCoTheThem(muc, tonConLai) {
  if (!muc.soLuongCoTheBan) return 0;

  const cacThanhPhan = thanhPhanCua(muc);
  return Math.max(0, Math.min(muc.soLuongCoTheBan,
    ...cacThanhPhan.map(({ ma, soLuong }) => Math.floor((tonConLai[ma] ?? 0) / soLuong))));
}

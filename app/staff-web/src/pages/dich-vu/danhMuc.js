const maHienThi = (tienTo, ma) => tienTo + String(ma).padStart(3, '0');
const donVi = giaTri => giaTri.toLocaleLowerCase('vi-VN');

export function chuanHoaDanhMuc(items) {
  const ton = {};
  const mucTheoMa = {};
  const danhMuc = items.map(item => {
    const laCombo = item.maCombo !== null;
    const ma = laCombo ? maHienThi('CB', item.maCombo) : maHienThi('SP', item.maSanPham);
    const thanhPhan = laCombo ? item.thanhPhan.map(part => {
      const maThanhPhan = maHienThi('SP', part.maSanPham);
      ton[maThanhPhan] = part.soLuongTon;
      return { ma: maThanhPhan, ten: part.tenSanPham, donVi: donVi(part.donViTinh), soLuong: part.soLuongCan };
    }) : null;

    if (!laCombo) ton[ma] = item.soLuongCoTheBan;
    const muc = {
      ma,
      maSanPham: item.maSanPham,
      maCombo: item.maCombo,
      ten: item.ten,
      gia: item.donGia,
      donVi: donVi(item.donViTinh),
      thanhPhan,
      soLuongCoTheBan: item.soLuongCoTheBan,
    };
    mucTheoMa[ma] = muc;
    return muc;
  });

  return { danhMuc, mucTheoMa, ton };
}

function thanhPhanCua(muc) {
  return muc.thanhPhan ?? [{ ma: muc.ma, soLuong: 1 }];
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

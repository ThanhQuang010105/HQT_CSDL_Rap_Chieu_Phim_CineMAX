export function tongHopMonGiao(cacDong) {
  const theoMa = new Map();
  let thieuThanhPhan = false;

  function congSanPham({ maSanPham, ten, donViTinh, loaiSanPham, soLuong }, nguon) {
    const mon = theoMa.get(maSanPham) ?? { maSanPham, ten, tuCombo: 0, monLe: 0 };
    mon[nguon] += soLuong;
    mon.donViTinh ??= donViTinh;
    mon.loaiSanPham ??= loaiSanPham;
    theoMa.set(maSanPham, mon);
  }

  for (const dong of cacDong) {
    if (!dong.laCombo) {
      congSanPham({ ...dong, ten: dong.tenMon }, 'monLe');
      continue;
    }
    if (!dong.thanhPhan.length) thieuThanhPhan = true;
    for (const thanhPhan of dong.thanhPhan) {
      // API trả lượng đã xuất kho theo cả dòng combo, không phải lượng trong một combo.
      congSanPham({ ...thanhPhan, ten: thanhPhan.tenSanPham }, 'tuCombo');
    }
  }

  const cacMon = Array.from(theoMa.values(), mon => ({ ...mon, soLuong: mon.tuCombo + mon.monLe }));
  const tongSoLuong = cacMon.reduce((tong, mon) => tong + mon.soLuong, 0);
  return { cacMon, tongSoLuong, thieuThanhPhan };
}

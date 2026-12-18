// Mỗi sản phẩm có một hạn mức chung cho mọi dòng dùng đến nó.
export function coTheThem(ds, soLuong) {
  const ton = new Map();
  const can = ds.map(mon => {
    const items = mon.maSanPham
      ? [{ maSanPham: mon.maSanPham, soLuongTon: mon.soLuongCoTheBan, soLuongCan: 1 }]
      : mon.thanhPhan;
    const tong = new Map();
    for (const { maSanPham, soLuongCan, soLuongTon } of items) {
      if (!maSanPham || !(soLuongCan > 0) || !Number.isInteger(soLuongTon)) return null;
      ton.set(maSanPham, Math.min(ton.get(maSanPham) ?? Infinity, soLuongTon));
      tong.set(maSanPham, (tong.get(maSanPham) || 0) + soLuongCan);
    }
    return tong;
  });
  can.forEach((items, i) => items?.forEach((n, ma) => ton.set(ma, ton.get(ma) - n * soLuong[i])));
  return can.map((items, i) => soLuong[i] < ds[i].soLuongCoTheBan && items?.size > 0 &&
    [...items].every(([ma, n]) => ton.get(ma) >= n));
}

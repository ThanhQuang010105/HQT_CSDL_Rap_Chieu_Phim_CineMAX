export const soLuongToiDa = 2147483647;

export const laSoNguyenKhongAm = giaTri => /^\d+$/.test(giaTri);

export const hopLe = giaTri => laSoNguyenKhongAm(giaTri) && Number(giaTri) <= soLuongToiDa;

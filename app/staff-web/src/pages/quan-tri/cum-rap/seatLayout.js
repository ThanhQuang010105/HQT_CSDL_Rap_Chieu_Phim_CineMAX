export const seatKinds = ['Thường', 'VIP', 'Đôi'];
export const initialSeatRows = () => Array.from({ length: 5 }, (_, i) => ({ hang: String.fromCharCode(65 + i), soGhe: 8, types: Array(8).fill('Thường') }));
export function resizeSeatRow(row, count) {
  const size = Number(count);
  return { ...row, soGhe: count, types: Number.isInteger(size) && size >= 1 && size <= 40
    ? Array.from({ length: size }, (_, index) => row.types[index] || 'Thường') : row.types };
}
export function rectangleSeats(rows, anchor, end) {
  const keys = [];
  for (let row = Math.min(anchor.row, end.row); row <= Math.max(anchor.row, end.row); row++)
    for (let col = Math.min(anchor.col, end.col); col <= Math.max(anchor.col, end.col); col++)
      if (col < Math.min(40, Number(rows[row].soGhe) || 0)) keys.push(rows[row].hang + (col + 1));
  return keys;
}
export function assignSeatKind(rows, selected, kind) {
  return rows.map(row => ({ ...row, types: row.types.map((type, index) => selected.has(row.hang + (index + 1)) ? kind : type) }));
}
export function roomSeatPayload(rows) {
  return { hangGhe: rows.map(row => ({ hang: row.hang, soGhe: Number(row.soGhe), loaiGhe: 'Thường' })),
    ghe: rows.flatMap(row => row.types.slice(0, Number(row.soGhe)).flatMap((loaiGhe, index) => loaiGhe === 'Thường' ? [] : [{ hang: row.hang, cot: index + 1, loaiGhe }])) };
}

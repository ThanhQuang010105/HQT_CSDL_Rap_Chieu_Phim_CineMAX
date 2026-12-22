import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialSeatRows, resizeSeatRow, rectangleSeats, assignSeatKind, roomSeatPayload } from '../../src/pages/quan-tri/cum-rap/seatLayout.js';

test('vùng VIP trung tâm giữ ghế thường hai bên, payload lưu đúng từng vị trí', () => {
  let rows = initialSeatRows();
  const selected = new Set(rectangleSeats(rows, { row: 1, col: 2 }, { row: 3, col: 5 }));
  assert.equal(selected.size, 12);
  rows = assignSeatKind(rows, selected, 'VIP');
  assert.deepEqual(rows[1].types, ['Thường','Thường','VIP','VIP','VIP','VIP','Thường','Thường']);
  assert.equal(rows[0].types.every(type => type === 'Thường'), true);
  const payload = roomSeatPayload(rows);
  assert.equal(payload.ghe.length,12);
  assert.deepEqual(payload.ghe[0], { hang:'B',cot:3,loaiGhe:'VIP' });
  rows = assignSeatKind(rows,new Set(['B3']),'Thường');
  assert.equal(roomSeatPayload(rows).ghe.length,11);
});
test('đổi số ghế giữ phân loại hiện có, cắt vị trí đã bỏ và thêm ghế thường', () => {
  const row = { hang:'A',soGhe:3,types:['Thường','VIP','Đôi'] };
  assert.deepEqual(resizeSeatRow(row,5).types,['Thường','VIP','Đôi','Thường','Thường']);
  assert.deepEqual(resizeSeatRow(row,2).types,['Thường','VIP']);
  assert.deepEqual(roomSeatPayload([resizeSeatRow(row,2)]).ghe,[{hang:'A',cot:2,loaiGhe:'VIP'}]);
});
test('kéo ngược và vùng qua các hàng ngắn chỉ chọn ghế tồn tại', () => {
  const rows=initialSeatRows(); rows[2]=resizeSeatRow(rows[2],3);
  const forward=rectangleSeats(rows,{row:1,col:2},{row:3,col:5});
  assert.deepEqual(rectangleSeats(rows,{row:3,col:5},{row:1,col:2}),forward);
  assert.equal(forward.filter(key=>key.startsWith('C')).length,1);
});

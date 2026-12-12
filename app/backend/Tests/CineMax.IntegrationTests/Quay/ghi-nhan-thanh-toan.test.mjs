import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from './quay-sql.mjs';

test('quầy: ghi nhận thanh toán cổng, tiếp nhận hoàn trễ và thu phiếu Online tại quầy', () => {
  const ketQua = runSql(readFileSync(new URL('./ghi-nhan-thanh-toan.fixture.sql', import.meta.url), 'utf8'));
  // Các bước BV5 rollback giao tác nên fixture không bắt được result set; mã kết quả in ngay sau nhãn bước.
  assert.match(ketQua, /BUOC_3B\s+KHONG_TIM_THAY_PHIEU\b/);
  assert.match(ketQua, /BUOC_3E\s+TRA_GHE_THAT_BAI\b/);
  assert.match(ketQua, /BUOC_3F\s+PHIEU_ONLINE_CHUA_CO_KHACH\b/);
  // Cụm rạp khác gửi lại mã đã thu: mọi cột sau MaHoaDon đều NULL (không lộ thông tin).
  assert.match(ketQua, /BUOC_3H\s+KHONG_TIM_THAY_PHIEU \d+ NULL NULL NULL NULL NULL NULL\b/);
  assert.match(ketQua, /GHI_NHAN_THANH_TOAN_OK/);
});

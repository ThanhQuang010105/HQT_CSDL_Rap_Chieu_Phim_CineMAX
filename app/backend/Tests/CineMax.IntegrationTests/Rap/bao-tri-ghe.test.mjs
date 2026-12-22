import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('rạp: báo hỏng ghế khóa suất còn trống, giữ nguyên ghế đã có người, hoàn tất thì mở lại', () => {
  const ketQua = runSql(readFileSync(new URL('./bao-tri-ghe.fixture.sql', import.meta.url), 'utf8'));
  assert.match(ketQua, /Đang giữ chỗ/); // danh sách vé bị ảnh hưởng
  assert.match(ketQua, /DA_BAO_TRI/);
  assert.match(ketQua, /Gãy tay vịn/); // chi tiết ghế trả mô tả phiếu
  assert.match(ketQua, /CI kỹ thuật ghế/); // và người báo hỏng
  assert.match(ketQua, /KHONG_TIM_THAY_GHE/);
  assert.match(ketQua, /DU_LIEU_KHONG_HOP_LE/); // mô tả rỗng khi sửa
  assert.match(ketQua, /GHE_DANG_HOAT_DONG/);
  assert.match(ketQua, /RAP_BAO_TRI_GHE_OK/);
});

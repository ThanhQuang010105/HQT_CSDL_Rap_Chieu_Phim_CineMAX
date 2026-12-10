import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('rạp: báo hỏng ghế khóa suất còn trống, giữ nguyên ghế đã có người, hoàn tất thì mở lại', () => {
  const ketQua = runSql(readFileSync(new URL('./bao-tri-ghe.fixture.sql', import.meta.url), 'utf8'));
  assert.match(ketQua, /Đang giữ chỗ/); // danh sách vé bị ảnh hưởng
  assert.match(ketQua, /DA_BAO_TRI/);
  assert.match(ketQua, /PHIEU_DA_HOAN_TAT/);
  assert.match(ketQua, /RAP_BAO_TRI_GHE_OK/);
});

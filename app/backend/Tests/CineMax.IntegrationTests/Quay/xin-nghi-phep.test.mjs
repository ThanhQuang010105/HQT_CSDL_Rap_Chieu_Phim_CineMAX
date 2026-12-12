import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('quầy: nhân viên gửi đơn nghỉ phép, chặn ngày sai/trùng/sai quyền, quản lý duyệt được đơn vừa gửi', () => {
  const ketQua = runSql(readFileSync(new URL('./xin-nghi-phep.fixture.sql', import.meta.url), 'utf8'));
  assert.match(ketQua, /QUAY_OK/);
});

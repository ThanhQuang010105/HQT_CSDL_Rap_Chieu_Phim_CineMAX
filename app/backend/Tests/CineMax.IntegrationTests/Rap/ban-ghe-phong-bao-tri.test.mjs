import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('rạp: ghế giữ trước khi phòng bảo trì không được chốt bán', () => {
  const ketQua = runSql(readFileSync(new URL('./ban-ghe-phong-bao-tri.fixture.sql', import.meta.url), 'utf8'));
  assert.match(ketQua, /RAP_BAN_GHE_OK/);
});

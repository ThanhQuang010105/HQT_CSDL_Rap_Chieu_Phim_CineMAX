import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('quầy: hủy suất chỉ hoàn tiền vé, giữ món đã thu, hoàn kho món chưa thu một lần', () => {
  const ketQua = runSql(readFileSync(new URL('./hoan-tien-huy-suat.fixture.sql', import.meta.url), 'utf8'));
  assert.match(ketQua, /QUAY_OK/);
});

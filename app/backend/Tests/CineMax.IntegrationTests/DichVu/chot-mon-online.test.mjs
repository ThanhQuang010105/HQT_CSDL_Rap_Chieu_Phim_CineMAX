import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runSql } from './test-support.mjs';

test('TV4 chốt món Online trong giao tác chung, phát lại và rollback không thay đổi kho', () => {
  runSql(readFileSync(new URL('../../../../../sql/dv/20_chot_mon_kem_ve_online.sql', import.meta.url), 'utf8'));
  const output = runSql(readFileSync(new URL('./chot-mon-online.fixture.sql', import.meta.url), 'utf8'));
  assert.match(output, /CHOT_MON_ONLINE_OK/);
});

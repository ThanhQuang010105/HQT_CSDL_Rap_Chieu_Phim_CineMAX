import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../../../', import.meta.url));
const api = process.env.CINEMAX_TEST_API ?? 'http://127.0.0.1:5090';

export function runSql(sql) {
  // Chỉ seed và kiểm tra trên Compose project dành riêng cho CI.
  assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^cinemax-ci-[a-z0-9-]+$/);
  const shell = 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; exec /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -I -f 65001 -d CineMaxDB -W -h -1';
  const result = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'sh', '-c', shell], {
    cwd: repo, input: sql, encoding: 'utf8', timeout: 30_000,
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, [result.stdout, result.stderr].filter(Boolean).join('\n'));
  return result.stdout.trim();
}

export function installServiceCounterProcedures() {
  for (const file of ['02_phieu_dich_vu.sql', '03_danh_muc_tai_quay.sql', '04_thanh_toan_va_giao_mon.sql']) {
    runSql(readFileSync(new URL('../../../../../sql/dv/' + file, import.meta.url), 'utf8'));
  }
}

export async function request(endpoint, { cookie, body, method = body === undefined ? 'GET' : 'POST' } = {}) {
  const multipart = body instanceof FormData;
  return fetch(new URL(endpoint, api), {
    method,
    headers: {
      ...(body === undefined || multipart ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined || multipart ? body : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  });
}

export async function readJson(response, status) {
  const body = await response.text();
  assert.equal(response.status, status, body);
  return body ? JSON.parse(body) : undefined;
}

export async function login(tenDangNhap, vaiTro) {
  const response = await request('/api/auth/nhan-vien/login', {
    body: { tenDangNhap, matKhau: 'CineMax@123' },
  });
  const session = await readJson(response, 200);
  assert.equal(session.vaiTro, vaiTro);
  const setCookie = response.headers.getSetCookie();
  assert.ok(setCookie.length, 'Đăng nhập phải cấp cookie phiên');
  const cookie = setCookie.map(value => value.split(';', 1)[0]).join('; ');
  const me = await readJson(await request('/api/auth/me', { cookie }), 200);
  assert.equal(me.vaiTro, vaiTro);
  assert.equal(me.maNhanVien, session.maNhanVien);
  return { ...session, cookie };
}

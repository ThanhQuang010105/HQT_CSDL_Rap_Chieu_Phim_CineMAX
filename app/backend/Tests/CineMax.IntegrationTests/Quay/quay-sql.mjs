import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSql as runSqlCompose } from '../DichVu/test-support.mjs';

// Chạy SQL cho các bài kiểm thử Quầy (TV3).
// - Mặc định (CI): qua Compose project cinemax-ci-* như các module khác (DichVu/test-support.mjs).
// - Máy cá nhân không có Docker: đặt CINEMAX_TEST_SQL_DB là một database THỬ riêng (tên phải có "test",
//   không được là CineMaxDB đang làm việc) và tùy chọn CINEMAX_TEST_SQL_SERVER (mặc định "."), đăng nhập Windows.
//   Fixture ghi dữ liệu thật nên tuyệt đối không trỏ vào database làm việc.
const repo = fileURLToPath(new URL('../../../../../', import.meta.url));
const dbCucBo = process.env.CINEMAX_TEST_SQL_DB;

// sqlcmd trên Windows đọc stdin theo code page của console: ghi SQL ra tệp UTF-8 tạm rồi dùng -i.
function lenhCucBo(sql) {
  assert.match(dbCucBo, /test/i, 'CINEMAX_TEST_SQL_DB phải là database thử (tên chứa "test").');
  assert.notEqual(dbCucBo.toLowerCase(), 'cinemaxdb', 'Không chạy fixture trên CineMaxDB.');
  const thuMuc = mkdtempSync(join(tmpdir(), 'cinemax-quay-sql-'));
  const tep = join(thuMuc, 'lenh.sql');
  writeFileSync(tep, sql, 'utf8');
  return {
    lenh: 'sqlcmd',
    thamSo: ['-S', process.env.CINEMAX_TEST_SQL_SERVER ?? '.', '-E', '-b', '-I', '-f', '65001',
      '-d', dbCucBo, '-W', '-h', '-1', '-i', tep],
    donDep: () => rmSync(thuMuc, { recursive: true, force: true }),
  };
}

function lenhCompose() {
  assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^cinemax-ci-[a-z0-9-]+$/);
  const shell = 'export SQLCMDPASSWORD=$MSSQL_SA_PASSWORD; exec /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -I -f 65001 -d CineMaxDB -W -h -1';
  return { lenh: 'docker', thamSo: ['compose', 'exec', '-T', 'db', 'sh', '-c', shell] };
}

export function runSql(sql) {
  if (!dbCucBo) return runSqlCompose(sql);
  const { lenh, thamSo, donDep } = lenhCucBo(sql);
  const result = spawnSync(lenh, thamSo, { encoding: 'utf8', timeout: 60_000 });
  donDep();
  if (result.error) throw result.error;
  assert.equal(result.status, 0, [result.stdout, result.stderr].filter(Boolean).join('\n'));
  return result.stdout.trim();
}

// Như runSql nhưng không chặn: mỗi lời gọi là MỘT kết nối SQL độc lập, để thử hai giao tác đồng thời.
// Trả { status, output } kể cả khi sqlcmd báo lỗi (để kiểm tra mã lỗi khóa).
export function chaySqlSongSong(sql) {
  const day = `SET NOCOUNT ON;\n${sql}\n`;
  const { lenh, thamSo, donDep = () => {} } = dbCucBo ? lenhCucBo(day) : lenhCompose();
  return new Promise((resolve, reject) => {
    const tienTrinh = spawn(lenh, thamSo, { cwd: repo });
    let output = '';
    tienTrinh.stdout.on('data', d => { output += d; });
    tienTrinh.stderr.on('data', d => { output += d; });
    const hen = setTimeout(() => tienTrinh.kill(), 30_000);
    tienTrinh.on('error', error => { donDep(); reject(error); });
    tienTrinh.on('close', status => { clearTimeout(hen); donDep(); resolve({ status, output: output.trim() }); });
    tienTrinh.stdin.end(dbCucBo ? '' : day);
  });
}

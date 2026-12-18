import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runSql, request, readJson } from '../DichVu/test-support.mjs';

test('phim sắp chiếu chỉ hiển thị phim công bố đúng lịch, còn sử dụng và khởi chiếu sau hôm nay', () => {
  assert.match(runSql(readFileSync(new URL('./upcoming-movies.fixture.sql', import.meta.url), 'utf8')), /UPCOMING_MOVIES_OK/);
});

test('API công khai trả hồ sơ phim sắp chiếu và không lộ dữ liệu quản trị', async () => {
  const rows = await readJson(await request('/api/phim/sap-chieu'), 200);
  assert.ok(Array.isArray(rows));
  for (const movie of rows) {
    assert.ok(movie.maPhim > 0);
    assert.equal(typeof movie.tenPhim, 'string');
    assert.ok(movie.ngayKhoiChieu);
    assert.ok(!('phienBan' in movie));
    assert.ok(!('nguoiLuuTru' in movie));
    assert.ok(!('maSuatChieu' in movie));
    assert.ok(!('urlPoster' in movie));
  }
});

test('API phim sắp chiếu trả 200 và mảng rỗng khi không có phim được công bố', async () => {
  // runSql chỉ cho phép Compose dành riêng cho CI; khôi phục trạng thái sau kiểm thử.
  const ids = runSql(`SET NOCOUNT ON;
    SELECT COALESCE(STRING_AGG(CONVERT(VARCHAR(MAX),MaPhim),','),'') FROM dbo.PHIM
    WHERE ChoPhepCongBo=1 AND NgayKhoiChieu>CONVERT(DATE,DATEADD(HOUR,7,SYSUTCDATETIME()));`);
  try {
    if (ids) runSql(`UPDATE dbo.PHIM SET ChoPhepCongBo=0 WHERE MaPhim IN (${ids});`);
    assert.deepEqual(await readJson(await request('/api/phim/sap-chieu'), 200), []);
  } finally {
    if (ids) runSql(`UPDATE dbo.PHIM SET ChoPhepCongBo=1 WHERE MaPhim IN (${ids});`);
  }
});

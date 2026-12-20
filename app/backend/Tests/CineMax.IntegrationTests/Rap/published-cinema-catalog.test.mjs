import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('danh mục chung chỉ hiện phim đã công bố; phim nháp và hẹn công bố chưa được khai thác', async () => {
  const tag = 'CI Publish ' + randomUUID().slice(0, 8);
  const data = JSON.parse(runSql(`SET NOCOUNT ON;
    DECLARE @Now DATETIME2(0)=DATEADD(HOUR,7,SYSUTCDATETIME()),@Today DATE=CONVERT(DATE,DATEADD(HOUR,7,SYSUTCDATETIME()));
    INSERT dbo.PHIM(TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo) VALUES(N'${tag} draft',100,@Today,0,NULL);
    DECLARE @Draft INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM(TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo) VALUES(N'${tag} scheduled',100,@Today,1,DATEADD(DAY,1,@Now));
    DECLARE @Scheduled INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM(TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo) VALUES(N'${tag} published',100,@Today,1,DATEADD(MINUTE,-1,@Now));
    DECLARE @Published INT=SCOPE_IDENTITY();
    SELECT @Draft draft,@Scheduled scheduled,@Published published,CONVERT(VARCHAR(10),@Today,23) today FOR JSON PATH,WITHOUT_ARRAY_WRAPPER;`));
  const user = await login('ql.nam01', 'QuanLy');
  const read = async () => readJson(await request('/api/rap/phim?chung=true&' + new URLSearchParams({ tim: tag }), user), 200);
  const post = (id, action, body = {}) => request(`/api/rap/phim/${id}/${action}`, { cookie: user.cookie, body });
  let list = await read();
  assert.equal(list.tong, 1);
  assert.deepEqual(list.items.map(movie => movie.maPhim), [data.published]);
  const initialCount = list.tongChung;
  for (const id of [data.draft, data.scheduled]) {
    const denied = await readJson(await post(id, 'them', { batDau: data.today }), 409);
    assert.equal(denied.maKetQua, 'PHIM_CHUA_CONG_BO');
    assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.PHIM_CUM_RAP WHERE MaPhim=${id};`), '0');
  }
  runSql(`UPDATE dbo.PHIM SET ChoPhepCongBo=1,NgayCongBo=DATEADD(MINUTE,-1,DATEADD(HOUR,7,SYSUTCDATETIME())) WHERE MaPhim=${data.draft};`);
  list = await read();
  assert.equal(list.tong, 2);
  assert.equal(list.tongChung, initialCount + 1);
  await readJson(await post(data.draft, 'them', { batDau: data.today }), 200);
  runSql(`UPDATE dbo.PHIM SET ChoPhepCongBo=0 WHERE MaPhim=${data.draft};`);
  list = await read();
  assert.equal(list.tong, 1);
  assert.equal(list.tongChung, initialCount);
  const detail = async () => (await readJson(await request('/api/rap/phim/' + data.draft, user), 200)).items[0];
  await readJson(await post(data.draft, 'ngung', { phienBan: (await detail()).phienBan }), 200);
  const reopen = await readJson(await post(data.draft, 'mo-lai', { batDau: data.today, phienBan: (await detail()).phienBan }), 409);
  assert.equal(reopen.maKetQua, 'PHIM_CHUA_CONG_BO');
  // Tới thời điểm công bố thì tự xuất hiện, không cần đổi cờ ChoPhepCongBo.
  runSql(`UPDATE dbo.PHIM SET NgayCongBo=DATEADD(MINUTE,-1,DATEADD(HOUR,7,SYSUTCDATETIME())) WHERE MaPhim=${data.scheduled};`);
  assert.deepEqual(new Set((await read()).items.map(movie => movie.maPhim)), new Set([data.published, data.scheduled]));
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('duyệt hoàn trễ chỉ dành quản trị, lặp an toàn và xác nhận khớp số tiền', async () => {
  const code = 'CI-LATE-' + randomUUID();
  const [invoice, manager] = runSql(`SET NOCOUNT ON;
    INSERT dbo.HOA_DON(TongTienGoc,TongThanhToan,TrangThai) VALUES(180000,180000,N'Đã hủy');
    DECLARE @Invoice INT=SCOPE_IDENTITY();
    INSERT dbo.HOAN_GIAO_DICH_TRE(MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu)
    VALUES('${code}',@Invoice,N'QR',180000);
    SELECT CONCAT(@Invoice,'|',(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='ql.nam01'));`).split('|').map(Number);
  const admin = await login('admin', 'QuanTri');
  const base = '/api/quan-tri/hoan-thu-tre';
  try {
    await readJson(await request(base), 401);
    const managerSession = await login('ql.nam01', 'QuanLy');
    await readJson(await request(base, managerSession), 403);
    await readJson(await request(base + '/duyet', { ...managerSession, body: { maGiaoDich: code } }), 403);
    const denied = runSql(`EXEC quay.sp_QuanTriHoanTre @MaQuanTri=${manager},@MaGiaoDich='${code}';`);
    assert.match(denied, /KHONG_CO_QUYEN/);
    const rows = await readJson(await request(base, admin), 200);
    assert.equal(rows.find(row => row.maGiaoDich === code).trangThai, 'Chờ duyệt');
    const results = await Promise.all([1, 2].map(() => request(base + '/duyet', { ...admin, body: { maGiaoDich: code, soTien: 1 } })));
    for (const response of results) {
      const [row] = await readJson(response, 200);
      assert.equal(row.soTienDaThu, 180000);
      assert.equal(row.trangThai, 'Chờ cổng xác nhận');
      assert.ok(row.thoiGianDuyet);
      assert.equal(row.thoiGianHoan, null);
    }
    // Không có biên nhận thu ở cổng: duyệt không được coi là đã hoàn.
    assert.equal((await readJson(await request(base, admin), 200)).find(row => row.maGiaoDich === code).trangThai, 'Chờ cổng xác nhận');
    const checked = runSql(`SET NOCOUNT ON; BEGIN TRAN;
      BEGIN TRY
        EXEC quay.sp_XacNhanHoanTre '${code}',${invoice},N'QR',1,'20990101';
        THROW 51001,'Wrong amount was accepted',1;
      END TRY BEGIN CATCH IF ERROR_NUMBER()<>51000 THROW; END CATCH;
      EXEC quay.sp_XacNhanHoanTre '${code}',${invoice},N'QR',180000,'20990101';
      EXEC quay.sp_XacNhanHoanTre '${code}',${invoice},N'QR',180000,'20990101';
      SELECT TrangThai FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich='${code}'; ROLLBACK;`);
    assert.match(checked, /Đã hoàn/);
    await readJson(await request(base + '/duyet', { ...admin, body: { maGiaoDich: 'MISSING' } }), 404);
  } finally {
    runSql(`DELETE dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich='${code}'; DELETE dbo.HOA_DON WHERE MaHoaDon=${invoice};`);
  }
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

test('banner công khai chỉ lấy banner hiển thị trong lịch Việt Nam, gồm thời điểm kết thúc không giới hạn', () => {
  const tag = 'CI BANNER ' + randomUUID();
  const result = runSql(`
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @Now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    INSERT dbo.TEP_ANH (Bucket,ObjectKey,LoaiMime,DungLuongByte,ChieuRongPx,ChieuCaoPx)
    VALUES ('ci-banners','banner/${tag}.webp','image/webp',100,1500,450);
    DECLARE @Anh INT = SCOPE_IDENTITY();
    INSERT dbo.BANNER (MaAnh,TieuDe,ThoiGianBatDau,ThoiGianKetThuc,TrangThai)
    VALUES
      (@Anh,N'${tag} active',DATEADD(DAY,-1,@Now),DATEADD(DAY,1,@Now),N'Hiển thị'),
      (@Anh,N'${tag} unlimited',DATEADD(DAY,-2,@Now),NULL,N'Hiển thị'),
      (@Anh,N'${tag} hidden',DATEADD(DAY,-1,@Now),NULL,N'Ẩn'),
      (@Anh,N'${tag} future',DATEADD(DAY,1,@Now),NULL,N'Hiển thị'),
      (@Anh,N'${tag} expired',DATEADD(DAY,-2,@Now),DATEADD(SECOND,-1,@Now),N'Hiển thị');
    DECLARE @Result TABLE (MaBanner INT,ObjectKey VARCHAR(512),TieuDe NVARCHAR(200),MoTa NVARCHAR(MAX),LinkLienKet NVARCHAR(2048));
    INSERT @Result EXEC dbo.sp_DocBannerCongKhai;
    IF (SELECT COUNT(*) FROM @Result WHERE TieuDe LIKE N'${tag}%') <> 2
      THROW 51000,'Public banner schedule filter failed',1;
    IF EXISTS (SELECT 1 FROM @Result WHERE TieuDe LIKE N'${tag}%' AND TieuDe NOT IN (N'${tag} active',N'${tag} unlimited'))
      THROW 51000,'Non-public banner leaked',1;
    ROLLBACK;
    SELECT 'PUBLIC_BANNERS_OK';
  `);
  assert.match(result, /PUBLIC_BANNERS_OK/);
});
test('khách chưa đăng nhập đọc được banner công khai nhưng không được đọc trang quản trị', async () => {
  const rows = await readJson(await request('/api/banner'), 200);
  assert.ok(Array.isArray(rows));
  for (const row of rows)
    assert.deepEqual(Object.keys(row).sort(), ['linkLienKet', 'maBanner', 'moTa', 'objectKey', 'tieuDe']);
  await readJson(await request('/api/quan-tri/banner'), 401);
});

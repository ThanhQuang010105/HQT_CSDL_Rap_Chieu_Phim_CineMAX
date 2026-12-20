import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { request, readJson, runSql } from '../DichVu/test-support.mjs';

test('chi tiết rạp công khai chỉ trả rạp hoạt động và giá đúng định dạng', async () => {
  const key = randomUUID();
  const seeded = JSON.parse(runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRANSACTION;
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai,DienThoai,Email)
      VALUES(N'Public ${key}',N'TP.HCM',N'126 Hùng Vương',N'Đang hoạt động','02873000001','rap@cinemax.demo');
    DECLARE @Rap INT=CONVERT(INT,SCOPE_IDENTITY());
    INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong) VALUES(@Rap,N'Phòng 01',N'2D Standard');
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai) VALUES(N'Hidden ${key}',N'Hà Nội',N'191 Bà Triệu',N'Chuẩn bị vận hành');
    DECLARE @Khac INT=CONVERT(INT,SCOPE_IDENTITY());
    COMMIT; SELECT @Rap id,@Khac hiddenId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER;`));
  const detail = await readJson(await request('/api/datve/rap/' + seeded.id),200);
  assert.equal(detail.maCumRap,seeded.id);
  assert.equal(detail.diaChi,'126 Hùng Vương');
  assert.ok(!('phimSapChieu' in detail));
  assert.ok(detail.bangGia.length>0);
  assert.ok(detail.bangGia.every(price=>price.loaiPhong==='2D Standard' && price.giaVe>0));
  assert.ok(!('maQuanLy' in detail));
  assert.ok(!('nhanVien' in detail));
  assert.ok(!('lichSu' in detail));
  await readJson(await request('/api/datve/rap/' + seeded.hiddenId),404);
  await readJson(await request('/api/datve/rap/2147483647'),404);
  runSql(`SET NOCOUNT ON; UPDATE dbo.CUM_RAP SET TrangThai=N'Tạm ngừng hoạt động' WHERE MaCumRap=${seeded.id};`);
  await readJson(await request('/api/datve/rap/'+seeded.id),404);
});

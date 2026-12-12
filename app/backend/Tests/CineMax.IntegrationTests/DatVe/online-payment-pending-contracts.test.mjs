import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

const settings = 'SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;';
let phieu;
let guestCookie;
let maSuat;

function snapshot() {
  return runSql(`${settings}
    SELECT CONCAT(d.TrangThai, '|', h.TrangThai, '|', v.TrangThai, '|', g.TrangThaiGhe,
      '|', h.TongThanhToan, '|', (SELECT COUNT(*) FROM dbo.THANH_TOAN t WHERE t.MaHoaDon = h.MaHoaDon),
      '|', (SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE r WHERE r.MaHoaDon = h.MaHoaDon))
    FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
    JOIN dbo.TRANG_THAI_GHE g ON g.MaGhe = v.MaGhe AND g.MaSuatChieu = v.MaSuatChieu
    WHERE d.MaDatVe = ${phieu.maDatVe};`);
}

before(async () => {
  const setup = runSql(readFileSync(new URL('./booking-concessions.fixture.sql', import.meta.url), 'utf8'));
  maSuat = Number(setup.split('|')[0]);
  const maGhe = Number(runSql(`${settings} SELECT TOP (1) MaGhe FROM dbo.TRANG_THAI_GHE
    WHERE MaSuatChieu = ${maSuat} AND TrangThaiGhe = 0 ORDER BY MaGhe DESC;`));
  assert.ok(maGhe > 0);
  const response = await request('/api/datve/phieu', {
    body: { maSuatChieu: maSuat, danhSachMaGhe: [maGhe] },
  });
  phieu = (await readJson(response, 200)).phieuDat;
  guestCookie = response.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  await readJson(await request(`/api/datve/phieu/${phieu.maDatVe}/khach-vang-lai`, {
    method: 'PUT', cookie: guestCookie,
    body: { hoTenKhachVangLai: 'CI F3', dienThoaiKhachVangLai: '0931888001' },
  }), 200);
});

after(async () => {
  if (phieu && guestCookie) {
    await readJson(await request(`/api/datve/phieu/${phieu.maDatVe}/huy`, {
      cookie: guestCookie, body: {},
    }), 200);
  }
});

test('thanh toán không có quyền không làm thay đổi phiếu', async () => {
  const beforeDb = snapshot();
  const path = `/api/datve/phieu/${phieu.maDatVe}/thanh-toan`;
  const body = { phuongThuc: 'QR', maYeuCau: 'CI-F3-UNAUTH' };
  for (const cookie of [undefined, `cinemax.kh.phieu=${phieu.maDatVe}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
    `cinemax.kh.phieu=${phieu.maDatVe + 1}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`]) {
    assert.equal((await request(path, { cookie, body })).status, 403);
    assert.equal(snapshot(), beforeDb);
  }
  assert.equal((await request(path, { body: { ...body, yeuCauDangNhap: true } })).status, 401);
  assert.equal(snapshot(), beforeDb);
  const login = await request('/api/auth/khach-hang/login', {
    body: { tenDangNhap: 'ci.f2.01', matKhau: 'CineMax@123' },
  });
  await readJson(login, 200);
  const otherAccount = login.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  assert.equal((await request(path, { cookie: otherAccount, body })).status, 403);
  assert.equal(snapshot(), beforeDb);
});

test('thiếu contract liên mảng từ chối an toàn và giữ nguyên tài nguyên', async t => {
  if (runSql(`${settings} SELECT IIF(OBJECT_ID(N'quay.sp_GhiNhanThanhToan', N'P') IS NOT NULL
      AND OBJECT_ID(N'quay.sp_TiepNhanHoanGiaoDichTre', N'P') IS NOT NULL, 1, 0);`) === '1') {
    t.skip('DB đã nhận đủ contract cho phiếu chỉ có vé. Luồng này được test ở online-payment-processing.');
    return;
  }
  const beforeDb = snapshot();
  const response = await request(`/api/datve/phieu/${phieu.maDatVe}/thanh-toan`, {
    cookie: guestCookie, body: { phuongThuc: 'QR', maYeuCau: 'CI-F3-CONTRACT' },
  });
  const result = await readJson(response, 503);
  assert.equal(result.maKetQua, 'CONTRACT_CHUA_SAN_SANG');
  assert.equal(snapshot(), beforeDb);
});

test('contract phiếu/vé tham gia giao tác ngoài và caller rollback', () => {
  const beforeDb = snapshot();
  const result = runSql(`${settings}
    BEGIN TRANSACTION;
    DECLARE @hd INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = ${phieu.maDatVe});
    DECLARE @amount DECIMAL(18,2) = (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @hd);
    INSERT dbo.THANH_TOAN (MaHoaDon, PhuongThuc, SoTien, MaGiaoDich, TrangThai)
      VALUES (@hd, N'QR', @amount, 'CI-F3-ROLLBACK', N'Thành công');
    UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán' WHERE MaHoaDon = @hd;
    DECLARE @result VARCHAR(32);
    EXEC datve.sp_CapNhatTrangThaiDatVe @MaDatVe = ${phieu.maDatVe},
      @TrangThaiMoi = N'Đã thanh toán', @MaKetQua = @result OUTPUT;
    SELECT CONCAT(@result, '|', @@TRANCOUNT, '|', XACT_STATE(), '|',
      (SELECT TrangThai FROM dbo.DAT_VE WHERE MaDatVe = ${phieu.maDatVe}));
    ROLLBACK TRANSACTION;`);
  assert.equal(result, 'OK|1|1|Đã thanh toán');
  assert.equal(snapshot(), beforeDb);
});

test('contract TV2 từ chối phiếu Quầy và không ghi dữ liệu', () => {
  const result = runSql(`${settings}
    BEGIN TRANSACTION;
    INSERT dbo.HOA_DON (TongTienGoc, TongGiam, TongThanhToan) VALUES (80000, 0, 80000);
    DECLARE @hd INT = SCOPE_IDENTITY();
    DECLARE @nv INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN ORDER BY MaNhanVien);
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    INSERT dbo.DAT_VE (MaNhanVien, MaHoaDon, KenhDat, TrangThai, ThoiGianDat, ThoiGianHetHan)
      VALUES (@nv, @hd, N'Quầy', N'Đang giữ chỗ', @now, DATEADD(MINUTE, 10, @now));
    DECLARE @id INT = SCOPE_IDENTITY(), @result VARCHAR(32);
    EXEC datve.sp_CapNhatTrangThaiDatVe @MaDatVe = @id,
      @TrangThaiMoi = N'Đã thanh toán', @MaKetQua = @result OUTPUT;
    SELECT CONCAT(@result, '|', (SELECT TrangThai FROM dbo.DAT_VE WHERE MaDatVe = @id), '|', @@TRANCOUNT);
    ROLLBACK TRANSACTION;`);
  assert.equal(result, 'KHONG_TIM_THAY_PHIEU|Đang giữ chỗ|1');
});

test('chi tiết giao dịch thành công chỉ chủ phiếu được đọc', async () => {
  runSql(`${settings}
    BEGIN TRANSACTION;
    DECLARE @hd INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = ${phieu.maDatVe});
    INSERT dbo.THANH_TOAN (MaHoaDon, PhuongThuc, SoTien, MaGiaoDich, TrangThai)
      SELECT @hd, N'QR', TongThanhToan, 'CI-F3-READ-PAID', N'Thành công'
      FROM dbo.HOA_DON WHERE MaHoaDon = @hd;
    UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán' WHERE MaHoaDon = @hd;
    UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán' WHERE MaDatVe = ${phieu.maDatVe} AND KenhDat = N'Online';
    COMMIT TRANSACTION;`);
  try {
    const path = `/api/datve/phieu/${phieu.maDatVe}`;
    const beforeDb = snapshot();
    const paid = await readJson(await request(path, { cookie: guestCookie }), 200);
    assert.equal(paid.thanhToan?.maGiaoDich, 'CI-F3-READ-PAID');
    assert.equal(paid.thanhToan?.phuongThuc, 'QR');
    assert.equal(paid.thanhToan?.soTien, paid.tongThanhToan);
    assert.equal((await request(path)).status, 401);
    assert.equal((await request(path, {
      cookie: `cinemax.kh.phieu=${phieu.maDatVe}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
    })).status, 403);
    assert.equal(snapshot(), beforeDb);
  } finally {
    runSql(`${settings}
      BEGIN TRANSACTION;
      DECLARE @hd INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = ${phieu.maDatVe});
      DELETE FROM dbo.THANH_TOAN WHERE MaHoaDon = @hd AND MaGiaoDich = 'CI-F3-READ-PAID';
      UPDATE dbo.HOA_DON SET TrangThai = N'Chờ thanh toán' WHERE MaHoaDon = @hd;
      UPDATE dbo.DAT_VE SET TrangThai = N'Đang giữ chỗ' WHERE MaDatVe = ${phieu.maDatVe} AND KenhDat = N'Online';
      COMMIT TRANSACTION;`);
  }
});

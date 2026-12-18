import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerConcessionRegressions } from './booking-concessions-regressions.mjs';
import { after, before, test } from 'node:test';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

async function loginCustomer(tenDangNhap, matKhau = 'CineMax@123') {
  const response = await request('/api/auth/khach-hang/login', {
    body: { tenDangNhap, matKhau },
  });
  const session = await readJson(response, 200);
  const cookie = response.headers.getSetCookie().map((v) => v.split(';', 1)[0]).join('; ');
  assert.ok(cookie.length > 0);
  return { ...session, cookie };
}

let maSuatMo;
let maSuatDong;
let maCumRap;
let maPepsi;
let maBap;
let maCombo;
let kh1;
let kh2;
let gheTheoTen;

function maGhe(ten) {
  const ghe = gheTheoTen.get(ten);
  assert.ok(ghe, `Không tìm thấy ghế ${ten}`);
  return ghe.maGhe;
}

before(async () => {
  const setupOut = runSql(readFileSync(new URL('./booking-concessions.fixture.sql', import.meta.url), 'utf8'));

  [maSuatMo, maSuatDong, maCumRap, maPepsi, maBap, maCombo] = setupOut.trim().split('|').map(Number);
  assert.ok(maSuatMo > 0 && maSuatDong > 0 && maCumRap > 0 && maPepsi > 0 && maBap > 0 && maCombo > 0, setupOut);

  [kh1, kh2] = await Promise.all([loginCustomer('ci.f2.01'), loginCustomer('ci.f2.02')]);

  const soDo = await readJson(await request(`/api/datve/suat-chieu/${maSuatMo}/so-do-ghe`), 200);
  gheTheoTen = new Map(soDo.danhSachGhe.map((g) => [g.maGheHienThi, g]));
});

test('đọc danh mục bắp nước theo suất chiếu trả đúng tồn kho cụm rạp và từ chối suất đóng bán', async () => {
  await readJson(await request('/api/datve/suat-chieu/9999999/dich-vu'), 404);
  const dongBan = await readJson(await request(`/api/datve/suat-chieu/${maSuatDong}/dich-vu`), 409);
  assert.equal(dongBan.maKetQua, 'SUAT_DA_DONG_BAN');

  const menu = await readJson(await request(`/api/datve/suat-chieu/${maSuatMo}/dich-vu`), 200);
  assert.equal(menu.maKetQua, 'OK');
  assert.equal(menu.maCumRap, maCumRap);
  assert.equal(menu.tenCumRap, 'CineMax CI MonKem');

  const pepsi = menu.danhSachMon.find((m) => m.maSanPham === maPepsi);
  const bap = menu.danhSachMon.find((m) => m.maSanPham === maBap);
  const combo = menu.danhSachMon.find((m) => m.maCombo === maCombo);
  assert.equal(pepsi?.soLuongCoTheBan, 20);
  assert.equal(bap?.soLuongCoTheBan, 15);
  assert.equal(combo?.soLuongCoTheBan, 10);
  assert.equal(combo?.thanhPhan?.length, 2);
});

test('Issue #26 · thành viên và khách vãng lai thêm món qua API, đồng bộ MaKhachHang, hết hạn hoàn kho đúng 1 lần', async () => {
  const gheTV = maGhe('A1');
  const the = await readJson(await request('/api/datve/the-uu-dai', { cookie: kh1.cookie }), 200);
  assert.equal(the.length, 1);

  const phieuTV = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh1.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheTV], maThe: the[0].maThe },
    }),
    200,
  );
  const maDatTV = phieuTV.phieuDat.maDatVe;
  assert.equal(phieuTV.phieuDat.tongThanhToan, 68000);

  // Thành viên thêm 1 Pepsi (35k) + 1 Combo (80k) = 115k -> trừ 3 Pepsi, 1 Bắp; không giảm giá thẻ trên món.
  const ganMonTV = await readJson(
    await request(`/api/datve/phieu/${maDatTV}/dich-vu`, {
      cookie: kh1.cookie,
      body: {
        yeuCauDangNhap: true,
        danhSachMon: [
          { maSanPham: maPepsi, soLuong: 1 },
          { maCombo, soLuong: 1 },
        ],
      },
    }),
    200,
  );
  assert.equal(ganMonTV.maKetQua, 'OK');
  assert.equal(ganMonTV.phieuDat.tongTienGoc, 195000);
  assert.equal(ganMonTV.phieuDat.tongGiam, 12000);
  assert.equal(ganMonTV.phieuDat.tongThanhToan, 183000);
  assert.ok(ganMonTV.phieuDat.donDichVu?.maDonHang > 0);
  assert.equal(ganMonTV.phieuDat.donDichVu.trangThai, 'Chờ thanh toán');
  assert.equal(ganMonTV.phieuDat.donDichVu.tongTien, 115000);
  assert.equal(ganMonTV.phieuDat.donDichVu.danhSachMon.length, 2);

  const maDonTV = ganMonTV.phieuDat.donDichVu.maDonHang;
  const chiTietTV = await readJson(await request(`/api/datve/phieu/${maDatTV}`, { cookie: kh1.cookie }), 200);
  assert.equal(chiTietTV.donDichVu?.maDonHang, maDonTV);
  assert.equal(chiTietTV.tongThanhToan, 183000);

  // Không cho gắn trùng đơn món trên cùng hóa đơn.
  const ganTrung = await readJson(
    await request(`/api/datve/phieu/${maDatTV}/dich-vu`, {
      cookie: kh1.cookie,
      body: { danhSachMon: [{ maSanPham: maPepsi, soLuong: 1 }] },
    }),
    409,
  );
  assert.equal(ganTrung.maKetQua, 'DA_CO_MON_KEM');

  // Cho phiếu hết hạn & đổi công thức combo rồi chạy job dọn 2 lần liên tiếp -> hoàn kho đúng 1 lần, ghế về 0.
  const kqDon = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    UPDATE dbo.CHI_TIET_COMBO SET SoLuong = 5 WHERE MaCombo = ${maCombo} AND MaSanPham = ${maPepsi};
    UPDATE dbo.DAT_VE
    SET ThoiGianHetHan = DATEADD(MINUTE, -2, CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time'))
    WHERE MaDatVe = ${maDatTV};

    DECLARE @p1 INT = 0, @g1 INT = 0, @p2 INT = 0, @g2 INT = 0;
    EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = ${maDatTV},
      @SoPhieuDaXuLy = @p1 OUTPUT, @SoGheDaTra = @g1 OUTPUT, @TraVeResultSet = 0;
    EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = ${maDatTV},
      @SoPhieuDaXuLy = @p2 OUTPUT, @SoGheDaTra = @g2 OUTPUT, @TraVeResultSet = 0;

    UPDATE dbo.CHI_TIET_COMBO SET SoLuong = 2 WHERE MaCombo = ${maCombo} AND MaSanPham = ${maPepsi};

    DECLARE @TonPepsi INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi});
    DECLARE @TonBap INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maBap});
    DECLARE @NetBienDong BIGINT = (
      SELECT ISNULL(SUM(CASE WHEN b.LoaiBienDong = N'Bán' THEN CONVERT(BIGINT, b.SoLuong) ELSE -CONVERT(BIGINT, b.SoLuong) END), -1)
      FROM dbo.BIEN_DONG_KHO b
      JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet = b.MaChiTiet
      WHERE c.MaDonHang = ${maDonTV} AND b.LoaiBienDong IN (N'Bán', N'Hoàn trả')
    );

    SELECT CONCAT(
      @p1, '|', @g1, '|', @p2, '|', @g2, '|',
      dv.TrangThai, '|', hd.TrangThai, '|', v.TrangThai, '|', ttg.TrangThaiGhe, '|', dhdv.TrangThai, '|',
      @TonPepsi, '|', @TonBap, '|', @NetBienDong
    )
    FROM dbo.DAT_VE dv
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
    JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = v.MaSuatChieu AND ttg.MaGhe = v.MaGhe
    JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaDonHang = ${maDonTV}
    WHERE dv.MaDatVe = ${maDatTV};
    GO
  `);
  assert.equal(kqDon.trim(), '1|1|0|0|Hết hạn|Đã hủy|Đã hủy|0|Đã hủy|20|15|0');

  // Khách khác đặt lại được đúng ghế A1 vừa hết hạn.
  const datLaiA1 = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheTV] },
    }),
    200,
  );
  assert.equal(datLaiA1.maKetQua, 'OK');

  // Luồng khách vãng lai Bước 1 -> Bước 2 (thêm 1 Pepsi) -> Bước 3 (gắn SĐT): đồng bộ DON_HANG_DICH_VU.MaKhachHang rồi hết hạn.
  const gheVL = maGhe('A2');
  const taoVLRes = await request('/api/datve/phieu', {
    body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheVL] },
  });
  const guestCookie = taoVLRes.headers
    .getSetCookie()
    .map((v) => v.split(';', 1)[0])
    .find((c) => /^cinemax\.kh\.phieu\.\d+=/.test(c));
  assert.ok(guestCookie);
  const phieuVL = await readJson(taoVLRes, 200);
  const maDatVL = phieuVL.phieuDat.maDatVe;

  const xemVL = await readJson(await request(`/api/datve/phieu/${maDatVL}`, { cookie: guestCookie }), 200);
  assert.equal(xemVL.maDatVe, maDatVL);

  const ganMonVL = await readJson(
    await request(`/api/datve/phieu/${maDatVL}/dich-vu`, {
      cookie: guestCookie,
      body: { danhSachMon: [{ maSanPham: maPepsi, soLuong: 1 }] },
    }),
    200,
  );
  assert.equal(ganMonVL.phieuDat.tongThanhToan, 115000);
  assert.equal(ganMonVL.phieuDat.donDichVu?.tongTien, 35000);

  const ganKhachVL = await readJson(
    await request(`/api/datve/phieu/${maDatVL}/khach-vang-lai`, {
      method: 'PUT',
      cookie: guestCookie,
      body: {
        hoTenKhachVangLai: 'Khách Món Kèm',
        dienThoaiKhachVangLai: '0933111222',
        emailKhachVangLai: 'monkem.vl@cinemax.test',
      },
    }),
    200,
  );
  assert.equal(ganKhachVL.phieuDat.donDichVu?.maDonHang, ganMonVL.phieuDat.donDichVu.maDonHang);

  const dongBoVL = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    DECLARE @Sync NVARCHAR(20) = (
      SELECT CASE WHEN dv.MaKhachHang IS NOT NULL AND dhdv.MaKhachHang = dv.MaKhachHang THEN 'SYNC_OK' ELSE 'SYNC_ERR' END
      FROM dbo.DAT_VE dv
      JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaHoaDon = dv.MaHoaDon
      WHERE dv.MaDatVe = ${maDatVL}
    );
    UPDATE dbo.DAT_VE
    SET ThoiGianHetHan = DATEADD(MINUTE, -2, CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time'))
    WHERE MaDatVe = ${maDatVL};
    EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = ${maDatVL}, @TraVeResultSet = 0;
    DECLARE @TonPepsiSauVL INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi});
    DECLARE @TokenCount INT = (SELECT COUNT(*) FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe = ${maDatVL});
    SELECT CONCAT(@Sync, '|', @TonPepsiSauVL, '|', @TokenCount);
    GO
  `);
  assert.equal(dongBoVL.trim(), 'SYNC_OK|20|0');
});

test('thiếu tồn kho trả 409 KHONG_DU_TON nêu rõ món thiếu, giữ nguyên ghế và tổng hóa đơn', async () => {
  const ghe = maGhe('A3');
  const phieu = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh1.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [ghe] },
    }),
    200,
  );
  const maDatVe = phieu.phieuDat.maDatVe;

  const thieu = await readJson(
    await request(`/api/datve/phieu/${maDatVe}/dich-vu`, {
      cookie: kh1.cookie,
      body: { danhSachMon: [{ maSanPham: maPepsi, soLuong: 25 }] },
    }),
    409,
  );
  assert.equal(thieu.maKetQua, 'KHONG_DU_TON');
  assert.match(thieu.chiTiet || '', /CI MonKem Pepsi/);

  const dbCheck = runSql(`
    SET NOCOUNT ON;
    SELECT CONCAT(
      hd.TongThanhToan, '|', ttg.TrangThaiGhe, '|',
      (SELECT COUNT(*) FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = hd.MaHoaDon), '|',
      (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi})
    )
    FROM dbo.DAT_VE dv
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
    JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = ${maSuatMo} AND ttg.MaGhe = ${ghe}
    WHERE dv.MaDatVe = ${maDatVe};
    GO
  `);
  assert.equal(dbCheck.trim(), '80000.00|1|0|20');
});

test('bảo mật & chống IDOR (401/403) cho API thêm món và đọc chi tiết phiếu', async () => {
  const phieuTV = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh1.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A4')] },
    }),
    200,
  );
  const idTV = phieuTV.phieuDat.maDatVe;

  const resVL = await request('/api/datve/phieu', {
    body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A5')] },
  });
  const guestCookie = resVL.headers
    .getSetCookie()
    .map((v) => v.split(';', 1)[0])
    .find((c) => /^cinemax\.kh\.phieu\.\d+=/.test(c));
  const phieuVL = await readJson(resVL, 200);
  const idVL = phieuVL.phieuDat.maDatVe;

  const bodyMon = { danhSachMon: [{ maSanPham: maPepsi, soLuong: 1 }] };

  // Chưa có cookie / hết hạn phiên khi UI đang đăng nhập
  assert.equal((await request(`/api/datve/phieu/${idTV}/dich-vu`, { body: bodyMon })).status, 403);
  assert.equal(
    (await request(`/api/datve/phieu/${idTV}/dich-vu`, { body: { ...bodyMon, yeuCauDangNhap: true } })).status,
    401,
  );
  assert.equal((await request(`/api/datve/phieu/${idVL}/dich-vu`, { body: bodyMon })).status, 403);
  assert.equal(
    (await request(`/api/datve/phieu/${idVL}/dich-vu`, { body: { ...bodyMon, yeuCauDangNhap: true } })).status,
    401,
  );

  // Cookie sai chủ hoặc sai token vãng lai -> 403
  assert.equal((await request(`/api/datve/phieu/${idTV}/dich-vu`, { cookie: kh2.cookie, body: bodyMon })).status, 403);
  assert.equal((await request(`/api/datve/phieu/${idTV}/dich-vu`, { cookie: guestCookie, body: bodyMon })).status, 403);
  assert.equal((await request(`/api/datve/phieu/${idVL}/dich-vu`, { cookie: kh1.cookie, body: bodyMon })).status, 403);
  assert.equal(
    (await request(`/api/datve/phieu/${idVL}/dich-vu`, {
      cookie: `cinemax.kh.phieu=${idVL}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
      body: bodyMon,
    })).status,
    403,
  );

  // Đọc chi tiết phiếu: không cookie -> 401; sai chủ / sai token -> 403
  assert.equal((await request(`/api/datve/phieu/${idTV}`)).status, 401);
  assert.equal((await request(`/api/datve/phieu/${idTV}`, { cookie: kh2.cookie })).status, 403);
  assert.equal((await request(`/api/datve/phieu/${idTV}`, { cookie: guestCookie })).status, 403);
  assert.equal((await request(`/api/datve/phieu/${idVL}`)).status, 401);
  assert.equal((await request(`/api/datve/phieu/${idVL}`, { cookie: kh1.cookie })).status, 403);
  assert.equal(
    (await request(`/api/datve/phieu/${idVL}`, {
      cookie: `cinemax.kh.phieu=${idVL}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
    })).status,
    403,
  );

  // DB & kho không thay đổi
  const check = runSql(`
    SET NOCOUNT ON;
    SELECT CONCAT(
      (SELECT COUNT(*) FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon IN (${phieuTV.phieuDat.maHoaDon}, ${phieuVL.phieuDat.maHoaDon})),
      '|',
      (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi})
    );
    GO
  `);
  assert.equal(check.trim(), '0|20');
});

test('đồng thời (Lost Update tồn kho): hai phiếu online cùng đặt 4 Pepsi từ tồn 5 thì chỉ một phiếu thành công', async () => {
  runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    UPDATE dbo.TON_KHO SET SoLuongTon = 5 WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi};
    GO
  `);

  try {
    const p1 = await readJson(
      await request('/api/datve/phieu', {
        cookie: kh1.cookie,
        body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A6')] },
      }),
      200,
    );
    const p2 = await readJson(
      await request('/api/datve/phieu', {
        cookie: kh2.cookie,
        body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A7')] },
      }),
      200,
    );

    const [r1, r2] = await Promise.all([
      request(`/api/datve/phieu/${p1.phieuDat.maDatVe}/dich-vu`, {
        cookie: kh1.cookie,
        body: { danhSachMon: [{ maSanPham: maPepsi, soLuong: 4 }] },
      }),
      request(`/api/datve/phieu/${p2.phieuDat.maDatVe}/dich-vu`, {
        cookie: kh2.cookie,
        body: { danhSachMon: [{ maSanPham: maPepsi, soLuong: 4 }] },
      }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const failed = r1.status === 409 ? await r1.json() : await r2.json();
    assert.equal(failed.maKetQua, 'KHONG_DU_TON');

    const tonCuoi = runSql(`
      SET NOCOUNT ON;
      SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi};
      GO
    `);
    assert.equal(Number(tonCuoi), 1);
  } finally {
    runSql(`
      SET ANSI_NULLS ON;
      SET QUOTED_IDENTIFIER ON;
      SET NOCOUNT ON;
      UPDATE dbo.TON_KHO SET SoLuongTon = 20 WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi};
      GO
    `);
  }
});

test('cô lập phạm vi: job dọn giữ chỗ online giữ nguyên phiếu Đã thanh toán và phiếu kênh Quầy có đơn món', async () => {
  const ghe = maGhe('A8');
  const kq = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaNV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01');
    DECLARE @GheQuay datve.DanhSachGheDat; INSERT INTO @GheQuay VALUES (${ghe});

    BEGIN TRANSACTION;
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Quầy', @MaKhachHang = NULL, @MaNhanVien = @MaNV,
        @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @GheQuay;

      DECLARE @MaDatQuay INT = (
        SELECT TOP (1) dv.MaDatVe FROM dbo.DAT_VE dv
        JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
        WHERE dv.KenhDat = N'Quầy' AND v.MaSuatChieu = ${maSuatMo} AND v.MaGhe = ${ghe}
        ORDER BY dv.MaDatVe DESC
      );
      DECLARE @MaHDQuay INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatQuay);

      DECLARE @Ct dv.ChiTietLapPhieuDichVu; INSERT INTO @Ct VALUES (${maPepsi}, NULL, 1);
      DECLARE @KqDV TABLE (MaDonHang INT NULL, MaKetQua VARCHAR(32) NOT NULL);
      INSERT INTO @KqDV EXEC dv.sp_TaoDonDichVu @MaCumRap = ${maCumRap}, @MaNhanVien = @MaNV, @MaKhachHang = NULL, @ChiTiet = @Ct;
      DECLARE @MaDonQuay INT = (SELECT MaDonHang FROM @KqDV);
      UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon = @MaHDQuay WHERE MaDonHang = @MaDonQuay;
      UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -5, @LucNay) WHERE MaDatVe = @MaDatQuay;

      DECLARE @sp INT = 0, @sg INT = 0;
      EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = @MaDatQuay,
        @SoPhieuDaXuLy = @sp OUTPUT, @SoGheDaTra = @sg OUTPUT, @TraVeResultSet = 0;

      DECLARE @Ton INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi});
      SELECT CONCAT('QUAY_ISOLATED:', @sp, '|', @sg, '|', dv.TrangThai, '|', dhdv.TrangThai, '|', @Ton)
      FROM dbo.DAT_VE dv
      JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaDonHang = @MaDonQuay
      WHERE dv.MaDatVe = @MaDatQuay;
    ROLLBACK TRANSACTION;

    BEGIN TRANSACTION;
      DECLARE @GhePaid datve.DanhSachGheDat; INSERT INTO @GhePaid VALUES (${ghe});
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Online', @MaKhachHang = ${kh2.maKhachHang},
        @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @GhePaid;
      DECLARE @MaDatPaid INT = (
        SELECT TOP (1) dv.MaDatVe FROM dbo.DAT_VE dv
        JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
        WHERE dv.KenhDat = N'Online' AND v.MaSuatChieu = ${maSuatMo} AND v.MaGhe = ${ghe}
        ORDER BY dv.MaDatVe DESC
      );
      DECLARE @MaHDPaid INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatPaid);
      INSERT INTO dbo.DON_HANG_DICH_VU (MaHoaDon, MaCumRap, MaKhachHang, MaNhanVien, ThoiGianDat, TongTien, TrangThai)
      VALUES (@MaHDPaid, ${maCumRap}, ${kh2.maKhachHang}, NULL, @LucNay, 35000, N'Đã thanh toán');
      UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán', ThoiGianHetHan = DATEADD(MINUTE, -5, @LucNay) WHERE MaDatVe = @MaDatPaid;
      UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán', NgayXuat = @LucNay WHERE MaHoaDon = @MaHDPaid;

      DECLARE @spP INT = 0, @sgP INT = 0;
      EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = @MaDatPaid,
        @SoPhieuDaXuLy = @spP OUTPUT, @SoGheDaTra = @sgP OUTPUT, @TraVeResultSet = 0;

      SELECT CONCAT('PAID_ISOLATED:', @spP, '|', @sgP, '|', dv.TrangThai, '|', hd.TrangThai, '|', dhdv.TrangThai)
      FROM dbo.DAT_VE dv
      JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
      JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaHoaDon = dv.MaHoaDon
      WHERE dv.MaDatVe = @MaDatPaid;
    ROLLBACK TRANSACTION;
    GO
  `);
  assert.ok(kq.includes('QUAY_ISOLATED:0|0|Đang giữ chỗ|Chờ thanh toán|19'), kq);
  assert.ok(kq.includes('PAID_ISOLATED:0|0|Đã thanh toán|Đã thanh toán|Đã thanh toán'), kq);
});


registerConcessionRegressions(() => ({ maSuatMo, maCumRap, maPepsi, kh1, kh2 }));

const sqlSettings = 'SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;';

after(() => {
  if (!maSuatMo) return;
  runSql(`${sqlSettings}
    UPDATE d SET ThoiGianHetHan = DATEADD(MINUTE, -1, SYSDATETIME()) FROM dbo.DAT_VE d
    WHERE d.KenhDat = N'Online' AND d.TrangThai = N'Đang giữ chỗ'
      AND EXISTS (SELECT 1 FROM dbo.VE v WHERE v.MaDatVe = d.MaDatVe AND v.MaSuatChieu = ${maSuatMo});
    EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo};`);
});

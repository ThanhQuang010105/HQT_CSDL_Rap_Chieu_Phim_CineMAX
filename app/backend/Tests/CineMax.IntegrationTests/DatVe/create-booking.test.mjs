import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

async function loginCustomer(tenDangNhap, matKhau = 'CineMax@123') {
  const response = await request('/api/auth/khach-hang/login', {
    body: { tenDangNhap, matKhau },
  });
  const session = await readJson(response, 200);
  const setCookie = response.headers.getSetCookie();
  assert.ok(setCookie.length, 'Đăng nhập khách hàng phải cấp cookie phiên');
  const cookie = setCookie.map((value) => value.split(';', 1)[0]).join('; ');
  const me = await readJson(await request('/api/auth/khach-hang/me', { cookie }), 200);
  assert.equal(me.maKhachHang, session.maKhachHang);
  assert.equal(me.tenDangNhap, tenDangNhap);
  return { ...session, cookie };
}

let maSuatMo;
let maSuatDong;
let kh1;
let kh2;
let khLimit;
let gheTheoTen;

before(async () => {
  const ids = runSql(readFileSync(new URL('./create-booking.fixture.sql', import.meta.url)));
  [maSuatMo, maSuatDong] = ids.split(/\r?\n/).filter(Boolean).map(Number);
  assert.ok(maSuatMo > 0 && maSuatDong > 0 && maSuatMo !== maSuatDong);

  [kh1, kh2, khLimit] = await Promise.all([
    loginCustomer('ci.kh.01'),
    loginCustomer('ci.kh.02'),
    loginCustomer('ci.kh.limit'),
  ]);

  const soDo = await readJson(await request(`/api/datve/suat-chieu/${maSuatMo}/so-do-ghe`), 200);
  assert.equal(soDo.maKetQua, 'OK');
  assert.equal(soDo.dangMoBan, true);
  gheTheoTen = new Map(soDo.danhSachGhe.map((g) => [g.maGheHienThi, g]));
});

function maGhe(ten) {
  const ghe = gheTheoTen.get(ten);
  assert.ok(ghe, `Không tìm thấy ghế ${ten}`);
  return ghe.maGhe;
}

test('xác thực khách hàng dùng cookie riêng và tách biệt với phiên nhân viên', async () => {
  assert.equal((await request('/api/auth/khach-hang/me')).status, 401);
  assert.equal((await request('/api/datve/the-uu-dai')).status, 401);

  const saiMK = await request('/api/auth/khach-hang/login', {
    body: { tenDangNhap: 'ci.kh.01', matKhau: 'SaiMatKhau' },
  });
  assert.equal(saiMK.status, 401);

  const biKhoa = await request('/api/auth/khach-hang/login', {
    body: { tenDangNhap: 'kh.khoa03', matKhau: 'CineMax@123' },
  });
  assert.equal(biKhoa.status, 403);

  // Cookie khách hàng không được truy cập phiên nhân viên.
  assert.equal((await request('/api/auth/me', { cookie: kh1.cookie })).status, 401);
});

test('lập phiếu đặt ghế Thường/VIP/Đôi kèm thẻ ưu đãi 15% tính đúng giá PA2 và TienThucTra', async () => {
  const theUuDai = await readJson(await request('/api/datve/the-uu-dai', { cookie: kh1.cookie }), 200);
  assert.equal(theUuDai.length, 1);
  assert.equal(theUuDai[0].tyLeGiam, 0.15);

  const res = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh1.cookie,
      body: {
        maSuatChieu: maSuatMo,
        danhSachMaGhe: [maGhe('A1'), maGhe('B1'), maGhe('C1')],
        maThe: theUuDai[0].maThe,
      },
    }),
    200,
  );

  assert.equal(res.maKetQua, 'OK');
  const phieu = res.phieuDat;
  assert.equal(phieu.trangThaiPhieu, 'Đang giữ chỗ');
  assert.equal(phieu.trangThaiHoaDon, 'Chờ thanh toán');
  assert.equal(phieu.tongTienGoc, 340000);
  assert.equal(phieu.tongGiam, 51000);
  assert.equal(phieu.tongThanhToan, 289000);
  assert.ok(phieu.soGiayConLai > 0 && phieu.soGiayConLai <= 600);
  assert.deepEqual(
    phieu.danhSachVe.map((v) => [v.maGheHienThi, v.giaVeApDung, v.tienThucTra]),
    [
      ['A1', 80000, 68000],
      ['B1', 100000, 85000],
      ['C1', 160000, 136000],
    ],
  );

  // Chủ phiếu xem được chi tiết; khách khác bị 403.
  const chiTiet = await readJson(await request(`/api/datve/phieu/${phieu.maDatVe}`, { cookie: kh1.cookie }), 200);
  assert.equal(chiTiet.maDatVe, phieu.maDatVe);
  assert.equal((await request(`/api/datve/phieu/${phieu.maDatVe}`, { cookie: kh2.cookie })).status, 403);
});

test('từ chối ghế bảo trì và suất chiếu đã qua mốc đóng bán 15 phút', async () => {
  const baoTri = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A12')] },
    }),
    409,
  );
  assert.equal(baoTri.maKetQua, 'GHE_BAO_TRI');
  assert.deepEqual(baoTri.cacGheTrung, ['A12']);

  const dongBan = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatDong, danhSachMaGhe: [maGhe('A2')] },
    }),
    409,
  );
  assert.equal(dongBan.maKetQua, 'SUAT_DA_DONG_BAN');
});

test('khách vãng lai đặt online tạo dòng KHACH_HANG có TenDangNhap NULL và không mượn email thành viên', async () => {
  const trungEmail = await readJson(
    await request('/api/datve/phieu', {
      body: {
        maSuatChieu: maSuatMo,
        danhSachMaGhe: [maGhe('B2')],
        hoTenKhachVangLai: 'Vãng Lai Trùng Email',
        dienThoaiKhachVangLai: '0977111222',
        emailKhachVangLai: 'ci.kh.01@cinemax.test',
      },
    }),
    409,
  );
  assert.equal(trungEmail.maKetQua, 'EMAIL_DA_CO_TAI_KHOAN');

  const ok = await readJson(
    await request('/api/datve/phieu', {
      body: {
        maSuatChieu: maSuatMo,
        danhSachMaGhe: [maGhe('B2')],
        hoTenKhachVangLai: 'Khách Vãng Lai CI',
        dienThoaiKhachVangLai: '0977111222',
        emailKhachVangLai: 'vanglai.ci@cinemax.test',
      },
    }),
    200,
  );
  assert.equal(ok.phieuDat.tongThanhToan, 100000);
  const taiKhoan = runSql(`
    SET NOCOUNT ON;
    SELECT CASE WHEN TenDangNhap IS NULL AND MatKhauMaHoa IS NULL THEN 'NULL_OK' ELSE 'INVALID' END
    FROM dbo.KHACH_HANG WHERE MaKhachHang = ${ok.phieuDat.maKhachHang};
    GO
  `);
  assert.equal(taiKhoan, 'NULL_OK');
});

test('đồng thời (Lost Update ghế): hai khách cùng giữ một ghế thì chỉ một người thành công', async () => {
  const gheTranhChap = maGhe('A2');
  const [r1, r2] = await Promise.all([
    request('/api/datve/phieu', {
      cookie: kh1.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheTranhChap] },
    }),
    request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheTranhChap] },
    }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  const thatBai = r1.status === 409 ? await r1.json() : await r2.json();
  assert.equal(thatBai.maKetQua, 'GHE_DA_CO_NGUOI');
  assert.deepEqual(thatBai.cacGheTrung, ['A2']);

  const soVeHieuLuc = Number(
    runSql(`
      SET NOCOUNT ON;
      SELECT COUNT(*) FROM dbo.VE
      WHERE MaSuatChieu = ${maSuatMo} AND MaGhe = ${gheTranhChap}
        AND TrangThai IN (N'Chưa xuất', N'Đã xuất');
      GO
    `),
  );
  assert.equal(soVeHieuLuc, 1);
});

test('đồng thời (Phantom Read 6 vé/ngày): tài khoản đã có 5 vé gửi 2 yêu cầu song song thì chỉ 1 yêu cầu đạt 6 vé', async () => {
  // Đặt trước 5 vé (gồm 1 ghế Đôi C2 để xác nhận 1 ghế Đôi tính 1 vé).
  const dot1 = await readJson(
    await request('/api/datve/phieu', {
      cookie: khLimit.cookie,
      body: {
        maSuatChieu: maSuatMo,
        danhSachMaGhe: [maGhe('A3'), maGhe('A4'), maGhe('A5'), maGhe('A6'), maGhe('C2')],
      },
    }),
    200,
  );
  assert.equal(dot1.phieuDat.danhSachVe.length, 5);

  const [r1, r2] = await Promise.all([
    request('/api/datve/phieu', {
      cookie: khLimit.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A7')] },
    }),
    request('/api/datve/phieu', {
      cookie: khLimit.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [maGhe('A8')] },
    }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  const vuotHanMuc = r1.status === 409 ? await r1.json() : await r2.json();
  assert.equal(vuotHanMuc.maKetQua, 'VUOT_HAN_MUC_VE');
  assert.equal(vuotHanMuc.soVeDaDatHomNay, 6);
  assert.equal(vuotHanMuc.veToiDaMoiNgay, 6);

  const tongVeTrongDb = Number(
    runSql(`
      SET NOCOUNT ON;
      SELECT COUNT(*)
      FROM dbo.DAT_VE dv
      JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
      WHERE dv.MaKhachHang = ${khLimit.maKhachHang}
        AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất');
      GO
    `),
  );
  assert.equal(tongVeTrongDb, 6);
});

test('hỗ trợ kênh Quầy (TV3) và savepoint giao tác lồng nhau không làm hỏng @@TRANCOUNT ngoài', async () => {
  const gheQuay = maGhe('B3');
  const gheBaoTri = maGhe('A12');
  const kq = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    GO
    SET NOCOUNT ON;
    DECLARE @MaNV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01');
    DECLARE @LoiGhe datve.DanhSachGheDat; INSERT INTO @LoiGhe VALUES (${gheBaoTri});
    DECLARE @GheOK datve.DanhSachGheDat;  INSERT INTO @GheOK VALUES (${gheQuay});
    BEGIN TRANSACTION;
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Quầy', @MaKhachHang = NULL, @MaNhanVien = @MaNV,
          @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @LoiGhe;
      DECLARE @tc1 INT = @@TRANCOUNT;
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Quầy', @MaKhachHang = NULL, @MaNhanVien = @MaNV,
          @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @GheOK;
      DECLARE @tc2 INT = @@TRANCOUNT;
    ROLLBACK TRANSACTION;
    DECLARE @tt TINYINT = (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = ${maSuatMo} AND MaGhe = ${gheQuay});
    SELECT CONCAT('CHECK:', @tc1, '|', @tc2, '|', @tt);
    GO
  `);
  assert.ok(kq.includes('CHECK:1|1|0'), kq);
});

test('khách vãng lai giữ ghế ở Bước 1 và chỉ đúng phiên tạo phiếu mới cập nhật được thông tin Bước 3', async () => {
  const ghe = maGhe('B4');
  const giuNgayRes = await request('/api/datve/phieu', {
    body: { maSuatChieu: maSuatMo, danhSachMaGhe: [ghe] },
  });
  const guestCookies = giuNgayRes.headers.getSetCookie().map((value) => value.split(';', 1)[0]);
  const guestHoldCookie = guestCookies.find((c) => c.startsWith('cinemax.kh.phieu='));
  assert.ok(guestHoldCookie, 'Lập phiếu khách vãng lai phải cấp cookie phiên cinemax.kh.phieu');

  const giuNgay = await readJson(giuNgayRes, 200);
  assert.equal(giuNgay.maKetQua, 'OK');
  assert.equal(giuNgay.phieuDat.maKhachHang, null);
  assert.equal(giuNgay.phieuDat.trangThaiPhieu, 'Đang giữ chỗ');
  assert.ok(giuNgay.phieuDat.soGiayConLai > 0 && giuNgay.phieuDat.soGiayConLai <= 600);

  const maDatVe = giuNgay.phieuDat.maDatVe;
  const payloadGiaMao = {
    hoTenKhachVangLai: 'Người Khác Ghi Đè',
    dienThoaiKhachVangLai: '0909999888',
    emailKhachVangLai: 'attacker@example.com',
  };

  // Phiên khác không có cookie -> 403
  const khongCookie = await readJson(
    await request(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
      method: 'PUT',
      body: payloadGiaMao,
    }),
    403,
  );
  assert.equal(khongCookie.maKetQua, 'KHONG_CO_QUYEN');

  // Phiên giả mạo token sai cho đúng maDatVe -> 403
  const tokenSai = await readJson(
    await request(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
      method: 'PUT',
      cookie: `cinemax.kh.phieu=${maDatVe}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
      body: payloadGiaMao,
    }),
    403,
  );
  assert.equal(tokenSai.maKetQua, 'KHONG_CO_QUYEN');

  // Phiên thành viên khác (chỉ có cookie cinemax.kh) -> 403
  const phienThanhVienKhac = await readJson(
    await request(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
      method: 'PUT',
      cookie: kh1.cookie,
      body: payloadGiaMao,
    }),
    403,
  );
  assert.equal(phienThanhVienKhac.maKetQua, 'KHONG_CO_QUYEN');

  // Xác nhận DB chưa bị ghi đè
  const chuPhieuTruoc = runSql(`
    SET NOCOUNT ON;
    SELECT ISNULL(CAST(MaKhachHang AS VARCHAR(20)), 'NULL') FROM dbo.DAT_VE WHERE MaDatVe = ${maDatVe};
    GO
  `);
  assert.equal(chuPhieuTruoc.trim(), 'NULL');

  // Chính phiên đã tạo phiếu (có đúng cookie cinemax.kh.phieu) -> 200 OK
  const ganKhach = await readJson(
    await request(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
      method: 'PUT',
      cookie: guestHoldCookie,
      body: {
        hoTenKhachVangLai: 'Lê Vãng Lai Bước 3',
        dienThoaiKhachVangLai: '0908123456',
        emailKhachVangLai: 'buoc3.vanglai@example.com',
      },
    }),
    200,
  );

  assert.equal(ganKhach.maKetQua, 'OK');
  assert.ok(ganKhach.phieuDat.maKhachHang > 0);
  assert.equal(ganKhach.phieuDat.tenKhachHang, 'Lê Vãng Lai Bước 3');
  assert.equal(ganKhach.phieuDat.dienThoai, '0908123456');

  // Không cho khách vãng lai khác SĐT mượn lại email đã thuộc khách vãng lai trên
  const trungEmailVangLai = await readJson(
    await request('/api/datve/phieu', {
      body: {
        maSuatChieu: maSuatMo,
        danhSachMaGhe: [maGhe('C2')],
        hoTenKhachVangLai: 'Khách Khác SĐT',
        dienThoaiKhachVangLai: '0908654321',
        emailKhachVangLai: 'buoc3.vanglai@example.com',
      },
    }),
    409,
  );
  assert.equal(trungEmailVangLai.maKetQua, 'EMAIL_DA_DUOC_SU_DUNG');
});

test('phiếu giữ chỗ hết hạn tự giải phóng phiếu, hóa đơn, vé và trả ghế về Trống để khách khác đặt lại', async () => {
  const gheQuaSoDo = maGhe('A10');
  const gheDatTrucTiep = maGhe('A11');

  // Kịch bản 1: Phiếu hết hạn -> đọc sơ đồ ghế thấy ghế Trống (0) và khách khác đặt lại thành công.
  const phieuCu1 = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh1.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheQuaSoDo] },
    }),
    200,
  );
  const maDatVe1 = phieuCu1.phieuDat.maDatVe;

  runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    UPDATE dbo.DAT_VE
    SET ThoiGianHetHan = DATEADD(MINUTE, -2, CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time'))
    WHERE MaDatVe = ${maDatVe1};
    GO
  `);

  const soDoSauHetHan = await readJson(await request(`/api/datve/suat-chieu/${maSuatMo}/so-do-ghe`), 200);
  const trangThaiB5 = soDoSauHetHan.danhSachGhe.find((g) => g.maGhe === gheQuaSoDo)?.trangThaiGhe;
  assert.equal(trangThaiB5, 0, 'Ghế thuộc phiếu hết hạn phải trở về trạng thái Trống (0)');

  const chiTietCu1 = await readJson(
    await request(`/api/datve/phieu/${maDatVe1}`, { cookie: kh1.cookie }),
    200,
  );
  assert.equal(chiTietCu1.trangThaiPhieu, 'Hết hạn');
  assert.equal(chiTietCu1.trangThaiHoaDon, 'Đã hủy');
  assert.equal(chiTietCu1.soGiayConLai, 0);
  assert.equal(chiTietCu1.danhSachVe[0].trangThai, 'Đã hủy');

  const phieuMoi1 = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheQuaSoDo] },
    }),
    200,
  );
  assert.equal(phieuMoi1.maKetQua, 'OK');
  assert.equal(phieuMoi1.phieuDat.maKhachHang, kh2.maKhachHang);
  assert.equal(phieuMoi1.phieuDat.danhSachVe[0].maGhe, gheQuaSoDo);

  // Kịch bản 2: Khách khác đặt lại trực tiếp ghế vừa hết hạn (không gọi đọc sơ đồ trước).
  const phieuCu2 = await readJson(
    await request('/api/datve/phieu', {
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheDatTrucTiep] },
    }),
    200,
  );
  const maDatVe2 = phieuCu2.phieuDat.maDatVe;

  runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    UPDATE dbo.DAT_VE
    SET ThoiGianHetHan = DATEADD(MINUTE, -2, CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time'))
    WHERE MaDatVe = ${maDatVe2};
    GO
  `);

  const phieuMoi2 = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheDatTrucTiep] },
    }),
    200,
  );
  assert.equal(phieuMoi2.maKetQua, 'OK');
  assert.equal(phieuMoi2.phieuDat.maKhachHang, kh2.maKhachHang);

  const trangThaiDb2 = runSql(`
    SET NOCOUNT ON;
    SELECT CONCAT(dv.TrangThai, '|', hd.TrangThai, '|', v.TrangThai, '|', ttg.TrangThaiGhe)
    FROM dbo.DAT_VE dv
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
    JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = v.MaSuatChieu AND ttg.MaGhe = v.MaGhe
    WHERE dv.MaDatVe = ${maDatVe2};
    GO
  `);
  assert.equal(trangThaiDb2.trim(), 'Hết hạn|Đã hủy|Đã hủy|1');

  // Kịch bản 3: datve.sp_DonDepGiuChoHetHan KHÔNG được chạm vào phiếu kênh Quầy (TV3 tự xử lý).
  const gheQuay = maGhe('B3');
  const kqQuay = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    DECLARE @MaNV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01');
    DECLARE @GheQuay datve.DanhSachGheDat; INSERT INTO @GheQuay VALUES (${gheQuay});
    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    BEGIN TRANSACTION;
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Quầy', @MaKhachHang = NULL, @MaNhanVien = @MaNV,
          @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @GheQuay;
      DECLARE @MaDatQuay INT = (
          SELECT TOP (1) dv.MaDatVe
          FROM dbo.DAT_VE dv
          JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
          WHERE dv.KenhDat = N'Quầy' AND v.MaSuatChieu = ${maSuatMo} AND v.MaGhe = ${gheQuay}
          ORDER BY dv.MaDatVe DESC
      );
      UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -5, @LucNay) WHERE MaDatVe = @MaDatQuay;
      DECLARE @SoPhieu INT = 0, @SoGhe INT = 0;
      EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = @MaDatQuay,
          @SoPhieuDaXuLy = @SoPhieu OUTPUT, @SoGheDaTra = @SoGhe OUTPUT, @TraVeResultSet = 0;
      SELECT CONCAT('QUAY:', @SoPhieu, '|', @SoGhe, '|', dv.TrangThai, '|', ttg.TrangThaiGhe)
      FROM dbo.DAT_VE dv
      JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = ${maSuatMo} AND ttg.MaGhe = ${gheQuay}
      WHERE dv.MaDatVe = @MaDatQuay;
    ROLLBACK TRANSACTION;
    GO
  `);
  assert.ok(kqQuay.includes('QUAY:0|0|Đang giữ chỗ|1'), kqQuay);
});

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
  const guestHoldCookie = guestCookies.find((c) => /^cinemax\.kh\.phieu\.\d+=/.test(c));
  assert.ok(guestHoldCookie, 'Lập phiếu khách vãng lai phải cấp cookie phiên cinemax.kh.phieu');

  const giuNgay = await readJson(giuNgayRes, 200);
  assert.equal(giuNgay.maKetQua, 'OK');
  assert.equal(giuNgay.phieuDat.maKhachHang, null);
  assert.equal(giuNgay.phieuDat.trangThaiHoaDon, 'Chờ thanh toán');
  assert.equal(giuNgay.phieuDat.trangThaiPhieu, 'Đang giữ chỗ');
  assert.ok(giuNgay.phieuDat.soGiayConLai > 0 && giuNgay.phieuDat.soGiayConLai <= 600);

  const maDatVe = giuNgay.phieuDat.maDatVe;
  const payloadGiaMao = {
    hoTenKhachVangLai: 'Người Khác Ghi Đè',
    dienThoaiKhachVangLai: '0909999888',
    emailKhachVangLai: 'attacker@example.com',
  };

  const beforeSave = await request(`/api/datve/phieu/${maDatVe}/thanh-toan`, {
    cookie: guestHoldCookie, body: { phuongThuc: 'QR', maYeuCau: 'CI-GUEST-BEFORE-SAVE' },
  });
  assert.equal((await readJson(beforeSave, 409)).maKetQua, 'CHUA_LUU_THONG_TIN_KHACH');
  const invalid = await request(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
    method: 'PUT', cookie: guestHoldCookie, body: { ...payloadGiaMao, dienThoaiKhachVangLai: '09099998888' },
  });
  assert.equal((await readJson(invalid, 400)).maKetQua, 'THONG_TIN_KHACH_KHONG_HOP_LE');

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

  // Cookie vãng lai cũ không cho phép phiên đang đăng nhập sửa phiếu vãng lai.
  const mixedSession = await request(`/api/datve/phieu/${maDatVe}/khach-vang-lai`, {
    cookie: kh1.cookie + '; ' + guestHoldCookie, method: 'PUT', body: payloadGiaMao,
  });
  assert.equal(mixedSession.status, 403);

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
  assert.equal(ganKhach.phieuDat.thoiGianHetHan, giuNgay.phieuDat.thoiGianHetHan);
  const traPhieu = runSql(`
    SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    SELECT CONCAT(kh.HoTen, '|', kh.DienThoai, '|', d.KenhDat, '|', d.TrangThai, '|', h.TrangThai, '|',
      (SELECT COUNT(*) FROM dbo.THANH_TOAN t WHERE t.MaHoaDon = d.MaHoaDon), '|',
      (SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon = d.MaHoaDon))
    FROM dbo.DAT_VE d JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = d.MaKhachHang
    JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    WHERE d.MaDatVe = ${maDatVe};`);
  assert.equal(traPhieu, 'Lê Vãng Lai Bước 3|0908123456|Online|Đang giữ chỗ|Chờ thanh toán|0|0');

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

test('phiếu giữ chỗ online có đơn món kèm (món lẻ + combo) hết hạn sẽ hủy đồng bộ vé, hóa đơn, đơn món và hoàn kho đúng 1 lần', async () => {
  const gheKemMon = maGhe('A9');
  const gheKiemTraBaoVe = maGhe('B3');

  // 1. Khởi tạo món lẻ + combo + tồn kho riêng tại cụm rạp CI DatVe để không ảnh hưởng dữ liệu TV4.
  const idsDichVu = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;

    DECLARE @MaCumRap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI DatVe');

    IF NOT EXISTS (SELECT 1 FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI Pepsi DatVe')
      INSERT INTO dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia, TrangThai)
      VALUES (N'CI Pepsi DatVe', N'Nước', N'Ly', 35000, N'Đang bán');

    IF NOT EXISTS (SELECT 1 FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI Bắp DatVe')
      INSERT INTO dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia, TrangThai)
      VALUES (N'CI Bắp DatVe', N'Bắp', N'Hộp', 55000, N'Đang bán');

    DECLARE @MaPepsi INT = (SELECT MIN(MaSanPham) FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI Pepsi DatVe');
    DECLARE @MaBap INT = (SELECT MIN(MaSanPham) FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI Bắp DatVe');

    IF NOT EXISTS (SELECT 1 FROM dbo.COMBO WHERE TenCombo = N'CI Combo DatVe')
      INSERT INTO dbo.COMBO (TenCombo, GiaCombo, MoTa, TrangThai)
      VALUES (N'CI Combo DatVe', 80000, N'Combo CI kiểm thử hoàn kho hết hạn online', N'Đang bán');

    DECLARE @MaCombo INT = (SELECT MIN(MaCombo) FROM dbo.COMBO WHERE TenCombo = N'CI Combo DatVe');

    DELETE FROM dbo.CHI_TIET_COMBO WHERE MaCombo = @MaCombo;
    INSERT INTO dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong)
    VALUES (@MaCombo, @MaPepsi, 2), (@MaCombo, @MaBap, 1);

    MERGE dbo.TON_KHO AS t
    USING (VALUES (@MaPepsi, @MaCumRap, 20), (@MaBap, @MaCumRap, 15)) AS s(MaSanPham, MaCumRap, Ton)
      ON t.MaSanPham = s.MaSanPham AND t.MaCumRap = s.MaCumRap
    WHEN MATCHED THEN UPDATE SET SoLuongTon = s.Ton
    WHEN NOT MATCHED THEN INSERT (MaSanPham, MaCumRap, SoLuongTon, MucTonToiThieu) VALUES (s.MaSanPham, s.MaCumRap, s.Ton, 5);

    SELECT CONCAT(@MaCumRap, '|', @MaPepsi, '|', @MaBap, '|', @MaCombo);
    GO
  `);
  const [maCumRap, maPepsi, maBap, maCombo] = idsDichVu.trim().split('|').map(Number);
  assert.ok(maCumRap > 0 && maPepsi > 0 && maBap > 0 && maCombo > 0, idsDichVu);

  // 2. Khách vãng lai lập phiếu giữ ghế A9, sau đó gắn đơn dịch vụ (1 Pepsi lẻ + 1 Combo = 3 Pepsi, 1 Bắp).
  const phieuOnline = await readJson(
    await request('/api/datve/phieu', {
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheKemMon] },
    }),
    200,
  );
  const maDatVe = phieuOnline.phieuDat.maDatVe;
  const maHoaDon = phieuOnline.phieuDat.maHoaDon;

  const kqGanMon = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;

    DECLARE @ChiTiet dv.ChiTietLapPhieuDichVu;
    INSERT INTO @ChiTiet (MaSanPham, MaCombo, SoLuong)
    VALUES (${maPepsi}, NULL, 1), (NULL, ${maCombo}, 1);

    DECLARE @KqDV TABLE (MaDonHang INT NULL, MaKetQua VARCHAR(32) NOT NULL);
    INSERT INTO @KqDV EXEC dv.sp_TaoDonDichVu
      @MaCumRap = ${maCumRap},
      @MaNhanVien = NULL,
      @MaKhachHang = NULL,
      @ChiTiet = @ChiTiet;

    DECLARE @MaDonHang INT = (SELECT MaDonHang FROM @KqDV);
    DECLARE @TienMon DECIMAL(18,2) = (SELECT TongTien FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang = @MaDonHang);

    UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon = ${maHoaDon} WHERE MaDonHang = @MaDonHang;
    UPDATE dbo.HOA_DON
    SET TongTienGoc = TongTienGoc + @TienMon,
        TongThanhToan = TongThanhToan + @TienMon
    WHERE MaHoaDon = ${maHoaDon};

    -- Đổi công thức combo sau khi đặt để xác nhận hoàn kho dựa trên BIEN_DONG_KHO thực trừ, không dựa công thức mới.
    UPDATE dbo.CHI_TIET_COMBO SET SoLuong = 5 WHERE MaCombo = ${maCombo} AND MaSanPham = ${maPepsi};

    -- Đẩy thời gian hết hạn về quá khứ.
    UPDATE dbo.DAT_VE
    SET ThoiGianHetHan = DATEADD(MINUTE, -2, CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time'))
    WHERE MaDatVe = ${maDatVe};

    DECLARE @TonPepsiTru INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi});
    DECLARE @TonBapTru INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maBap});
    SELECT CONCAT('GAN_MON:', (SELECT MaKetQua FROM @KqDV), '|', @MaDonHang, '|', @TonPepsiTru, '|', @TonBapTru);
    GO
  `);
  const ganMonMatch = kqGanMon.match(/GAN_MON:OK\|(\d+)\|17\|14/);
  assert.ok(ganMonMatch, `Tạo & gắn đơn món phải trừ đúng 3 Pepsi và 1 Bắp: ${kqGanMon}`);
  const maDonHang = Number(ganMonMatch[1]);

  // 3. Chạy dọn dẹp hết hạn 2 lần liên tiếp để chứng minh hoàn kho & hủy đồng bộ đúng 1 lần (idempotent).
  const kqDonDep = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;

    DECLARE @p1 INT = 0, @g1 INT = 0, @p2 INT = 0, @g2 INT = 0;
    EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = ${maDatVe},
      @SoPhieuDaXuLy = @p1 OUTPUT, @SoGheDaTra = @g1 OUTPUT, @TraVeResultSet = 0;
    EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = ${maDatVe},
      @SoPhieuDaXuLy = @p2 OUTPUT, @SoGheDaTra = @g2 OUTPUT, @TraVeResultSet = 0;

    DECLARE @TonPepsiSau INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi});
    DECLARE @TonBapSau INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maBap});
    DECLARE @SoToken INT = (SELECT COUNT(*) FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe = ${maDatVe});
    DECLARE @SoDongHoan INT = (
      SELECT COUNT(*)
      FROM dbo.BIEN_DONG_KHO b
      JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet = b.MaChiTiet
      WHERE c.MaDonHang = ${maDonHang} AND b.LoaiBienDong = N'Hoàn trả' AND b.MaNhanVien IS NULL
    );
    DECLARE @ChenhLechKho BIGINT = (
      SELECT ISNULL(SUM(CASE WHEN b.LoaiBienDong = N'Bán' THEN CONVERT(BIGINT, b.SoLuong)
                             ELSE -CONVERT(BIGINT, b.SoLuong) END), -1)
      FROM dbo.BIEN_DONG_KHO b
      JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet = b.MaChiTiet
      WHERE c.MaDonHang = ${maDonHang} AND b.LoaiBienDong IN (N'Bán', N'Hoàn trả')
    );

    SELECT CONCAT(
      'CLEAN:', @p1, '|', @g1, '|', @p2, '|', @g2, '|',
      dv.TrangThai, '|', hd.TrangThai, '|', v.TrangThai, '|', ttg.TrangThaiGhe, '|', dhdv.TrangThai, '|',
      @TonPepsiSau, '|', @TonBapSau, '|', @SoToken, '|', @SoDongHoan, '|', @ChenhLechKho
    )
    FROM dbo.DAT_VE dv
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
    JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = v.MaSuatChieu AND ttg.MaGhe = v.MaGhe
    JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaDonHang = ${maDonHang}
    WHERE dv.MaDatVe = ${maDatVe};
    GO
  `);
  assert.ok(
    kqDonDep.includes('CLEAN:1|1|0|0|Hết hạn|Đã hủy|Đã hủy|0|Đã hủy|20|15|0|3|0'),
    `Kết quả dọn dẹp hết hạn kèm món không khớp: ${kqDonDep}`,
  );

  // Khách khác đặt lại được đúng ghế A9 vừa giải phóng.
  const datLai = await readJson(
    await request('/api/datve/phieu', {
      cookie: kh2.cookie,
      body: { maSuatChieu: maSuatMo, danhSachMaGhe: [gheKemMon] },
    }),
    200,
  );
  assert.equal(datLai.maKetQua, 'OK');
  assert.equal(datLai.phieuDat.danhSachVe[0].maGhe, gheKemMon);

  // 4. Bảo vệ 2 kịch bản biên: (a) đơn món đã thanh toán không bị tự hủy; (b) trả ghế thất bại phải hoàn tác cả kho.
  const kqBien = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @Ghe datve.DanhSachGheDat; INSERT INTO @Ghe VALUES (${gheKiemTraBaoVe});

    -- (a) Đơn món đang ở trạng thái Đã thanh toán -> không được hủy hóa đơn/phiếu.
    BEGIN TRANSACTION;
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Online', @MaKhachHang = ${kh1.maKhachHang},
        @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @Ghe;
      DECLARE @MaDat1 INT = (
        SELECT TOP (1) dv.MaDatVe FROM dbo.DAT_VE dv
        JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
        WHERE v.MaSuatChieu = ${maSuatMo} AND v.MaGhe = ${gheKiemTraBaoVe} AND v.TrangThai = N'Chưa xuất'
        ORDER BY dv.MaDatVe DESC
      );
      DECLARE @MaHD1 INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDat1);
      INSERT INTO dbo.DON_HANG_DICH_VU (MaHoaDon, MaCumRap, MaKhachHang, MaNhanVien, ThoiGianDat, TongTien, TrangThai)
      VALUES (@MaHD1, ${maCumRap}, ${kh1.maKhachHang}, NULL, @LucNay, 35000, N'Đã thanh toán');
      UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -5, @LucNay) WHERE MaDatVe = @MaDat1;

      DECLARE @spA INT = 0, @sgA INT = 0;
      EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = @MaDat1,
        @SoPhieuDaXuLy = @spA OUTPUT, @SoGheDaTra = @sgA OUTPUT, @TraVeResultSet = 0;

      SELECT CONCAT('PAID_GUARD:', @spA, '|', @sgA, '|', dv.TrangThai, '|', hd.TrangThai, '|', dhdv.TrangThai, '|', ttg.TrangThaiGhe)
      FROM dbo.DAT_VE dv
      JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
      JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaHoaDon = dv.MaHoaDon
      JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = ${maSuatMo} AND ttg.MaGhe = ${gheKiemTraBaoVe}
      WHERE dv.MaDatVe = @MaDat1;
    ROLLBACK TRANSACTION;

    -- (b) Giả lập trả ghế thất bại (ghế không ở trạng thái 1) -> phải rollback savepoint, không hoàn kho và giữ nguyên đơn món.
    BEGIN TRANSACTION;
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Online', @MaKhachHang = ${kh1.maKhachHang},
        @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @Ghe;
      DECLARE @MaDat2 INT = (
        SELECT TOP (1) dv.MaDatVe FROM dbo.DAT_VE dv
        JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
        WHERE v.MaSuatChieu = ${maSuatMo} AND v.MaGhe = ${gheKiemTraBaoVe} AND v.TrangThai = N'Chưa xuất'
        ORDER BY dv.MaDatVe DESC
      );
      DECLARE @MaHD2 INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDat2);

      DECLARE @Ct2 dv.ChiTietLapPhieuDichVu;
      INSERT INTO @Ct2 (MaSanPham, MaCombo, SoLuong) VALUES (${maPepsi}, NULL, 1);
      DECLARE @Kq2 TABLE (MaDonHang INT NULL, MaKetQua VARCHAR(32) NOT NULL);
      INSERT INTO @Kq2 EXEC dv.sp_TaoDonDichVu @MaCumRap = ${maCumRap}, @MaNhanVien = NULL, @MaKhachHang = ${kh1.maKhachHang}, @ChiTiet = @Ct2;
      DECLARE @MaDon2 INT = (SELECT MaDonHang FROM @Kq2);
      UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon = @MaHD2 WHERE MaDonHang = @MaDon2;
      UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 2 WHERE MaSuatChieu = ${maSuatMo} AND MaGhe = ${gheKiemTraBaoVe};
      UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -5, @LucNay) WHERE MaDatVe = @MaDat2;

      DECLARE @spB INT = 0, @sgB INT = 0;
      EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = ${maSuatMo}, @MaDatVe = @MaDat2,
        @SoPhieuDaXuLy = @spB OUTPUT, @SoGheDaTra = @sgB OUTPUT, @TraVeResultSet = 0;

      DECLARE @TonPepsiB INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi});
      SELECT CONCAT('ATOM_GUARD:', @spB, '|', @sgB, '|', dv.TrangThai, '|', hd.TrangThai, '|', v.TrangThai, '|', dhdv.TrangThai, '|', @TonPepsiB)
      FROM dbo.DAT_VE dv
      JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
      JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
      JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaDonHang = @MaDon2
      WHERE dv.MaDatVe = @MaDat2;
    ROLLBACK TRANSACTION;
    GO
  `);
  assert.ok(kqBien.includes('PAID_GUARD:0|0|Đang giữ chỗ|Chờ thanh toán|Đã thanh toán|1'), kqBien);
  assert.ok(kqBien.includes('ATOM_GUARD:0|0|Đang giữ chỗ|Chờ thanh toán|Chưa xuất|Chờ thanh toán|19'), kqBien);
});

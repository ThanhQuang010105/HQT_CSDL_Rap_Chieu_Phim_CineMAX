import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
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

let maSuatD1A;
let maSuatD1B;
let maSuatD2;
let khach;
let gheD1A;
let gheD1B;
let gheD2;

before(async () => {
  const ids = runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @HomNay DATE = CAST(@LucNay AS DATE);

    INSERT INTO dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
    SELECT N'CI Khách Hạn Mức Ngày', '2001-02-02', N'Nam', '0922000099', 'ci.kh.ngay@cinemax.test', 'ci.kh.ngay',
           'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Hoạt động'
    WHERE NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE TenDangNhap = 'ci.kh.ngay');

    IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI HanMuc')
      INSERT INTO dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax CI HanMuc', N'TP.HCM', N'Địa chỉ CI Hạn Mức');
    DECLARE @Rap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI HanMuc');

    IF NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU WHERE MaCumRap = @Rap AND TenPhong = N'Phòng CI HanMuc')
      INSERT INTO dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong, TrangThai) VALUES (@Rap, N'Phòng CI HanMuc', N'2D Standard', N'Sẵn sàng');
    DECLARE @Phong INT = (SELECT MIN(MaPhong) FROM dbo.PHONG_CHIEU WHERE MaCumRap = @Rap AND TenPhong = N'Phòng CI HanMuc');

    INSERT INTO dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
    SELECT @Phong, 'A', c.Cot, N'Thường', N'Hoạt động'
    FROM (VALUES (1),(2),(3),(4),(5),(6),(7)) c(Cot)
    WHERE NOT EXISTS (SELECT 1 FROM dbo.GHE g WHERE g.MaPhong = @Phong AND g.Hang = 'A' AND g.Cot = c.Cot);

    IF NOT EXISTS (SELECT 1 FROM dbo.PHIM WHERE TenPhim = N'CI Phim HanMuc')
      INSERT INTO dbo.PHIM (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi) VALUES (N'CI Phim HanMuc', 100, N'CI', N'Hành động', 13);
    DECLARE @Phim INT = (SELECT MIN(MaPhim) FROM dbo.PHIM WHERE TenPhim = N'CI Phim HanMuc');

    IF NOT EXISTS (SELECT 1 FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Cuối tuần' AND GiaVe = 80000)
      INSERT INTO dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
      VALUES (N'2D Standard', N'Suất sớm', N'Cuối tuần', 80000, '2026-01-01');
    DECLARE @Gia INT = (SELECT MIN(MaGia) FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Cuối tuần' AND GiaVe = 80000);
    DECLARE @NV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin' ORDER BY MaNhanVien);

    DECLARE @S1 DATETIME2(0) = DATEADD(HOUR, 13, CAST(DATEADD(DAY, 2, @HomNay) AS DATETIME2(0)));
    DECLARE @S2 DATETIME2(0) = DATEADD(HOUR, 17, CAST(DATEADD(DAY, 2, @HomNay) AS DATETIME2(0)));
    DECLARE @S3 DATETIME2(0) = DATEADD(HOUR, 13, CAST(DATEADD(DAY, 3, @HomNay) AS DATETIME2(0)));

    IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @S1)
      INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
      VALUES (@Phim, @Phong, @Gia, @NV, @S1, DATEADD(MINUTE, 115, @S1), DATEADD(MINUTE, -15, @S1), N'Mở bán');
    IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @S2)
      INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
      VALUES (@Phim, @Phong, @Gia, @NV, @S2, DATEADD(MINUTE, 115, @S2), DATEADD(MINUTE, -15, @S2), N'Mở bán');
    IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @S3)
      INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
      VALUES (@Phim, @Phong, @Gia, @NV, @S3, DATEADD(MINUTE, 115, @S3), DATEADD(MINUTE, -15, @S3), N'Mở bán');

    DECLARE @Id1 INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @S1);
    DECLARE @Id2 INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @S2);
    DECLARE @Id3 INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @S3);

    INSERT INTO dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
    SELECT sc.MaSuatChieu, g.MaGhe, 0
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.GHE g ON g.MaPhong = sc.MaPhong
    WHERE sc.MaSuatChieu IN (@Id1, @Id2, @Id3)
      AND NOT EXISTS (SELECT 1 FROM dbo.TRANG_THAI_GHE t WHERE t.MaSuatChieu = sc.MaSuatChieu AND t.MaGhe = g.MaGhe);

    SELECT CONCAT(@Id1, '|', @Id2, '|', @Id3);
    GO
  `);

  [maSuatD1A, maSuatD1B, maSuatD2] = ids.trim().split('|').map(Number);
  assert.ok(maSuatD1A > 0 && maSuatD1B > 0 && maSuatD2 > 0, ids);

  khach = await loginCustomer('ci.kh.ngay');
  const [sd1a, sd1b, sd2] = await Promise.all([
    readJson(await request(`/api/datve/suat-chieu/${maSuatD1A}/so-do-ghe`), 200),
    readJson(await request(`/api/datve/suat-chieu/${maSuatD1B}/so-do-ghe`), 200),
    readJson(await request(`/api/datve/suat-chieu/${maSuatD2}/so-do-ghe`), 200),
  ]);
  gheD1A = sd1a.danhSachGhe.map((g) => g.maGhe);
  gheD1B = sd1b.danhSachGhe.map((g) => g.maGhe);
  gheD2 = sd2.danhSachGhe.map((g) => g.maGhe);
});

test('SQL · han-muc-ngay-chieu.test.sql kiểm tra hạn mức theo ngày chiếu, kênh Quầy, ghế đôi và vãng lai', () => {
  const sql = readFileSync(new URL('./han-muc-ngay-chieu.test.sql', import.meta.url), 'utf8');
  const out = runSql(sql);
  assert.match(out, /PASS F1 - ngay chieu, kenh dat, ghe doi, thanh vien, vang lai, token, luu lai/, out);
});

test('API · hạn mức 6 vé Online tính theo từng ngày chiếu và trả thông báo đúng khi vượt hạn mức', async t => {
  // Đặt 6 vé trong cùng ngày chiếu D1 ở suất A, sau đó đặt thêm ở suất B cùng ngày D1 bị từ chối 409.
  const dot6 = await readJson(
    await request('/api/datve/phieu', {
      cookie: khach.cookie,
      body: { maSuatChieu: maSuatD1A, danhSachMaGhe: gheD1A.slice(0, 6) },
    }),
    200,
  );
  assert.equal(dot6.phieuDat.danhSachVe.length, 6);

  // Mô phỏng phiếu trên đã đặt từ ngày hôm qua nhưng chiếu vào ngày D1 -> vẫn phải tính vào hạn mức của ngày D1.
  runSql(`
    SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    UPDATE dbo.DAT_VE SET ThoiGianDat = DATEADD(DAY, -1, ThoiGianDat) WHERE MaDatVe = ${dot6.phieuDat.maDatVe};
    GO
  `);

  const vuotNgayD1 = await readJson(
    await request('/api/datve/phieu', {
      cookie: khach.cookie,
      body: { maSuatChieu: maSuatD1B, danhSachMaGhe: [gheD1B[0]] },
    }),
    409,
  );
  assert.equal(vuotNgayD1.maKetQua, 'VUOT_HAN_MUC_VE');
  assert.equal(vuotNgayD1.soVeDaDatHomNay, 6);
  assert.equal(vuotNgayD1.veToiDaMoiNgay, 6);
  assert.match(vuotNgayD1.message, /ngày chiếu đã chọn/);

  // Khác ngày chiếu (D2) với cùng tài khoản -> đặt thành công.
  const ngayD2 = await readJson(
    await request('/api/datve/phieu', {
      cookie: khach.cookie,
      body: { maSuatChieu: maSuatD2, danhSachMaGhe: gheD2.slice(0, 2) },
    }),
    200,
  );
  assert.equal(ngayD2.maKetQua, 'OK');
  assert.equal(ngayD2.phieuDat.danhSachVe.length, 2);

  await t.test('F1 và F5 · hủy một vé đã trả chỉ mở lại đúng một chỗ trong hạn mức ngày chiếu', async () => {
    const { cookie } = khach;
    const original = dot6.phieuDat;
    const path = '/api/datve/phieu/' + original.maDatVe;
    const post = (url, data, status = 200) => request(url, {
      cookie, body: { ...data, yeuCauDangNhap: true },
    }).then(response => readJson(response, status));
    const add = (seat, status) => post('/api/datve/phieu', {
      maSuatChieu: maSuatD1B, danhSachMaGhe: [seat],
    }, status);
    await post(path + '/thanh-toan', { phuongThuc:'QR', maYeuCau:randomUUID() });
    assert.equal((await add(gheD1B[0], 409)).maKetQua, 'VUOT_HAN_MUC_VE');
    const danhSachVe = [original.danhSachVe[0].maVe];
    const quote = await post(path + '/huy-ve/xem-truoc', { danhSachVe });
    await post(path + '/huy-ve', { danhSachVe, maBaoGia:quote.maBaoGia });
    const read = url => request(url, { cookie }).then(response => readJson(response, 200));
    const partial = await read(path + '?yeuCauDangNhap=true');
    assert.equal(partial.danhSachVe.filter(v => v.trangThai === 'Đã xuất').length, 5);
    assert.equal(partial.danhSachVe.find(v => v.maVe === danhSachVe[0]).hoanTien.tienHoan,
      original.danhSachVe[0].tienThucTra * 0.8);
    const replacement = await add(gheD1B[0], 200);
    assert.equal((await add(gheD1B[1], 409)).maKetQua, 'VUOT_HAN_MUC_VE');
    const ids = await read('/api/datve/phieu/dang-giu');
    assert.ok(!ids.includes(original.maDatVe));
    assert.ok(ids.includes(replacement.phieuDat.maDatVe) && ids.includes(ngayD2.phieuDat.maDatVe));
  });
});

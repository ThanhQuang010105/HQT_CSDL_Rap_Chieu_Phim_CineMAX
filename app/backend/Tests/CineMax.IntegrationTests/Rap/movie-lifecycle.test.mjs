import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { sql } from '../DatVe/online-payment-support.mjs';
import { login, readJson, request } from '../DichVu/test-support.mjs';

test('vòng đời phim bảo toàn các suất cũ và kiểm tra lại ràng buộc khi lưu trữ', async () => {
  const [rap, rapKhac] = sql('SELECT TOP (2) MaCumRap FROM dbo.CUM_RAP ORDER BY MaCumRap;').split(/\s+/).map(Number);
  const fixture = readFileSync(new URL('../DatVe/online-cashier.fixture.sql', import.meta.url), 'utf8')
    .replace("dbo.KHACH_HANG WHERE TenDangNhap = 'ci.f2.01'", "dbo.NHAN_VIEN WHERE TenDangNhap = 'admin'");
  const manager = cinema => {
    const id = Number(sql(`DECLARE @Rap INT = ${cinema}, @LoaiNV NVARCHAR(20) = N'Bán vé';\n` + fixture).split('|')[1]);
    return login(sql(`SELECT TenDangNhap FROM dbo.NHAN_VIEN WHERE MaNhanVien=${id};`), 'QuanLy');
  };
  const [admin, quanLy, quanLyKhac] = await Promise.all([login('admin', 'QuanTri'), manager(rap), manager(rapKhac)]);
  const tag = 'CI Lifecycle ' + randomUUID().slice(0, 8);
  const [cu, cho, moi, race, suatCu, phong] = sql(`
    INSERT dbo.PHIM (TenPhim,ThoiLuong) VALUES ('${tag} old',105);
    DECLARE @Cu INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM (TenPhim,ThoiLuong) VALUES ('${tag} planned',105);
    DECLARE @Cho INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM (TenPhim,ThoiLuong) VALUES ('${tag} new',105);
    DECLARE @Moi INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM (TenPhim,ThoiLuong) VALUES ('${tag} race',105);
    DECLARE @Race INT=SCOPE_IDENTITY();
    UPDATE dbo.PHIM SET ChoPhepCongBo=1,NgayCongBo=DATEADD(DAY,-1,quay.fn_BayGio()),NgayKhoiChieu=CONVERT(DATE,quay.fn_BayGio())
    WHERE MaPhim IN (@Cu,@Cho,@Moi,@Race);
    INSERT dbo.PHONG_CHIEU (MaCumRap,TenPhong,LoaiPhong,TrangThai)
    VALUES (${rap}, '${tag}', N'2D Standard', N'Sẵn sàng');
    DECLARE @Phong INT=SCOPE_IDENTITY(), @Gia INT=(SELECT MIN(MaGia) FROM dbo.BANG_GIA);
    INSERT dbo.GHE (MaPhong,Hang,Cot,LoaiGhe,TrangThai) VALUES (@Phong,'A',1,N'Thường',N'Hoạt động');
    DECLARE @BatDau DATETIME2=DATEADD(DAY,-75,quay.fn_BayGio());
    INSERT dbo.SUAT_CHIEU (MaPhim,MaPhong,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy,TrangThai)
    VALUES (@Cu,@Phong,@Gia,${quanLy.maNhanVien},@BatDau,DATEADD(MINUTE,105,@BatDau),DATEADD(MINUTE,-15,@BatDau),N'Mở bán');
    DECLARE @Suat INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM_CUM_RAP (MaCumRap,MaPhim,NgayBatDauKhaiThac,NgayKetThucDuKien,DangKhaiThac,GhiChu)
    VALUES (${rap},@Cu,DATEADD(DAY,-1,CAST(@BatDau AS DATE)),DATEADD(DAY,1,CAST(@BatDau AS DATE)),1,N'Đợt cũ');
    SELECT CONCAT_WS('|',@Cu,@Cho,@Moi,@Race,@Suat,@Phong);
  `).split('|').map(Number);
  const [ngay, ngayCu] = sql(`SELECT CONCAT_WS('|',CONVERT(DATE,DATEADD(DAY,21,quay.fn_BayGio())),
    CONVERT(DATE,ThoiGianBatDau)) FROM dbo.SUAT_CHIEU WHERE MaSuatChieu=${suatCu};`).split('|');
  const danhMuc = '/api/quan-tri/phim';
  const taiRap = '/api/rap/phim';
  const lich = '/api/rap/lich-chieu';
  const adminGet = path => request(danhMuc + path, { cookie: admin.cookie });
  const doc = async ma => readJson(await adminGet('/' + ma), 200);
  const get = (path, user = quanLy) => request(path, { cookie: user.cookie });
  const post = (path, body, user = quanLy) => request(path, { body, cookie: user.cookie });
  const archive = (action, items, user = admin) => post(danhMuc + '/luu-tru/' + action, { items, lyDo: 'Kiểm thử' }, user);
  const row = async ma => ({ ma, phienBan: (await doc(ma)).phienBan });
  const details = async ma => (await readJson(await get(taiRap + '/' + ma), 200)).items[0];

  const choVersion = await row(cho);
  const beforePlan = await readJson(await archive('kiem-tra', [choVersion]), 200);
  assert.equal(beforePlan.thanhCong, 1);
  await readJson(await post(taiRap + '/' + cho + '/them', { batDau: ngay }, quanLyKhac), 200);
  const suggestions = await readJson(await adminGet('/de-xuat-luu-tru?' + new URLSearchParams({ tim: tag })), 200);
  assert.deepEqual(suggestions.items.map(item => item.maPhim), [cu]);
  assert.equal((await details(cu)).tinhTrang, 'Đã kết thúc khai thác');
  const filter = new URLSearchParams({ tim: tag, trangThai: 'Đề xuất kết thúc' });
  const noSuggestions = await readJson(await get(taiRap + '?' + filter), 200);
  assert.equal(noSuggestions.tong, 0);
  assert.deepEqual(noSuggestions.items, []);
  const past = await readJson(await get(taiRap + '?lichSu=true&' + new URLSearchParams({ tim: tag })), 200);
  assert.deepEqual(past.items.map(item => item.maPhim), [cu]);
  assert.equal((await get(danhMuc + '/de-xuat-luu-tru')).status, 403);
  assert.equal((await archive('luu-tru', [await row(cu)], quanLy)).status, 403);

  const selected = [await row(cu), choVersion];
  const impact = await readJson(await archive('kiem-tra', selected), 200);
  assert.equal(impact.items.find(item => item.maPhim === cho).soCumRap, 1);
  const batch = await readJson(await archive('luu-tru', selected), 200);
  assert.equal(batch.thanhCong, 1);
  assert.equal(batch.thatBai, 1);
  assert.equal((await archive('luu-tru', [selected[0]])).status, 409);
  assert.equal((await archive('khoi-phuc', [selected[0]])).status, 409);

  const current = await readJson(await adminGet('?' + new URLSearchParams({ tim: tag })), 200);
  assert.ok(current.items.every(item => item.maPhim !== cu));
  const archived = await readJson(await adminGet('?' + new URLSearchParams({ tim: tag, luuTru: true })), 200);
  assert.deepEqual(archived.items.map(item => item.maPhim), [cu]);
  assert.equal(archived.items[0].lyDoLuuTru, 'Kiểm thử');
  assert.equal(archived.items[0].tenNguoiLuuTru, admin.hoTen);
  assert.equal((await post(taiRap + '/' + cu + '/them', { batDau: ngay }, quanLyKhac)).status, 409);
  const form = await readJson(await get(lich + '/du-lieu?ngay=' + ngay), 200);
  assert.ok(form.phim.every(item => item.maPhim !== cu));
  const cuoiTuan = [0, 6].includes(new Date(ngay + 'T00:00:00Z').getUTCDay());
  const gia = form.bangGia.find(item => item.loaiPhong === '2D Standard' && item.khungGio === 'Suất sớm'
    && item.loaiNgay === (cuoiTuan ? 'Cuối tuần' : 'Ngày thường') && item.ngayApDung <= ngay
    && (!item.ngayKetThuc || item.ngayKetThuc >= ngay));
  const suatMoi = { maPhim: cu, maPhong: phong, maGia: gia.maGia, thoiGianBatDau: ngay + 'T13:00:00' };
  assert.equal((await post(lich, suatMoi)).status, 409);
  const history = await readJson(await get(lich + '?ngay=' + ngayCu), 200);
  assert.ok(history.some(item => item.maSuatChieu === suatCu));

  await readJson(await archive('khoi-phuc', [await row(cu)]), 200);
  assert.equal((await doc(cu)).trangThaiCongBo, 0);
  const unpublished = await readJson(await post(taiRap + '/' + cu + '/mo-lai', { batDau: ngay, phienBan: (await details(cu)).phienBan }), 409);
  assert.equal(unpublished.maKetQua, 'PHIM_CHUA_CONG_BO');
  sql(`UPDATE dbo.PHIM SET ChoPhepCongBo=1,NgayCongBo=DATEADD(DAY,-1,quay.fn_BayGio()) WHERE MaPhim=${cu};`);
  await readJson(await post(taiRap + '/' + cu + '/mo-lai', { batDau: ngay, phienBan: (await details(cu)).phienBan }), 200);
  const reopened = await readJson(await get(taiRap + '?lichSu=true&' + new URLSearchParams({ tim: tag })), 200);
  assert.ok(reopened.items.some(item => item.maPhim === cu && item.maDotTruoc));

  const raceRow = await row(race);
  const [luu, them, tao] = await Promise.all([
    archive('luu-tru', [raceRow]), post(taiRap + '/' + race + '/them', { batDau: ngay }),
    post(lich, { ...suatMoi, maPhim: race }),
  ]);
  assert.deepEqual([luu.status, them.status].sort(), [200, 409]);
  assert.ok([200, 409].includes(tao.status));
  if (luu.ok) assert.equal(tao.status, 409);
  assert.equal((await doc(moi)).daLuuTru, false);
  const moiVersion = await row(moi);
  const changes = await Promise.all(['Một', 'Hai'].map(lyDo =>
    post(danhMuc + '/luu-tru/luu-tru', { items: [moiVersion], lyDo }, admin)));
  assert.deepEqual(changes.map(change => change.status).sort(), [200, 409]);
});

test('kho lưu trữ phân trang và tìm kiếm ở quy mô 50, 500 và 1.000 phim', async () => {
  const admin = await login('admin', 'QuanTri');
  const tag = 'CI Archive ' + randomUUID().slice(0, 8);
  async function page(trang, luuTru = true) {
    const query = new URLSearchParams({ tim: tag, luuTru, trang, coTrang: 50, sapXep: 'luu-tru' });
    return readJson(await request('/api/quan-tri/phim?' + query, { cookie: admin.cookie }), 200);
  }

  try {
    for (const [from, to] of [[1, 50], [51, 500], [501, 1000]]) {
      sql(`
        WITH numbers AS (SELECT TOP (${to - from + 1}) ROW_NUMBER() OVER (ORDER BY a.object_id,b.object_id) AS n
                         FROM sys.all_objects a CROSS JOIN sys.all_objects b)
        INSERT dbo.PHIM (TenPhim,ThoiLuong,DaLuuTru,NgayLuuTru,NguoiLuuTru,ChoPhepCongBo)
        SELECT CONCAT('${tag} ',n+${from - 1}), 105, 1, DATEADD(MINUTE, n+${from - 1}, '2026-01-01T00:00:00'),
               ${admin.maNhanVien}, 0 FROM numbers;
      `);
      const first = await page(1);
      const last = await page(to / 50);
      assert.equal(first.tong, to);
      assert.equal(first.items.length, 50);
      assert.equal(first.items[0].tenPhim, tag + ' ' + to);
      assert.equal(last.items.at(-1).tenPhim, tag + ' 1');
      assert.equal((await page(1, false)).tong, 0);
    }
  } finally {
    sql(`DELETE dbo.PHIM WHERE TenPhim LIKE '${tag} %';`);
  }
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { login, readJson, request } from '../DichVu/test-support.mjs';
import { sql } from '../DatVe/online-payment-support.mjs';

test('phim tại rạp: danh mục chung, phân quyền, phiên bản và giao tác với lịch chiếu', async () => {
  const [rapA, rapB] = sql('SELECT TOP (2) MaCumRap FROM dbo.CUM_RAP ORDER BY MaCumRap;').split(/\s+/).map(Number);
  const fixture = readFileSync(new URL('../DatVe/online-cashier.fixture.sql', import.meta.url), 'utf8')
    .replace("dbo.KHACH_HANG WHERE TenDangNhap = 'ci.f2.01'", "dbo.NHAN_VIEN WHERE TenDangNhap = 'admin'");
  const manager = rap => Number(sql(`DECLARE @Rap INT = ${rap}, @LoaiNV NVARCHAR(20) = N'Bán vé';\n` + fixture).split('|')[1]);
  const nvA = manager(rapA);
  const nvB = manager(rapB);
  const account = nv => sql(`SELECT TenDangNhap FROM dbo.NHAN_VIEN WHERE MaNhanVien=${nv};`);
  const [a, b, admin] = await Promise.all([
    login(account(nvA), 'QuanLy'), login(account(nvB), 'QuanLy'), login('admin', 'QuanTri'),
  ]);
  const ten = 'CI Cinema ' + randomUUID();
  const ma = Number(sql(`INSERT dbo.PHIM (TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo)
    VALUES (N'${ten}',105,CONVERT(DATE,quay.fn_BayGio()),1,DATEADD(DAY,-1,quay.fn_BayGio())); SELECT SCOPE_IDENTITY();`));
  const ngay = sql('SELECT CONVERT(DATE,DATEADD(DAY,21,quay.fn_BayGio()));');
  const ngaySau = sql('SELECT CONVERT(DATE,DATEADD(DAY,22,quay.fn_BayGio()));');
  const phim = `/api/rap/phim/${ma}`;
  const get = (path, user = a) => request(path, { cookie: user.cookie });
  const post = (path, body, user = a) => request(path, { cookie: user.cookie, body });
  const doc = async (user = a) => (await readJson(await get(phim, user), 200)).items[0];
  const muc = { batDau: ngay, ketThuc: ngaySau, ghiChu: 'Kế hoạch tại rạp A' };
  const maPhong = Number(sql(`INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai)
    VALUES (${rapA}, N'CineMax ${ten.slice(-8)}', N'2D Standard', N'Sẵn sàng');
    DECLARE @Phong INT=SCOPE_IDENTITY();
    INSERT dbo.GHE (MaPhong,Hang,Cot,LoaiGhe,TrangThai) VALUES (@Phong,'A',1,N'Thường',N'Hoạt động');
    SELECT @Phong;`));
  const form = await readJson(await get('/api/rap/lich-chieu/du-lieu'), 200);
  const phong = form.phong.find(p => p.maPhong === maPhong);
  assert.ok(phong);
  const cuoiTuan = [0, 6].includes(new Date(ngay + 'T00:00:00Z').getUTCDay());
  const gia = form.bangGia.find(g => g.loaiPhong === phong.loaiPhong && g.khungGio === 'Suất sớm'
    && g.loaiNgay === (cuoiTuan ? 'Cuối tuần' : 'Ngày thường') && g.ngayApDung <= ngay && (!g.ngayKetThuc || g.ngayKetThuc >= ngay));
  assert.ok(gia);
  const suat = { maPhim: ma, maPhong: phong.maPhong, maGia: gia.maGia, thoiGianBatDau: ngay + 'T13:00:00' };
  assert.equal((await get(phim, admin)).status, 403);
  assert.equal((await post('/api/rap/lich-chieu', suat)).status, 409);
  const them = await Promise.all([post(phim + '/them', muc), post(phim + '/them', muc)]);
  assert.deepEqual(them.map(response => response.status).sort(), [200, 409]);
  const banDau = await doc();
  assert.equal(banDau.tinhTrang, 'Sắp chiếu');
  assert.equal(banDau.trangThaiCongBo, 2);
  assert.equal((await doc(b)).phienBan, undefined);
  assert.equal((await post(phim + '/sua', { ...muc, phienBan: banDau.phienBan }, b)).status, 404);
  await readJson(await post(phim + '/them', { batDau: ngaySau }, b), 200);

  const thayDoi = await Promise.all(['Một', 'Hai'].map(ghiChu =>
    post(phim + '/sua', { ...muc, ghiChu, phienBan: banDau.phienBan })));
  assert.deepEqual(thayDoi.map(response => response.status).sort(), [200, 409]);

  const phienBan = (await doc()).phienBan;
  const [tao, ngung] = await Promise.all([post('/api/rap/lich-chieu', suat), post(phim + '/ngung', { phienBan })]);
  assert.deepEqual([tao.status, ngung.status].sort(), [200, 409]);
  let ketQua;
  if (tao.ok) {
    ketQua = await readJson(tao, 200);
  } else {
    assert.equal((await doc()).dangKhaiThac, false);
    await readJson(await post(phim + '/mo-lai', { ...muc, phienBan: (await doc()).phienBan }), 200);
    ketQua = await readJson(await post('/api/rap/lich-chieu', suat), 200);
  }
  const lich = await readJson(await get('/api/rap/lich-chieu?ngay=' + ngay), 200);
  assert.equal(lich.find(s => s.maSuatChieu === ketQua.maSuatChieu).trangThai, 'Chưa mở bán');
  assert.equal((await post('/api/rap/lich-chieu', { ...suat, thoiGianBatDau: ngay + 'T13:05:00' })).status, 409);
  assert.equal((await readJson(await get(phim + '/anh-huong'), 200)).soSuat, 1);
  assert.equal((await post(phim + '/ngung', { phienBan: (await doc()).phienBan })).status, 409);
  assert.equal((await post(phim + '/sua', { batDau: ngaySau, phienBan: (await doc()).phienBan })).status, 409);
  const nhap = `/api/rap/lich-chieu/${ketQua.maSuatChieu}/trang-thai-nhap`;
  assert.equal((await post(nhap + '?moBan=false', {}, b)).status, 404);
  await readJson(await post(nhap + '?moBan=false', {}), 200);
  await readJson(await post(phim + '/ngung', { phienBan: (await doc()).phienBan }), 200);
  assert.equal((await doc(b)).batDau, ngaySau);
  assert.equal((await doc(b)).dangKhaiThac, true);
  assert.equal((await doc()).dangKhaiThac, false);
  await readJson(await post(phim + '/mo-lai', { ...muc, phienBan: (await doc()).phienBan }), 200);
  const adminPhim = `/api/quan-tri/phim/${ma}`;
  const goc = await readJson(await get(adminPhim, admin), 200);
  const ketQuaDongThoi = await Promise.all([
    request(adminPhim + '/su-dung', { cookie: admin.cookie, method: 'PUT', body: { phienBan: goc.phienBan, dangSuDung: false } }),
    post('/api/rap/lich-chieu', { ...suat, thoiGianBatDau: ngay + 'T14:00:00' }),
  ]);
  const [tatPhim, taoSuKien] = ketQuaDongThoi;
  assert.equal(tatPhim.status, taoSuKien.ok ? 409 : 204);
  if (taoSuKien.ok) {
    const { maSuatChieu } = await readJson(taoSuKien, 200);
    await readJson(await post(`/api/rap/lich-chieu/${maSuatChieu}/trang-thai-nhap?moBan=true`, {}), 200);
    const ds = await readJson(await get('/api/rap/lich-chieu?ngay=' + ngay), 200);
    assert.equal(ds.find(s => s.maSuatChieu === maSuatChieu).trangThai, 'Mở bán');
  } else {
    assert.equal(taoSuKien.status, 409);
    assert.equal((await doc()).dangSuDung, false);
  }
});

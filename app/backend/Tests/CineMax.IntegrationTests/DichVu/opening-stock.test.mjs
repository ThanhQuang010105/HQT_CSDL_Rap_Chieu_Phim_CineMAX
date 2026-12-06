
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { login, readJson, request, runSql } from './test-support.mjs';

const path = '/api/dichvu/kho';
const tenKhong = 'CI Tồn bằng 0';
const tenDuong = 'CI Tồn dương';
const tenGiaoTac = 'CI Kiểm tra giao tác';
const tenDongMoi = 'CI Dòng mới kiểm tra giao tác';
const tenDongThoi = 'CI Hai phiên đồng thời';

async function docKho(nguoiDung, tab = 'ton-hien-tai') {
  return readJson(await request(path + '/' + tab, nguoiDung), 200);
}

function nhap(nguoiDung, ...cacDong) {
  return request(path + '/nhap-dau-ky', { cookie: nguoiDung?.cookie, body: { cacDong } });
}

function soTon(danhSach, ten) {
  const sanPham = danhSach.find(mon => mon.tenSanPham === ten);
  assert.ok(sanPham, 'Không tìm thấy sản phẩm ' + ten);
  return sanPham.soLuongTon;
}

function bienDong(maCumRap, maSanPham) {
  assert.ok(Number.isInteger(maCumRap) && Number.isInteger(maSanPham));
  const result = runSql(`
    SET NOCOUNT ON;
    SELECT CONCAT(MaNhanVien, '|', LoaiBienDong, '|', SoLuong)
    FROM dbo.BIEN_DONG_KHO
    WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maSanPham}
    ORDER BY MaBienDong;
    GO
  `);
  return result ? result.split(/\r?\n/) : [];
}

let admin;
let qlA1;
let qlA2;
let qlB;
let maRapA;
let maRapB;
let maSanPhamTheoTen;

before(async () => {
  const rap = runSql(readFileSync(new URL('./opening-stock.fixture.sql', import.meta.url)));
  [maRapA, maRapB] = rap.split(/\r?\n/).map(Number);
  assert.ok(maRapA > 0 && maRapB > 0 && maRapA !== maRapB);
  [admin, qlA1, qlA2, qlB] = await Promise.all([
    login('admin', 'QuanTri'),
    login('ci.ql.a1', 'QuanLy'),
    login('ci.ql.a2', 'QuanLy'),
    login('ci.ql.b', 'QuanLy'),
  ]);
  assert.equal(qlA1.tenCumRap, 'CineMax CI A');
  assert.equal(qlA2.tenCumRap, 'CineMax CI A');
  assert.equal(qlB.tenCumRap, 'CineMax CI B');
  const danhSach = await docKho(qlA1, 'nhap-dau-ky');
  maSanPhamTheoTen = new Map(danhSach.map(mon => [mon.tenSanPham, mon.maSanPham]));
});

function dong(ten, soLuong) {
  assert.ok(maSanPhamTheoTen.has(ten), 'Sản phẩm kiểm thử chưa có trong danh sách nhập: ' + ten);
  return { maSanPham: maSanPhamTheoTen.get(ten), soLuong };
}

test('quản lý chỉnh ngưỡng theo rạp, cảnh báo cả khi bằng ngưỡng và giữ nguyên số tồn', async () => {
  const ma = Number(runSql(`SET NOCOUNT ON;
    INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
    VALUES (N'CI Ngưỡng tồn kho', N'Nước', N'Ly', 39000);
    SELECT CONVERT(INT, SCOPE_IDENTITY());`));
  const endpoint = `${path}/san-pham/${ma}/muc-ton-toi-thieu`;
  const patch = (session, mucTonToiThieu) => request(endpoint, { ...session, method: 'PATCH', body: { mucTonToiThieu } });
  assert.equal((await patch({}, 5)).status, 401);
  assert.equal((await patch(admin, 5)).status, 403);
  assert.equal((await patch(qlA1, 5)).status, 404);
  const chuaNhap = (await docKho(qlA1, 'nhap-dau-ky')).find(mon => mon.maSanPham === ma);
  assert.equal(chuaNhap.mucTonToiThieu, null);
  assert.equal(chuaNhap.duoiNguong, null);
  await readJson(await nhap(qlA1, { maSanPham: ma, soLuong: 5 }), 200);
  for (const invalid of [null, -1, 1.5, 2147483648])
    assert.equal((await patch(qlA1, invalid)).status, 400);
  for (const [muc, duoiNguong] of [[0, false], [4, false], [5, true], [6, true]]) {
    await readJson(await patch(qlA1, muc), 200);
    const row = (await docKho(qlA1)).find(mon => mon.maSanPham === ma);
    assert.equal(row.soLuongTon, 5);
    assert.equal(row.mucTonToiThieu, muc);
    assert.equal(row.duoiNguong, duoiNguong);
  }
  assert.equal((await patch(qlB, 100)).status, 404);
  assert.deepEqual(bienDong(maRapA, ma), [`${qlA1.maNhanVien}|Nhập đầu kỳ|5`]);
});

test('yêu cầu chưa đăng nhập bị 401, vai trò quản trị bị 403', async () => {
  const item = dong(tenKhong, 7);
  assert.equal((await request(path + '/ton-hien-tai')).status, 401);
  assert.equal((await nhap(null, item)).status, 401);
  assert.equal((await request(path + '/nhap-dau-ky', admin)).status, 403);
  assert.equal((await nhap(admin, item)).status, 403);
});

test('lưu số 0 và số dương, ghi đúng biến động và giới hạn theo cụm rạp', async () => {
  const khong = dong(tenKhong, 0);
  const duong = dong(tenDuong, 7);
  const truoc = await docKho(qlA1);
  assert.equal(soTon(truoc, tenKhong), null);
  assert.equal(soTon(truoc, tenDuong), null);

  const result = await readJson(await nhap(qlA1, khong, duong), 200);
  assert.deepEqual(result, { maKetQua: 'OK', soDong: 2 });

  const sau = await docKho(qlA1);
  assert.equal(soTon(sau, tenKhong), 0);
  assert.equal(soTon(sau, tenDuong), 7);
  const choNhap = await docKho(qlA1, 'nhap-dau-ky');
  assert.ok(!choNhap.some(mon => [khong.maSanPham, duong.maSanPham].includes(mon.maSanPham)));
  assert.deepEqual(bienDong(maRapA, khong.maSanPham), []);
  assert.deepEqual(bienDong(maRapA, duong.maSanPham), [`${qlA1.maNhanVien}|Nhập đầu kỳ|7`]);

  assert.equal(soTon(await docKho(qlB), tenDuong), null);
  await readJson(await nhap(qlB, { ...duong, soLuong: 3 }), 200);
  assert.equal(soTon(await docKho(qlB), tenDuong), 3);
  assert.equal(soTon(await docKho(qlA1), tenDuong), 7);
});

test('khi phiếu có dòng trùng tồn, hệ thống từ chối toàn bộ phiếu', async () => {
  const moc = dong(tenGiaoTac, 2);
  const moi = dong(tenDongMoi, 4);
  await readJson(await nhap(qlA1, moc), 200);
  const conflict = await readJson(await nhap(qlA1, { ...moc, soLuong: 9 }, moi), 409);
  assert.equal(conflict.maKetQua, 'DA_CO_TON');
  const danhSach = await docKho(qlA1);
  assert.equal(soTon(danhSach, tenGiaoTac), 2);
  assert.equal(soTon(danhSach, tenDongMoi), null);
  assert.deepEqual(bienDong(maRapA, moc.maSanPham), [`${qlA1.maNhanVien}|Nhập đầu kỳ|2`]);
  assert.deepEqual(bienDong(maRapA, moi.maSanPham), []);
});

test('hai quản lý nhập cùng sản phẩm, chỉ một phiên được lưu', async () => {
  const item = dong(tenDongThoi, 5);
  const attempts = [
    { quanLy: qlA1, item },
    { quanLy: qlA2, item: { ...item, soLuong: 8 } },
  ];
  const responses = await Promise.all(attempts.map(({ quanLy, item }) => nhap(quanLy, item)));
  assert.deepEqual(responses.map(response => response.status).sort((a, b) => a - b), [200, 409]);
  const winner = responses.findIndex(response => response.status === 200);
  const result = await readJson(responses[winner], 200);
  assert.deepEqual(result, { maKetQua: 'OK', soDong: 1 });
  const conflict = await readJson(responses[1 - winner], 409);
  assert.equal(conflict.maKetQua, 'DA_CO_TON');
  const { quanLy, item: { soLuong } } = attempts[winner];
  assert.equal(soTon(await docKho(qlA1), tenDongThoi), soLuong);
  assert.deepEqual(bienDong(maRapA, item.maSanPham), [`${quanLy.maNhanVien}|Nhập đầu kỳ|${soLuong}`]);
});

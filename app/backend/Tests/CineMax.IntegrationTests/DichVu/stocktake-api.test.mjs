import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { login, readJson, request, runSql } from './test-support.mjs';

const endpoint = '/api/dichvu/kho/kiem-ke';
let quanLy;
let admin;
let rap;
let rapKhac;
let maQuanLy;
let bap;
let nuoc;

test('API trả 409 khi sản phẩm đang giữ cho đơn chưa giao và không ghi kiểm kê', async () => {
  const fixture = readFileSync(new URL('./stocktake.fixture.sql', import.meta.url), 'utf8')
    .replaceAll('ci.stocktake.manager', 'ci.stocktake.pending')
    .replaceAll('099999991001', '099999991003')
    .replace("'TEST_HASH'", "(SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01')");
  const [rap, maQuanLy, bap] = runSql(`${fixture}
    COMMIT TRANSACTION; SELECT CONCAT(@Rap,'|',@QuanLy,'|',@Bap);`).split('|').map(Number);
  const session = await login('ci.stocktake.pending', 'QuanLy');
  const doc = async () => readJson(await request(endpoint, session), 200);
  const luu = cacDong => request(endpoint, { ...session, body: { cacDong } });
  runSql(`SET NOCOUNT ON; UPDATE dbo.SAN_PHAM SET TrangThai=N'Đang bán' WHERE MaSanPham=${bap};
    UPDATE dbo.TON_KHO SET SoLuongTon=10 WHERE MaSanPham=${bap} AND MaCumRap=${rap};`);
  const id = Number(runSql(`SET NOCOUNT ON;
    DECLARE @Mon dv.ChiTietLapPhieuDichVu; INSERT @Mon VALUES(${bap},NULL,3);
    DECLARE @Kq TABLE(MaDonHang INT,MaKetQua VARCHAR(32));
    INSERT @Kq EXEC dv.sp_TaoDonDichVu ${rap},${maQuanLy},NULL,@Mon;
    IF NOT EXISTS(SELECT 1 FROM @Kq WHERE MaKetQua='OK') THROW 51000,N'Không tạo được đơn test',1;
    SELECT MaDonHang FROM @Kq;`));
  assert.ok(Number.isInteger(id) && id > 0);
  try {
    const mon = (await doc()).find(row => row.maSanPham === bap);
    assert.equal(mon.soLuongTon, 7);
    const rejected = await readJson(await luu([dong(mon, 10)]), 409);
    assert.equal(rejected.maKetQua, 'CON_DON_CHUA_GIAO');
    assert.match(rejected.message, /đếm lại/);
    assert.equal((await doc()).find(row => row.maSanPham === bap).soLuongTon, 7);
  } finally {
    runSql(`EXEC dv.sp_HuyPhieuDichVu ${id},${rap},${maQuanLy};`);
  }
  assert.equal((await doc()).find(row => row.maSanPham === bap).soLuongTon, 10);
});

before(async () => {
  runSql(readFileSync(new URL('../../../../../sql/dv/09_kiem_ke.sql', import.meta.url), 'utf8'));
  const fixture = readFileSync(new URL('./stocktake.fixture.sql', import.meta.url), 'utf8')
    .replaceAll('ci.stocktake.manager', 'ci.stocktake.api')
    .replaceAll('099999991001', '099999991002')
    .replace("'TEST_HASH'", "(SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01')");
  const ids = runSql(`${fixture}
    UPDATE dbo.SAN_PHAM SET TrangThai = N'Ngừng bán' WHERE MaSanPham = @Bap;
    COMMIT TRANSACTION;
    SELECT CONCAT(@Rap, '|', @RapKhac, '|', @QuanLy, '|', @Bap, '|', @Nuoc);`);
  [rap, rapKhac, maQuanLy, bap, nuoc] = ids.split('|').map(Number);
  assert.ok([rap, rapKhac, maQuanLy, bap, nuoc].every(id => Number.isInteger(id) && id > 0));
  [quanLy, admin] = await Promise.all([login('ci.stocktake.api', 'QuanLy'), login('admin', 'QuanTri')]);
});

async function doc() {
  return readJson(await request(endpoint, quanLy), 200);
}

function luu(cacDong, session = quanLy, extra = {}) {
  return request(endpoint, { ...session, body: { cacDong, ...extra } });
}

function dong(mon, soLuongThucTe, ghiChu = null) {
  return { maSanPham: mon.maSanPham, soLuongThucTe, phienBan: mon.phienBan, ghiChu };
}

function kiemTraSql(condition, message) {
  runSql(`SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON;
    IF NOT (${condition}) THROW 51000, N'${message}', 1;`);
}

test('kiểm kê yêu cầu đăng nhập và vai trò quản lý cho cả đọc và lưu', async () => {
  assert.equal((await request(endpoint)).status, 401);
  assert.equal((await luu([], {})).status, 401);
  assert.equal((await request(endpoint, admin)).status, 403);
  assert.equal((await luu([], admin)).status, 403);
  const danhSach = await doc();
  assert.deepEqual(danhSach.map(mon => mon.maSanPham).sort((a, b) => a - b), [bap, nuoc]);
  const mon = danhSach.find(mon => mon.maSanPham === bap);
  assert.equal(mon.trangThaiSanPham, 'Ngừng bán');
  assert.equal(mon.soLuongTon, 10);
  assert.equal(mon.mucTonToiThieu, 3);
  assert.equal(Buffer.from(mon.phienBan, 'base64').length, 8);
  assert.ok(Object.hasOwn(mon, 'objectKey'));
  assert.equal((await request(endpoint, quanLy)).headers.get('cache-control')?.includes('no-store'), true);
});

test('API từ chối dữ liệu thiếu, trùng, âm, thập phân, tràn INT, phiên bản sai và ghi chú quá dài', async () => {
  const mon = (await doc())[0];
  const hopLe = dong(mon, 0);
  for (const cacDong of [null, [], [null], [hopLe, hopLe],
    [{ ...hopLe, maSanPham: 0 }], [{ ...hopLe, soLuongThucTe: null }],
    [{ ...hopLe, soLuongThucTe: -1 }], [{ ...hopLe, soLuongThucTe: 1.5 }],
    [{ ...hopLe, soLuongThucTe: 2147483648 }], [{ ...hopLe, phienBan: null }],
    [{ ...hopLe, phienBan: 'khong-hop-le' }], [{ ...hopLe, phienBan: 'AA==' }],
    [{ ...hopLe, ghiChu: 'a'.repeat(301) }]]) {
    assert.equal((await luu(cacDong)).status, 400, JSON.stringify(cacDong));
  }
  kiemTraSql(`(SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = ${rap}) = 0`, 'Ghi kho khi dữ liệu sai');
});

test('lưu tăng và đếm bằng 0, gắn đúng quản lý và rạp từ phiên, gửi lại không ghi trùng', async () => {
  const cacDong = (await doc()).map(mon => dong(mon, mon.maSanPham === bap ? 15 : 0, 'Kiểm đếm tại quầy'));
  const result = await readJson(await luu(cacDong, quanLy, { maCumRap: rapKhac, maNhanVien: 0 }), 200);
  assert.deepEqual(result, { maKetQua: 'OK', soDong: 2, soDongChenhLech: 2 });
  const danhSach = await doc();
  assert.equal(danhSach.find(mon => mon.maSanPham === bap).soLuongTon, 15);
  assert.equal(danhSach.find(mon => mon.maSanPham === nuoc).soLuongTon, 0);
  kiemTraSql(`(SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${rapKhac} AND MaSanPham = ${bap}) = 80`, 'Sửa nhầm rạp');
  kiemTraSql(`(SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = ${rap} AND MaNhanVien = ${maQuanLy}
    AND GhiChu = N'Kiểm đếm tại quầy' AND MaChiTiet IS NULL) = 2`, 'Sai người hoặc lịch sử');
  const conflict = await readJson(await luu(cacDong), 409);
  assert.equal(conflict.maKetQua, 'TON_DA_THAY_DOI');
  kiemTraSql(`(SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = ${rap}) = 2`, 'Ghi trùng biến động');
});

test('một dòng đổi tồn giữa lúc kiểm đếm làm cả đợt bị từ chối', async () => {
  const danhSach = await doc();
  runSql(`SET NOCOUNT ON; UPDATE dbo.TON_KHO SET SoLuongTon = 4 WHERE MaCumRap = ${rap} AND MaSanPham = ${nuoc};`);
  const result = await readJson(await luu(danhSach.map(mon => dong(mon, 8))), 409);
  assert.equal(result.maKetQua, 'TON_DA_THAY_DOI');
  const sau = await doc();
  assert.equal(sau.find(mon => mon.maSanPham === bap).soLuongTon, 15);
  assert.equal(sau.find(mon => mon.maSanPham === nuoc).soLuongTon, 4);
  kiemTraSql(`(SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = ${rap}) = 2`, 'Lưu một phần kiểm kê');
});

test('hai yêu cầu cùng phiên bản chỉ một lần thành công và lịch sử khớp số đếm được lưu', async () => {
  const mon = (await doc()).find(mon => mon.maSanPham === bap);
  const counts = [25, 30];
  const responses = await Promise.all(counts.map(count => luu([dong(mon, count)])));
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  const winner = responses.findIndex(response => response.status === 200);
  assert.equal((await doc()).find(mon => mon.maSanPham === bap).soLuongTon, counts[winner]);
  kiemTraSql(`(SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = ${rap}) = 3`, 'Sai số lần lưu đồng thời');
  kiemTraSql(`EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO WHERE MaCumRap = ${rap} AND MaSanPham = ${bap}
    AND LoaiBienDong = N'Kiểm kê tăng' AND SoLuong = ${counts[winner] - 15})`, 'Sai chênh lệch đồng thời');
});

test('khóa tài khoản thu hồi phiên trước khi tiếp tục kiểm kê', async () => {
  const mon = (await doc())[0];
  runSql(`SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON;
    UPDATE dbo.NHAN_VIEN SET TrangThaiTaiKhoan = N'Khóa' WHERE MaNhanVien = ${maQuanLy};`);
  assert.equal((await request(endpoint, quanLy)).status, 401);
  assert.equal((await luu([dong(mon, 10)])).status, 401);
});

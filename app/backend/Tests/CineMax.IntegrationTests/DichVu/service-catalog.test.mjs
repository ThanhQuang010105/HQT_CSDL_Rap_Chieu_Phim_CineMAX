import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { installServiceCounterProcedures, login, readJson, request, runSql } from './test-support.mjs';

const catalog = '/api/dichvu/quan-ly/danh-muc/san-pham';
const counter = '/api/dichvu/danh-muc';
const nuoc = 'CI Danh mục Nước ngọt';
const sanPhamMoi = {
  tenSanPham: 'CI Danh mục Ly ' + randomUUID(),
  loaiSanPham: 'Souvenir',
  donViTinh: 'Cái',
  donGia: 79000,
};

let manager;
let clerk;
let admin;

before(async () => {
  installServiceCounterProcedures();
  runSql(readFileSync(new URL('./service-catalog.fixture.sql', import.meta.url), 'utf8'));
  [manager, clerk, admin] = await Promise.all([
    login('ci.ql.catalog', 'QuanLy'),
    login('ci.dv.catalog', 'DichVu'),
    login('admin', 'QuanTri'),
  ]);
});

function list(filters = {}) {
  const query = new URLSearchParams(filters);
  return request(catalog + '?' + query, manager).then(res => readJson(res, 200));
}

async function findProduct(tenSanPham) {
  const rows = await list({ tuKhoa: tenSanPham });
  const sp = rows.find(row => row.tenSanPham === tenSanPham);
  assert.ok(sp, 'Không tìm thấy ' + tenSanPham);
  assert.ok(Number.isSafeInteger(sp.maSanPham) && sp.maSanPham > 0);
  return sp;
}

function setStatus(maSanPham, trangThai) {
  return request(`${catalog}/${maSanPham}/trang-thai`, {
    ...manager, method: 'PATCH', body: { trangThai },
  }).then(res => readJson(res, 200));
}

test('QL4 · chỉ quản lý được xem và thay đổi danh mục', async () => {
  const { maSanPham } = await findProduct(nuoc);
  const operations = [
    [catalog, 'GET'],
    [catalog, 'POST', sanPhamMoi],
    [`${catalog}/${maSanPham}`, 'PUT', sanPhamMoi],
    [`${catalog}/${maSanPham}/trang-thai`, 'PATCH', { trangThai: 'Ngừng bán' }],
  ];
  for (const [path, method, body] of operations) {
    assert.equal((await request(path, { method, body })).status, 401);
    for (const session of [clerk, admin]) {
      assert.equal((await request(path, { ...session, method, body })).status, 403);
    }
  }
  assert.deepEqual(await list({ tuKhoa: sanPhamMoi.tenSanPham }), []);
});

test('QL4 · tạo sản phẩm chưa có tồn và tra cứu được theo mã, tên, loại và trạng thái', async () => {
  const created = await readJson(await request(catalog, { ...manager, body: sanPhamMoi }), 201);
  const sp = await findProduct(sanPhamMoi.tenSanPham);
  assert.equal(sp.maSanPham, created.maSanPham);
  assert.equal(sp.trangThai, 'Đang bán');
  assert.equal(sp.donGia, 79000);
  assert.equal(sp.maAnhDaiDien, null);
  assert.equal(sp.objectKey, null);
  assert.equal(sp.soComboDangBan, 0);
  const byCode = await list({ tuKhoa: sp.maHienThi, loaiSanPham: 'Souvenir', trangThai: 'Đang bán' });
  assert.deepEqual(byCode.map(row => row.maSanPham), [sp.maSanPham]);
  assert.deepEqual(await list({ tuKhoa: sp.tenSanPham, loaiSanPham: 'Bắp' }), []);
  assert.deepEqual(await list({ tuKhoa: sp.tenSanPham, trangThai: 'Ngừng bán' }), []);
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.TON_KHO WHERE MaSanPham = ${sp.maSanPham};`), '0');
});

test('QL4 · nhập thiếu hoặc sai giá, loại và trạng thái không ghi thay đổi', async () => {
  const before = await findProduct(nuoc);
  const path = `${catalog}/${before.maSanPham}`;
  for (const invalid of [{ tenSanPham: '   ' }, { donGia: 0 }, { donGia: -1 }, { donGia: 12000.001 }, { loaiSanPham: 'Không có' }]) {
    const body = { ...sanPhamMoi, tenSanPham: 'CI Danh mục Không được tạo', ...invalid };
    assert.equal((await request(catalog, { ...manager, body })).status, 400);
    assert.equal((await request(path, { ...manager, method: 'PUT', body })).status, 400);
  }
  assert.equal((await request(path + '/trang-thai', {
    ...manager, method: 'PATCH', body: { trangThai: 'Không có' },
  })).status, 400);
  assert.deepEqual(await list({ tuKhoa: 'CI Danh mục Không được tạo' }), []);
  assert.deepEqual(await findProduct(nuoc), before);
});

test('QL4 · tệp thay ảnh sai định dạng giữ lại ảnh hiện tại', async () => {
  const { maSanPham } = await readJson(await request(catalog, {
    ...manager, body: { ...sanPhamMoi, tenSanPham: sanPhamMoi.tenSanPham + ' có ảnh' },
  }), 201);
  assert.ok(Number.isSafeInteger(maSanPham) && maSanPham > 0);
  const objectKey = `ci/danh-muc/${maSanPham}/anh.webp`;
  const maAnh = Number(runSql(`
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    EXEC dbo.sp_GanTepAnh @LoaiDoiTuong = 1, @MaDoiTuong = ${maSanPham},
        @Bucket = 'cinemax-ci', @ObjectKey = '${objectKey}', @LoaiMime = 'image/webp',
        @DungLuongByte = 500, @ChieuRongPx = 64, @ChieuCaoPx = 64, @TenTepGoc = N'anh.webp';
    COMMIT TRANSACTION;
  `));
  assert.ok(maAnh > 0);
  const before = await findProduct(sanPhamMoi.tenSanPham + ' có ảnh');
  assert.equal(before.maAnhDaiDien, maAnh);
  assert.equal(before.objectKey, objectKey);

  const file = new FormData();
  file.append('file', new Blob(['không phải ảnh'], { type: 'text/plain' }), 'tep.txt');
  const url = `/api/tep-anh/san-pham/${maSanPham}`;
  assert.equal((await request(url, { ...clerk, body: file })).status, 403);
  assert.equal((await request(url, { ...manager, body: file })).status, 415);
  assert.deepEqual(await findProduct(before.tenSanPham), before);
});

test('QL4 · sửa giá, ngừng bán lẻ và bán lại mà vẫn giữ combo và hóa đơn đã thu', async () => {
  const sp = await findProduct(nuoc);
  const path = `${catalog}/${sp.maSanPham}`;
  function giaHoaDonDaThu() {
    return runSql(`
      SET NOCOUNT ON;
      SELECT CONCAT(h.MaHoaDon, '|', h.TrangThai, '|', h.TongThanhToan, '|', ct.DonGia, '|', ct.SoLuong)
      FROM dbo.CHI_TIET_DON_HANG ct
      JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang = ct.MaDonHang
      JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
      WHERE ct.MaSanPham = ${sp.maSanPham} AND h.TrangThai = N'Đã thanh toán'
      ORDER BY h.MaHoaDon, ct.MaChiTiet;
    `);
  }
  const { maDonHang } = await readJson(await request('/api/dichvu/phieu', {
    ...clerk, body: { mon: [{ maSanPham: sp.maSanPham, soLuong: 1 }] },
  }), 201);
  await readJson(await request(`/api/dichvu/phieu/${maDonHang}/thanh-toan`, {
    ...clerk, body: { phuongThuc: 'Tiền mặt', soTien: sp.donGia },
  }), 200);
  const history = giaHoaDonDaThu();
  assert.ok(history, 'Phải có hóa đơn đã thanh toán chứa món lẻ này');
  const docQuay = () => request(counter, clerk).then(res => readJson(res, 200));
  const before = await docQuay();
  const combo = before.find(row => row.ten === 'CI Danh mục Combo Nước');
  assert.ok(combo?.soLuongCoTheBan > 0);
  assert.ok(sp.soComboDangBan > 0);

  try {
    await readJson(await request(path, {
      ...manager, method: 'PUT',
      body: { tenSanPham: nuoc, loaiSanPham: 'Nước', donViTinh: 'Ly', donGia: 41000 },
    }), 200);
    assert.equal((await docQuay()).find(row => row.maSanPham === sp.maSanPham)?.donGia, 41000);

    await setStatus(sp.maSanPham, 'Ngừng bán');
    await setStatus(sp.maSanPham, 'Ngừng bán');
    const stopped = await findProduct(nuoc);
    assert.equal(stopped.trangThai, 'Ngừng bán');
    assert.equal(stopped.soComboDangBan, sp.soComboDangBan);
    const after = await docQuay();
    assert.ok(!after.some(row => row.maSanPham === sp.maSanPham));
    assert.deepEqual(after.find(row => row.maCombo === combo.maCombo), combo);
    assert.equal((await request('/api/dichvu/phieu', {
      ...clerk, body: { mon: [{ maSanPham: sp.maSanPham, soLuong: 1 }] },
    })).status, 400);
    assert.equal(giaHoaDonDaThu(), history);

    await setStatus(sp.maSanPham, 'Đang bán');
    assert.equal((await docQuay()).find(row => row.maSanPham === sp.maSanPham)?.donGia, 41000);
  } finally {
    await setStatus(sp.maSanPham, sp.trangThai);
    await readJson(await request(path, {
      ...manager, method: 'PUT', body: {
        tenSanPham: nuoc, loaiSanPham: sp.loaiSanPham, donViTinh: sp.donViTinh, donGia: sp.donGia,
      },
    }), 200);
  }
});

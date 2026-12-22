import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { installServiceCounterProcedures, login, readJson, request, runSql } from './test-support.mjs';

const catalog = '/api/dichvu/quan-ly/danh-muc/san-pham';
const comboCatalog = '/api/dichvu/quan-ly/danh-muc/combo';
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
  const docQuay = await readJson(await request(counter, clerk), 200);
  assert.equal(docQuay.find(row => row.maSanPham === sp.maSanPham)?.objectKey, null);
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
  const docQuay = await readJson(await request(counter, clerk), 200);
  assert.equal(docQuay.find(row => row.maSanPham === maSanPham)?.objectKey, objectKey);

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

test('QL5 · chỉ quản lý được xem, tạo, sửa và đổi trạng thái combo', async () => {
  const { maSanPham } = await findProduct(nuoc);
  const body = { tenCombo: 'CI Combo phân quyền', giaCombo: 75000, thanhPhan: [{ maSanPham, soLuong: 2 }] };
  const operations = [
    [comboCatalog, 'GET'],
    [`${comboCatalog}/1`, 'GET'],
    [comboCatalog, 'POST', body],
    [`${comboCatalog}/1`, 'PUT', body],
    [`${comboCatalog}/1/trang-thai`, 'PATCH', { trangThai: 'Ngừng bán' }],
  ];
  for (const [path, method, payload] of operations) {
    assert.equal((await request(path, { method, body: payload })).status, 401);
    for (const session of [clerk, admin]) {
      assert.equal((await request(path, { ...session, method, body: payload })).status, 403);
    }
  }
});

test('QL5 · chỉ quản lý được cập nhật ảnh combo và tệp sai giữ ảnh hiện tại', async () => {
  const { maSanPham } = await readJson(await request(catalog, {
    ...manager, body: { ...sanPhamMoi, tenSanPham: 'CI Sản phẩm cho combo thử ảnh ' + randomUUID() },
  }), 201);
  const { maCombo } = await readJson(await request(comboCatalog, {
    ...manager, body: { tenCombo: 'CI Combo thử ảnh', giaCombo: 65000, thanhPhan: [{ maSanPham, soLuong: 2 }] },
  }), 201);
  const docQuay = () => request(counter, clerk).then(res => readJson(res, 200));
  assert.equal((await docQuay()).find(row => row.maCombo === maCombo)?.objectKey, null);
  const objectKey = `dich-vu/combo/${maCombo}/anh-cu.webp`;
  const maAnh = Number(runSql(`
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    EXEC dbo.sp_GanTepAnh @LoaiDoiTuong = 2, @MaDoiTuong = ${maCombo},
        @Bucket = 'cinemax-ci', @ObjectKey = '${objectKey}', @LoaiMime = 'image/webp',
        @DungLuongByte = 500, @ChieuRongPx = 64, @ChieuCaoPx = 64, @TenTepGoc = N'anh-cu.webp';
    COMMIT TRANSACTION;
  `));
  assert.ok(maAnh > 0);

  const url = `/api/tep-anh/combo/${maCombo}`;
  const file = new FormData();
  file.append('file', new Blob(['không phải ảnh'], { type: 'text/plain' }), 'tep.txt');
  assert.equal((await request(url, { method: 'PUT', body: file })).status, 401);
  assert.equal((await request(url, { ...clerk, method: 'PUT', body: file })).status, 403);
  assert.equal((await request(url, { ...manager, method: 'PUT', body: file })).status, 415);

  const combo = await readJson(await request(`${comboCatalog}/${maCombo}`, manager), 200);
  assert.equal(combo.maAnhDaiDien, maAnh);
  assert.equal(combo.objectKey, objectKey);
  const comboQuay = (await docQuay()).find(row => row.maCombo === maCombo);
  assert.equal(comboQuay?.objectKey, objectKey);
  assert.equal(comboQuay.thanhPhan[0].maSanPham, maSanPham);
});

test('QL5 · quản lý thành phần, lọc theo trạng thái và bảo toàn combo khi sửa sai', async () => {
  const { maSanPham } = await findProduct(nuoc);
  const { maSanPham: maLy } = await readJson(await request(catalog, {
    ...manager, body: { ...sanPhamMoi, tenSanPham: 'CI Ly cho combo ' + randomUUID() },
  }), 201);
  const body = {
    tenCombo: 'CI Combo hai món ' + randomUUID(), giaCombo: 75000, moTa: '  Combo thử nghiệm  ',
    thanhPhan: [{ maSanPham, soLuong: 2 }, { maSanPham: maLy, soLuong: 1 }, { maSanPham, soLuong: 3 }],
  };
  const created = await request(comboCatalog, { ...manager, body });
  const { maCombo } = await readJson(created, 201);
  const path = `${comboCatalog}/${maCombo}`;
  assert.equal(new URL(created.headers.get('location')).pathname, path);
  const readCombo = () => request(path, manager).then(res => readJson(res, 200));
  const saveCombo = payload => request(path, { ...manager, method: 'PUT', body: payload });
  const setComboStatus = trangThai => request(`${path}/trang-thai`, { ...manager, method: 'PATCH', body: { trangThai } });
  const listCombos = trangThai => request(`${comboCatalog}?${new URLSearchParams({ tuKhoa: body.tenCombo, trangThai })}`, manager)
    .then(res => readJson(res, 200));

  const original = await readCombo();
  assert.equal(original.trangThai, 'Đang bán');
  assert.equal(original.moTa, 'Combo thử nghiệm');
  assert.equal(original.giaComboVanBan, '75000.00');
  assert.equal(original.objectKey, null);
  assert.deepEqual(original.thanhPhan.map(row => [row.maSanPham, row.soLuong]), [[maSanPham, 5], [maLy, 1]]);
  assert.deepEqual(await listCombos('Đang bán'), [original]);
  for (const invalid of [
    { giaCombo: 0 }, { giaCombo: 75000.001 }, { thanhPhan: [] }, { thanhPhan: [null] },
    { thanhPhan: [{ maSanPham, soLuong: 0 }] },
    { thanhPhan: [{ maSanPham: 2147483647, soLuong: 1 }] },
    { thanhPhan: [{ maSanPham, soLuong: 2147483647 }, { maSanPham, soLuong: 1 }] },
  ]) {
    const invalidBody = { ...body, tenCombo: 'CI Combo không được lưu', ...invalid };
    assert.equal((await saveCombo(invalidBody)).status, 400);
    assert.equal((await request(comboCatalog, { ...manager, body: invalidBody })).status, 400);
  }
  assert.deepEqual(await readCombo(), original);
  const duLieuLoi = new URLSearchParams({ tuKhoa: 'CI Combo không được lưu' });
  assert.deepEqual(await readJson(await request(`${comboCatalog}?${duLieuLoi}`, manager), 200), []);

  await readJson(await setComboStatus('Ngừng bán'), 200);
  assert.deepEqual(await listCombos('Đang bán'), []);
  await readJson(await saveCombo({ ...body, giaCombo: 79000, moTa: '', thanhPhan: [{ maSanPham: maLy, soLuong: 2 }] }), 200);
  const changed = await readCombo();
  assert.equal(changed.trangThai, 'Ngừng bán');
  assert.equal(changed.giaCombo, 79000);
  assert.equal(changed.moTa, null);
  assert.deepEqual(changed.thanhPhan.map(row => [row.maSanPham, row.soLuong]), [[maLy, 2]]);
  assert.deepEqual(await listCombos('Ngừng bán'), [changed]);
  assert.equal((await setComboStatus('Hủy')).status, 400);
  await readJson(await setComboStatus('Đang bán'), 200);
  assert.equal((await readCombo()).trangThai, 'Đang bán');
  assert.equal((await request(`${comboCatalog}/2147483647`, manager)).status, 404);
  assert.equal((await request(`${comboCatalog}/2147483647`, { ...manager, method: 'PUT', body })).status, 404);
  assert.equal((await request(`${comboCatalog}/2147483647/trang-thai`, {
    ...manager, method: 'PATCH', body: { trangThai: 'Đang bán' },
  })).status, 404);
});

test('QL5 · đổi công thức và ngừng bán vẫn hoàn đúng tồn đã trừ cho phiếu cũ', async () => {
  const { maSanPham } = await findProduct(nuoc);
  const body = {
    tenCombo: 'CI Combo đổi công thức ' + randomUUID(), giaCombo: 65000,
    thanhPhan: [{ maSanPham, soLuong: 2 }],
  };
  const { maCombo } = await readJson(await request(comboCatalog, { ...manager, body }), 201);
  const path = `${comboCatalog}/${maCombo}`;
  const stock = () => Number(runSql(`SET NOCOUNT ON;
    SELECT k.SoLuongTon FROM dbo.TON_KHO k
    JOIN dbo.CUM_RAP r ON r.MaCumRap = k.MaCumRap
    WHERE k.MaSanPham = ${maSanPham} AND r.TenCumRap = N'CineMax CI Danh mục';`));
  const initialStock = stock();
  assert.ok(initialStock >= 2);
  const buy = () => request('/api/dichvu/phieu', { ...clerk, body: { mon: [{ maCombo, soLuong: 1 }] } });
  const { maDonHang } = await readJson(await buy(), 201);
  assert.equal(stock(), initialStock - 2);
  await readJson(await request(path, {
    ...manager, method: 'PUT', body: { ...body, giaCombo: 89000, thanhPhan: [{ maSanPham, soLuong: 1 }] },
  }), 200);
  await readJson(await request(`${path}/trang-thai`, {
    ...manager, method: 'PATCH', body: { trangThai: 'Ngừng bán' },
  }), 200);
  const taiQuay = await readJson(await request(counter, clerk), 200);
  assert.ok(!taiQuay.some(row => row.maCombo === maCombo));
  assert.equal((await buy()).status, 400);
  assert.equal(runSql(`SET NOCOUNT ON; SELECT DonGia FROM dbo.CHI_TIET_DON_HANG WHERE MaDonHang = ${maDonHang};`), '65000.00');
  await readJson(await request(`/api/dichvu/phieu/${maDonHang}/huy`, { ...clerk, method: 'POST' }), 200);
  assert.equal(stock(), initialStock);
});

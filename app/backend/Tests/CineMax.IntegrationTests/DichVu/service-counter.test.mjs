
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { installServiceCounterProcedures, login, readJson, request, runSql } from './test-support.mjs';

const path = '/api/dichvu';
const choThu = 'Chờ thanh toán';
const daThu = 'Đã thanh toán';
const daGiao = 'Đã giao';
const daHuy = 'Đã hủy';
const bap = 'CI DV Bắp rang';
const nuoc = 'CI DV Nước ngọt';
const combo = 'CI DV Combo Đôi';
const tienMat = 'CI DV Tiền mặt';
const chuyenKhoan = 'CI DV Chuyển khoản';
const dongThoiDuHang = 'CI DV Hai quầy đủ hàng';
const dongThoiThieuHang = 'CI DV Hai quầy tranh hàng';
const thuHoacHuy = 'CI DV Thu tiền hoặc hủy';

let nvA1;
let nvA2;
let nvB;
let admin;
let rapA;
let rapB;
let danhMuc;
let hoaDonMau;

function goi(endpoint, session, options) {
  return request(path + endpoint, { cookie: session?.cookie, ...options });
}

function lap(session, ...mon) {
  return goi('/phieu', session, { body: { mon } });
}

function huy(session, maDonHang) {
  return goi(`/phieu/${maDonHang}/huy`, session, { method: 'POST' });
}

function thu(session, maDonHang, soTien, phuongThuc = 'Tiền mặt') {
  return goi(`/phieu/${maDonHang}/thanh-toan`, session, { body: { phuongThuc, soTien } });
}

function maMuc(ten) {
  const muc = danhMuc.find(muc => muc.ten === ten);
  assert.ok(muc, ten);
  return muc;
}

function dong(ten, soLuong) {
  const { maSanPham, maCombo } = maMuc(ten);
  return { maSanPham, maCombo, soLuong };
}

function id(so) {
  assert.ok(Number.isInteger(so) && so > 0, 'Mã dữ liệu thử phải là số nguyên dương');
  return so;
}

function docSql(query) {
  return runSql(`SET NOCOUNT ON;\n${query}\nGO\n`);
}

function ton(ten, rap = rapA) {
  return Number(docSql(`SELECT SoLuongTon FROM dbo.TON_KHO
    WHERE MaCumRap = ${id(rap)} AND MaSanPham = ${id(maMuc(ten).maSanPham)};`));
}

function bienDong(maDonHang) {
  const result = docSql(`
    SELECT CONCAT(b.LoaiBienDong, '|', b.MaSanPham, '|', SUM(b.SoLuong))
    FROM dbo.BIEN_DONG_KHO b
    JOIN dbo.CHI_TIET_DON_HANG c ON b.MaChiTiet = c.MaChiTiet
    WHERE c.MaDonHang = ${id(maDonHang)}
    GROUP BY b.LoaiBienDong, b.MaSanPham
    ORDER BY b.LoaiBienDong, b.MaSanPham;
  `);
  return result ? Object.fromEntries(result.split(/\r?\n/).map(line => {
    const [loai, ma, soLuong] = line.split('|');
    return [loai + '|' + ma, Number(soLuong)];
  })) : {};
}

function phieuSql(maDonHang) {
  const [trangThai, hoaDon, khachHang, giaoLuc] = docSql(`
    SELECT CONCAT(TrangThai, '|', MaHoaDon, '|', MaKhachHang, '|', CONVERT(VARCHAR(19), ThoiDiemGiao, 126))
    FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang = ${id(maDonHang)};
  `).split('|');
  assert.ok(trangThai, 'Phiếu phải tồn tại');
  return { trangThai, maHoaDon: hoaDon ? Number(hoaDon) : null, maKhachHang: khachHang ? Number(khachHang) : null, giaoLuc };
}

function soDong(table, condition = '') {
  return Number(docSql(`SELECT COUNT(*) FROM dbo.${table} ${condition};`));
}

function kiemTraHoaDonDaThu(maHoaDon, soTien, phuongThuc) {
  const hoaDon = docSql(`
    SELECT CONCAT(TrangThai, '|', CONVERT(INT, TongThanhToan), '|', IIF(NgayXuat IS NULL, 0, 1))
    FROM dbo.HOA_DON WHERE MaHoaDon = ${id(maHoaDon)};
  `);
  assert.equal(hoaDon, `Đã thanh toán|${soTien}|1`);
  const thanhToan = docSql(`
    SELECT CONCAT(TrangThai, '|', PhuongThuc, '|', CONVERT(INT, SoTien))
    FROM dbo.THANH_TOAN WHERE MaHoaDon = ${id(maHoaDon)};
  `);
  assert.equal(thanhToan, `Thành công|${phuongThuc}|${soTien}`, 'Hóa đơn có đúng một khoản thu');
}

before(async () => {
  installServiceCounterProcedures();
  const rows = runSql(readFileSync(new URL('./service-counter.fixture.sql', import.meta.url)));
  hoaDonMau = Object.fromEntries(rows.split(/\r?\n/).map(line => {
    const [ten, ...giaTri] = line.split('|');
    return [ten, giaTri.map(Number)];
  }));
  [rapA, rapB] = hoaDonMau.branches;
  [nvA1, nvA2, nvB, admin] = await Promise.all([
    login('ci.dv.a1', 'DichVu'), login('ci.dv.a2', 'DichVu'),
    login('ci.dv.b', 'DichVu'), login('admin', 'QuanTri'),
  ]);
  assert.equal(nvA1.tenCumRap, 'CineMax CI Dịch vụ A');
  assert.equal(nvA2.tenCumRap, nvA1.tenCumRap);
  assert.equal(nvB.tenCumRap, 'CineMax CI Dịch vụ B');
  danhMuc = await readJson(await goi('/danh-muc', nvA1), 200);
});

test('DV2 · Chỉ nhân viên dịch vụ được lập phiếu, danh mục tính tồn theo rạp và thành phần combo', async () => {
  assert.equal((await lap(null, dong(bap, 1))).status, 401);
  assert.equal((await lap(admin, dong(bap, 1))).status, 403);
  const mucComboA = maMuc(combo);
  assert.deepEqual(Object.fromEntries(mucComboA.thanhPhan.map(mon => [mon.tenSanPham, mon.soLuongCan])), {
    [bap]: 2, [nuoc]: 1,
  });
  assert.equal(mucComboA.soLuongCoTheBan, 5);
  const mucB = await readJson(await goi('/danh-muc', nvB), 200);
  assert.equal(mucB.find(muc => muc.ten === bap).soLuongCoTheBan, 1);
  assert.equal(mucB.find(muc => muc.ten === combo).soLuongCoTheBan, 0);
});

test('DV2 · Thiếu tồn sau khi cộng món lẻ và combo thì từ chối cả phiếu', async () => {
  const bang = ['DON_HANG_DICH_VU', 'CHI_TIET_DON_HANG', 'HOA_DON', 'BIEN_DONG_KHO'];
  const truoc = bang.map(ten => soDong(ten));
  const result = await readJson(await lap(nvA1, dong(combo, 2), dong(bap, 7)), 409);
  assert.equal(result.maKetQua, 'KHONG_DU_TON');
  assert.deepEqual(bang.map(ten => soDong(ten)), truoc);
  assert.deepEqual([ton(bap), ton(nuoc)], [10, 6]);
});

test('DV2 · Lập phiếu khách vãng lai trừ kho ngay, hủy trước thu tiền hoàn đúng một lần', async () => {
  const soHoaDon = soDong('HOA_DON');
  const { maDonHang } = await readJson(await lap(nvA1, dong(combo, 1), dong(bap, 2), dong(nuoc, 1)), 201);
  assert.deepEqual(phieuSql(maDonHang), { trangThai: choThu, maHoaDon: null, maKhachHang: null, giaoLuc: '' });
  assert.equal(soDong('HOA_DON'), soHoaDon);
  const { phieu } = await readJson(await goi(`/phieu/${maDonHang}/thanh-toan`, nvA1), 200);
  assert.equal(phieu.tongTien, 288000);
  assert.deepEqual([ton(bap), ton(nuoc), ton(bap, rapB), ton(nuoc, rapB)], [6, 4, 1, 8]);
  const maBap = id(maMuc(bap).maSanPham);
  const maNuoc = id(maMuc(nuoc).maSanPham);
  const daTru = { ['Bán|' + maBap]: 4, ['Bán|' + maNuoc]: 2 };
  assert.deepEqual(bienDong(maDonHang), daTru);
  assert.equal((await huy(nvB, maDonHang)).status, 404);

  // Đổi công thức sau lúc mua. Hủy dựa vào lượng thực tế đã trừ.
  docSql(`SET QUOTED_IDENTIFIER ON;
    UPDATE dbo.CHI_TIET_COMBO SET SoLuong = 3
    WHERE MaCombo = ${id(maMuc(combo).maCombo)} AND MaSanPham = ${maBap};`);
  await readJson(await huy(nvA1, maDonHang), 200);
  const huyLai = await huy(nvA1, maDonHang);
  assert.ok([200, 409].includes(huyLai.status));
  assert.deepEqual(phieuSql(maDonHang), { trangThai: daHuy, maHoaDon: null, maKhachHang: null, giaoLuc: '' });
  assert.equal(soDong('HOA_DON'), soHoaDon);
  assert.deepEqual([ton(bap), ton(nuoc), ton(bap, rapB), ton(nuoc, rapB)], [10, 6, 1, 8]);
  assert.deepEqual(bienDong(maDonHang), { ...daTru, ['Hoàn trả|' + maBap]: 4, ['Hoàn trả|' + maNuoc]: 2 });
});

test('DV2 · Thu thiếu giữ phiếu chờ, thu đủ tiền mặt xuất một hóa đơn và đánh dấu đã giao', async () => {
  const soHoaDon = soDong('HOA_DON');
  const { maDonHang } = await readJson(await lap(nvA1, dong(tienMat, 2)), 201);
  const daTru = { ['Bán|' + maMuc(tienMat).maSanPham]: 2 };
  assert.equal((await thu(nvA1, maDonHang, 45000)).status, 409);
  assert.equal(phieuSql(maDonHang).trangThai, choThu);
  assert.equal(phieuSql(maDonHang).maHoaDon, null);
  assert.equal(soDong('HOA_DON'), soHoaDon);

  const phieu = await readJson(await thu(nvA1, maDonHang, 90000), 200);
  assert.equal(phieu.trangThai, daGiao);
  assert.ok(phieu.thoiDiemGiao);
  assert.equal(phieu.phuongThuc, 'Tiền mặt');
  kiemTraHoaDonDaThu(phieu.maHoaDon, 90000, 'Tiền mặt');

  const lapLai = await readJson(await thu(nvA1, maDonHang, 90000), 200);
  assert.equal(lapLai.maHoaDon, phieu.maHoaDon);
  assert.equal(lapLai.thoiDiemGiao, phieu.thoiDiemGiao);
  assert.equal((await huy(nvA1, maDonHang)).status, 409);
  assert.equal(soDong('HOA_DON'), soHoaDon + 1);
  kiemTraHoaDonDaThu(phieu.maHoaDon, 90000, 'Tiền mặt');
  assert.equal(ton(tienMat), 2);
  assert.deepEqual(bienDong(maDonHang), daTru);
});

test('DV2 · Chưa có xác nhận chuyển khoản thì không phát hành hóa đơn hay giao món', async () => {
  const soHoaDon = soDong('HOA_DON');
  const { maDonHang } = await readJson(await lap(nvA1, dong(chuyenKhoan, 1)), 201);
  // Môi trường Compose chạy Production. Việc gửi chữ QR không chứng minh đã nhận tiền.
  const result = await readJson(await thu(nvA1, maDonHang, 35000, 'QR'), 409);
  assert.equal(result.maKetQua, 'CHUA_CO_CONG_QR');
  assert.equal(phieuSql(maDonHang).trangThai, choThu);
  assert.equal(phieuSql(maDonHang).maHoaDon, null);
  assert.equal(soDong('HOA_DON'), soHoaDon);
});

test('DV2 · Phiên nhân viên còn hiệu lực không được tạo đơn mới tại rạp đã ngừng', async () => {
  const beforeStock = ton(bap, rapB);
  const beforeOrders = soDong('DON_HANG_DICH_VU', `WHERE MaCumRap=${id(rapB)}`);
  // Mô phỏng rạp đã ngừng ở dữ liệu cũ; vẫn giữ quyền xử lý đơn tồn đọng.
  docSql(`UPDATE dbo.CUM_RAP SET TrangThai=N'Tạm ngừng hoạt động' WHERE MaCumRap=${id(rapB)};`);
  try {
    const result = await readJson(await lap(nvB, dong(bap, 1)), 409);
    assert.equal(result.maKetQua, 'RAP_KHONG_HOAT_DONG');
    assert.equal(ton(bap, rapB), beforeStock);
    assert.equal(soDong('DON_HANG_DICH_VU', `WHERE MaCumRap=${id(rapB)}`), beforeOrders);
  } finally {
    docSql(`UPDATE dbo.CUM_RAP SET TrangThai=N'Đang hoạt động' WHERE MaCumRap=${id(rapB)};`);
  }
});

test('DV2 · Hai quầy cùng bán 3 và 4 từ tồn 10, cả hai phiếu thành công và còn 3', async () => {
  const results = await Promise.all([
    lap(nvA1, dong(dongThoiDuHang, 3)),
    lap(nvA2, dong(dongThoiDuHang, 4)),
  ]);
  const ids = await Promise.all(results.map(r => readJson(r, 201)));
  assert.notEqual(ids[0].maDonHang, ids[1].maDonHang);
  assert.equal(ton(dongThoiDuHang), 3);
  for (const [index, phieu] of ids.entries()) {
    assert.deepEqual(bienDong(phieu.maDonHang), { ['Bán|' + maMuc(dongThoiDuHang).maSanPham]: 3 + index });
  }
});

test('DV2 · Hai quầy cùng đòi 4 từ tồn 5, chỉ một phiếu được lập', async () => {
  const soPhieu = soDong('DON_HANG_DICH_VU');
  const results = await Promise.all([
    lap(nvA1, dong(dongThoiThieuHang, 4)),
    lap(nvA2, dong(dongThoiThieuHang, 4)),
  ]);
  assert.deepEqual(results.map(r => r.status).sort((a, b) => a - b), [201, 409]);
  const phieu = await readJson(results.find(r => r.status === 201), 201);
  const tuChoi = await readJson(results.find(r => r.status === 409), 409);
  assert.equal(tuChoi.maKetQua, 'KHONG_DU_TON');
  assert.equal(soDong('DON_HANG_DICH_VU'), soPhieu + 1);
  assert.equal(ton(dongThoiThieuHang), 1);
  assert.deepEqual(bienDong(phieu.maDonHang), { ['Bán|' + maMuc(dongThoiThieuHang).maSanPham]: 4 });
});

test('DV2 · Thu đủ tiền đồng thời với hủy phiếu, chỉ một thao tác làm thay đổi trạng thái', async () => {
  const { maDonHang } = await readJson(await lap(nvA1, dong(thuHoacHuy, 1)), 201);
  const [daThanhToan, daHuyPhieu] = await Promise.all([thu(nvA1, maDonHang, 45000), huy(nvA2, maDonHang)]);
  assert.deepEqual([daThanhToan.status, daHuyPhieu.status].sort((a, b) => a - b), [200, 409]);
  const phieu = phieuSql(maDonHang);
  const ma = maMuc(thuHoacHuy).maSanPham;
  if (daThanhToan.ok) {
    assert.equal(phieu.trangThai, daGiao);
    kiemTraHoaDonDaThu(phieu.maHoaDon, 45000, 'Tiền mặt');
    assert.equal(ton(thuHoacHuy), 3);
    assert.deepEqual(bienDong(maDonHang), { ['Bán|' + ma]: 1 });
  } else {
    assert.equal(phieu.trangThai, daHuy);
    assert.equal(phieu.maHoaDon, null);
    assert.equal(ton(thuHoacHuy), 4);
    assert.deepEqual(bienDong(maDonHang), { ['Bán|' + ma]: 1, ['Hoàn trả|' + ma]: 1 });
  }
});

test('DV1/DV3 · Phiếu mua kèm vé còn chờ thu bị chặn ở quầy dịch vụ', async () => {
  const [maDonHang, maHoaDon] = hoaDonMau.pending;
  const url = `/hoa-don/${maHoaDon}/giao-mon`;
  const truoc = phieuSql(maDonHang);
  const tonTruoc = [ton(bap), ton(nuoc)];
  assert.equal((await goi(url, nvA1)).status, 409);
  assert.equal((await goi(url, nvA1, { method: 'POST' })).status, 409);
  assert.equal((await huy(nvA1, maDonHang)).status, 409);
  assert.equal((await thu(nvA1, maDonHang, 217000)).status, 409);
  assert.deepEqual(phieuSql(maDonHang), truoc);
  assert.deepEqual([ton(bap), ton(nuoc)], tonTruoc);
});

test('DV1/DV3 · Giao đúng rạp từ hóa đơn đã trả, dùng thành phần lúc mua và không trừ tồn thêm', async () => {
  const [maDonHang, maHoaDon, maVe] = hoaDonMau.paid;
  const url = `/hoa-don/${maHoaDon}/giao-mon`;
  const tonTruoc = [ton(bap), ton(nuoc)];
  const lichSu = bienDong(maDonHang);
  const soPhieu = soDong('DON_HANG_DICH_VU');
  assert.equal((await goi(url, nvB)).status, 404);
  assert.equal((await goi(url, nvB, { body: { maVe } })).status, 404);
  assert.equal((await goi('/hoa-don/2147483647/giao-mon', nvA1)).status, 404);

  const phieu = await readJson(await goi(url, nvA1), 200);
  assert.equal(phieu.maDonHang, maDonHang);
  assert.equal(phieu.trangThai, daThu);
  assert.equal(phieu.thoiDiemGiao, null);
  const dongCombo = phieu.cacDong.find(dong => dong.laCombo);
  assert.deepEqual(Object.fromEntries(dongCombo.thanhPhan.map(mon => [mon.tenSanPham, mon.soLuong])), {
    [bap]: 2, [nuoc]: 1,
  });
  const dongLe = phieu.cacDong.find(dong => !dong.laCombo);
  assert.equal(dongLe.tenMon, nuoc);
  assert.equal(dongLe.soLuong, 2);

  const daGiaoLanDau = await readJson(await goi(url, nvA1, { body: { maVe } }), 200);
  assert.equal(daGiaoLanDau.trangThai, daGiao);
  assert.ok(daGiaoLanDau.thoiDiemGiao);
  // SQL lưu thời điểm đến giây. Đợi qua một giây để phát hiện thao tác ghi lại giờ giao.
  await setTimeout(1100);
  const giaoLai = await goi(url, nvA2, { body: { maVe } });
  assert.ok([200, 409].includes(giaoLai.status));
  const docLai = await readJson(await goi(url, nvA1), 200);
  assert.equal(docLai.thoiDiemGiao, daGiaoLanDau.thoiDiemGiao);
  assert.deepEqual([ton(bap), ton(nuoc)], tonTruoc);
  assert.deepEqual(bienDong(maDonHang), lichSu);
  assert.equal(soDong('DON_HANG_DICH_VU'), soPhieu);
});

test('DV3 · Từ chối giao nếu mã vé thuộc hóa đơn khác', {
  todo: 'API giao món hiện chỉ nhận mã hóa đơn, chưa đối chiếu mã vé.',
}, async () => {
  const [maDonHang, maHoaDon] = hoaDonMau['wrong-ticket'];
  const [, , maVeKhac] = hoaDonMau.paid;
  const response = await goi(`/hoa-don/${maHoaDon}/giao-mon`, nvA1, { body: { maVe: maVeKhac } });
  assert.ok(response.status >= 400 && response.status < 500, 'Vé không khớp hóa đơn phải bị từ chối');
  assert.equal(phieuSql(maDonHang).trangThai, daThu);
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

const sql = text => runSql('SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;\n' + text);
const fixture = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const installed = [];
let show, cinema, product, member, demoExpiry;
const cookies = response => response.headers.getSetCookie().map(x => x.split(';')[0]).join('; ');

function charges(booking) {
  assert.match(process.env.COMPOSE_PROJECT_NAME ?? '', /^cinemax-ci-[a-z0-9-]+$/);
  const raw = execFileSync('docker', ['compose', 'exec', '-T', 'api', 'cat',
    '/app/App_Data/cong-thanh-toan-gia-lap/giao-dich.json'], {
    cwd: fileURLToPath(new URL('../../../../../', import.meta.url)), encoding: 'utf8', timeout: 30_000,
  });
  return JSON.parse(raw).filter(row => row.MaHoaDon === booking.maHoaDon);
}

async function loginCashier() {
  const name = sql(`DECLARE @Rap INT=${cinema};\n` + fixture('./online-cashier.fixture.sql'));
  const login = await request('/api/auth/nhan-vien/login', {
    body: { tenDangNhap: name, matKhau: 'CineMax@123' },
  });
  await readJson(login, 200);
  return cookies(login);
}

before(async () => {
  // Phòng riêng để các lượt bán thật của F3 không dùng hết ghế của fixture F2.
  const room = 'Phòng CI F3 ' + randomUUID().slice(0, 8);
  [show, , cinema, product] = sql(fixture('./booking-concessions.fixture.sql')
    .replaceAll('Phòng CI MonKem', room)).split('|').map(Number);
  for (const batch of fixture('./payment-contracts.fixture.sql').split(/^GO\s*$/im)) {
    const name = batch.match(/CREATE PROCEDURE ([\w.]+)/)?.[1];
    if (!name || sql(`SELECT IIF(OBJECT_ID(N'${name}',N'P') IS NULL,0,1);`) === '1') continue;
    sql('GO\n' + batch);
    installed.push(name);
  }
  const auth = await request('/api/auth/khach-hang/login', { body: { tenDangNhap:'ci.f2.01', matKhau:'CineMax@123' } });
  await readJson(auth, 200);
  member = cookies(auth);
  demoExpiry = (await readJson(await request('/api/datve/ping'), 200)).moPhongHetHan;
});
after(() => { for (const name of installed) sql('DROP PROCEDURE ' + name); });

async function book(isMember, saveGuest = true) {
  const seat = Number(sql(`SELECT TOP(1) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND TrangThaiGhe=0 ORDER BY MaGhe DESC;`));
  const res = await request('/api/datve/phieu', { cookie:isMember ? member : undefined,
    body:{ maSuatChieu:show,danhSachMaGhe:[seat],yeuCauDangNhap:isMember } });
  const booking = (await readJson(res,200)).phieuDat;
  const cookie = isMember ? member : cookies(res);
  const path = '/api/datve/phieu/' + booking.maDatVe;
  if (!isMember && saveGuest) await readJson(await request(path+'/khach-vang-lai',{method:'PUT',cookie,
    body:{hoTenKhachVangLai:'QA F3',dienThoaiKhachVangLai:'0931888119'}}),200);
  return {booking,cookie,path,seat};
}
const stock = () => sql(`SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${cinema} AND MaSanPham=${product};`);

test('khi có đủ SP, thu Online và chốt vé tại quầy đều đòi hỏi lưu khách trước', async () => {
  const { booking, path, cookie } = await book(false, false);
  const body = { phuongThuc: 'QR', maYeuCau: randomUUID() };
  const response = await request(path + '/thanh-toan', { cookie, body });
  assert.equal((await readJson(response, 409)).maKetQua, 'CHUA_LUU_THONG_TIN_KHACH');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = ${booking.maHoaDon};`), '0');
  assert.equal(sql(`BEGIN TRANSACTION;
    DECLARE @k VARCHAR(32);
    EXEC datve.sp_CapNhatTrangThaiDatVe ${booking.maDatVe}, N'Đã thanh toán', @k OUTPUT;
    SELECT CONCAT(@k, '|', @@TRANCOUNT, '|', XACT_STATE());
    ROLLBACK;`), 'CHUA_LUU_THONG_TIN_KHACH|1|1');

  const contact = { hoTenKhachVangLai: 'QA Lưu khách', dienThoaiKhachVangLai: '0931888124' };
  const save = () => request(path + '/khach-vang-lai', { method: 'PUT', cookie, body: contact });
  const saved = (await readJson(await save(), 200)).phieuDat;
  const repeated = (await readJson(await save(), 200)).phieuDat;
  assert.ok(saved.maKhachHang > 0);
  assert.equal(repeated.maKhachHang, saved.maKhachHang);
  assert.equal(repeated.thoiGianHetHan, booking.thoiGianHetHan);
  assert.equal(repeated.trangThaiHoaDon, 'Chờ thanh toán');
  const result = await readJson(await request(path + '/thanh-toan', { cookie, body }), 200);
  assert.equal(result.phieuDat.maKhachHang, saved.maKhachHang);
  assert.equal(result.phieuDat.trangThaiPhieu, 'Đã thanh toán');
});

test('thành viên thu đúng vé + món một lần, hai POST đồng thời và xem lại theo phiên',async()=>{
  const {booking,cookie,path,seat}=await book(true);
  const order = (await readJson(await request(path+'/dich-vu',{cookie,body:{danhSachMon:[{maSanPham:product,soLuong:1}],yeuCauDangNhap:true}}),200)).phieuDat;
  const oldStock=stock();
  const body={phuongThuc:'Thẻ',maYeuCau:randomUUID(),yeuCauDangNhap:true};
  const [a,b]=await Promise.all([1,2].map(async()=>readJson(await request(path+'/thanh-toan',{cookie,body}),200)));
  assert.deepEqual([a.maKetQua,b.maKetQua].sort(),['DA_GHI_NHAN','OK']);
  assert.equal(a.maThanhToan,b.maThanhToan);
  assert.equal(a.phieuDat.thanhToan.soTien,order.tongThanhToan);
  assert.match(a.phieuDat.thanhToan.maGiaoDich, /^GD[0-9]{14}[a-f0-9]{12}$/i);
  assert.equal(sql(`SELECT MaGiaoDich FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`),
    a.phieuDat.thanhToan.maGiaoDich);
  // Gửi lại sau commit. TV3 phải trả giao dịch cũ, không bán ghế lần hai.
  assert.equal(charges(booking).length, 1);
  const replay=await readJson(await request(path+'/thanh-toan',{cookie,body}),200);
  assert.equal(replay.maKetQua,'DA_GHI_NHAN');
  assert.equal(replay.maThanhToan,a.maThanhToan);
  assert.equal(a.phieuDat.donDichVu.trangThai,'Đã thanh toán');
  assert.equal(a.phieuDat.danhSachVe[0].trangThai,'Đã xuất');
  assert.equal(stock(),oldStock);
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`),'2');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon} AND MaNhanVien IS NULL;`),'1');
  const rows=await readJson(await request('/api/datve/ve-da-xuat',{cookie}),200);
  assert.ok(rows.some(x=>x.maDatVe===booking.maDatVe));
  assert.equal((await request('/api/datve/ve-da-xuat')).status,401);
  assert.equal((await request(path+'/thanh-toan',{cookie,body:{...body,phuongThuc:'QR'}})).status,409);
});

test('vãng lai thanh toán hoặc hủy cùng lúc, kết quả cuối đồng bộ vé, ghế và tiền', async () => {
  const { booking, path, cookie, seat } = await book(false);
  const [pay, cancel] = await Promise.all([
    request(path + '/thanh-toan', { cookie, body: { phuongThuc: 'Ví điện tử', maYeuCau: randomUUID() } }),
    request(path + '/huy', { cookie, body: {} }),
  ]);
  assert.deepEqual([pay.status, cancel.status].sort(), [200, 409]);
  const final = await readJson(await request(path, { cookie }), 200);
  const sold = pay.status === 200;
  assert.equal(final.trangThaiPhieu, sold ? 'Đã thanh toán' : 'Đã hủy');
  assert.equal(final.trangThaiHoaDon, final.trangThaiPhieu);
  assert.equal(final.danhSachVe[0].trangThai, sold ? 'Đã xuất' : 'Đã hủy');
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`), sold ? '2' : '0');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`), sold ? '1' : '0');
  assert.equal((await request(path, { cookie: member })).status, 403);
  const memberTickets = await readJson(await request('/api/datve/ve-da-xuat', { cookie: member }), 200);
  assert.ok(memberTickets.every(row => row.maDatVe !== booking.maDatVe));
});

test('P1 TV4: Online đã thu nhưng chốt lỗi, chặn quầy và hủy, hết hạn chỉ hoàn một lần', async () => {
  const { booking, cookie, path, seat } = await book(false);
  const cashier = await loginCashier();
  const body = { phuongThuc: 'QR', maYeuCau: randomUUID() };
  const pay = () => request(path + '/thanh-toan', { cookie, body });
  const beforeStock = Number(stock());
  const snacks = { danhSachMon: [{ maSanPham: product, soLuong: 1 }] };
  const order = (await readJson(await request(path + '/dich-vu', { cookie, body: snacks }), 200)).phieuDat;
  const room=Number(sql(`SELECT MaPhong FROM dbo.SUAT_CHIEU WHERE MaSuatChieu=${show};`));
  const old=sql(`SELECT TrangThai FROM dbo.PHONG_CHIEU WHERE MaPhong=${room};`);
  assert.notEqual(old,'Bảo trì');
  try {
    sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Bảo trì' WHERE MaPhong=${room};`);
    const res = await readJson(await pay(), 409);
    assert.equal(res.maKetQua, 'THU_LAI');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`), '0');
    assert.equal(charges(booking).length, 1);
    assert.equal(charges(booking)[0].DaXuLyXong, false);
    assert.equal((await request(path + '/huy', { cookie: member, body: {} })).status, 403);
    const cancel = await request(path + '/huy', { cookie, body: {} });
    assert.equal((await readJson(cancel, 409)).maKetQua, 'DANG_XU_LY_KHOAN_THU');
    const change = await request(path + '/dich-vu', { cookie, body: snacks });
    assert.equal((await readJson(change, 409)).maKetQua, 'DANG_XU_LY_KHOAN_THU');
    const edit = await request(path + '/khach-vang-lai', {
      method: 'PUT', cookie, body: { hoTenKhachVangLai: 'Sửa sau thu', dienThoaiKhachVangLai: '0931888130' },
    });
    assert.equal((await readJson(edit, 409)).maKetQua, 'PHIEU_DANG_THANH_TOAN');
    assert.equal(sql(`SELECT kh.DienThoai FROM dbo.DAT_VE d JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = d.MaKhachHang
      WHERE d.MaDatVe = ${booking.maDatVe};`), '0931888119');
    assert.equal(Number(stock()), beforeStock - 1);
    assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`), '1');
    // Duy trì lỗi bán ghế đến khi hết hạn để job không thể chốt giữa hai lần thử.
    // Kiểm tra đúng mã chặn khoản thu, không chấp nhận lỗi phòng bảo trì.
    for (const phuongThuc of ['Tiền mặt', 'QR']) {
      const counter = await request('/api/quay/phieu/' + booking.maHoaDon + '/thanh-toan', {
        cookie: cashier, body: { phuongThuc, soTienKhachDua: phuongThuc === 'QR' ? null : order.tongThanhToan },
      });
      assert.equal((await readJson(counter, 409)).maKetQua, 'CO_GIAO_DICH_ONLINE_CHO_XU_LY');
    }
    assert.equal(charges(booking).length, 1);
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`), '0');
    assert.equal((await request(path+'/huy',{body:{moPhongHetHan:true,yeuCauDangNhap:true}})).status,401);
    if (demoExpiry) {
      assert.equal((await request(path+'/huy',{cookie:member,body:{moPhongHetHan:true}})).status,403);
      await readJson(await request(path+'/huy',{cookie,body:{moPhongHetHan:true}}),200);
    } else {
      assert.equal((await request(path+'/huy',{cookie,body:{moPhongHetHan:true}})).status,404);
      sql(`UPDATE dbo.DAT_VE SET ThoiGianHetHan=ThoiGianDat WHERE MaDatVe=${booking.maDatVe} AND KenhDat=N'Online';
        EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe=${booking.maDatVe};`);
    }
    // F2 thu hồi phiên vãng lai. Chỉ job backend được phép phục hồi bằng biên nhận cổng.
    assert.equal((await pay()).status, 403);
    const deadline = Date.now() + 85_000;
    let receipts = charges(booking);
    while (!receipts[0]?.DaXuLyXong && Date.now() < deadline) {
      await delay(2000);
      receipts = charges(booking);
    }
    assert.equal(receipts.length, 1);
    const [receipt] = receipts;
    assert.equal(receipt.DaXuLyXong, true);
    assert.equal(receipt.KetQuaXuLy, 'DA_CHUYEN_HOAN');
    assert.match(receipt.MaGiaoDich, /^GD[0-9]{14}[a-f0-9]{12}$/i);
    // Phát lại sau khi job đã commit nhưng chưa kịp trả kết quả cũng không nhân đôi.
    assert.equal(sql(`DECLARE @k VARCHAR(32), @tt INT, @ngay DATETIME2(0);
      SELECT @ngay=NgayLap FROM dbo.HOA_DON WHERE MaHoaDon=${booking.maHoaDon};
      EXEC datve.sp_ChotThanhToanOnline ${booking.maDatVe},${booking.maHoaDon},@ngay,
        '${receipt.MaGiaoDich}',N'QR',${order.tongThanhToan},@k OUTPUT,@tt OUTPUT;
      SELECT @k;`), 'DA_CHUYEN_HOAN');
    assert.equal(Number(stock()), beforeStock);
    assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`), '0');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${booking.maHoaDon} AND SoTienDaThu=${order.tongThanhToan} AND TrangThai=N'Chờ duyệt';`),'1');
    assert.equal(sql(`SELECT TrangThai FROM dbo.DAT_VE WHERE MaDatVe=${booking.maDatVe};`),'Hết hạn');
  } finally {sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'${old.replaceAll("'","''")}' WHERE MaPhong=${room};`);}
});

// Chỉ thay đổi SP mô phỏng do chính suite này cài trên Docker CI.
const mealProcedure = 'dv.sp_ChotDonMonKemVeOnline';
function configureMealFixture(step = '') {
  assert.ok(installed.includes(mealProcedure));
  const batch = fixture('./payment-contracts.fixture.sql').split(/^GO\s*$/im)
    .find(part => part.includes('CREATE PROCEDURE ' + mealProcedure));
  sql('GO\n' + batch.replace('CREATE PROCEDURE', 'ALTER PROCEDURE')
    .replace('SET NOCOUNT ON;', 'SET NOCOUNT ON;\n' + step));
}

async function snackBooking() {
  const item = await book(false);
  await readJson(await request(item.path + '/dich-vu', {
    cookie: item.cookie, body: { danhSachMon: [{ maSanPham: product, soLuong: 1 }] },
  }), 200);
  return { ...item, body: { phuongThuc: 'QR', maYeuCau: randomUUID() } };
}

async function waitUntil(check, timeout, message, interval = 250) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) assert.fail(message);
    await delay(interval);
  }
}

test('đóng kết nối HTTP khi đang chốt món vẫn commit SQL và xác nhận cổng', async t => {
  if (!installed.includes(mealProcedure)) return t.skip('Không can thiệp SP thật của TV4');
  const { booking, path, cookie, body } = await snackBooking();
  const controller = new AbortController();
  const count = hint => sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN ${hint} WHERE MaHoaDon=${booking.maHoaDon};`);
  configureMealFixture("WAITFOR DELAY '00:00:04';");
  try {
    const response = fetch(new URL(path + '/thanh-toan', process.env.CINEMAX_TEST_API ?? 'http://127.0.0.1:5090'), {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: controller.signal,
    }).then(r => r.status, err => err.name);
    // Chỉ dùng đọc bẩn trong test để ngắt HTTP sau khi ghi thu và trước commit.
    await waitUntil(() => count('WITH (READUNCOMMITTED)') === '1', 8000, 'Chưa vào bước chốt');
    assert.equal(charges(booking)[0].DaXuLyXong, false);
    controller.abort();
    assert.equal(await response, 'AbortError');
    await waitUntil(() => charges(booking)[0]?.DaXuLyXong, 10_000, 'Đóng tab làm mất bước chốt');
    assert.equal(count(''), '1');
    assert.equal(charges(booking)[0].KetQuaXuLy, 'OK');
  } finally {
    controller.abort();
    configureMealFixture();
  }
  const replay = await readJson(await request(path + '/thanh-toan', { cookie, body }), 200);
  assert.equal(replay.maKetQua, 'DA_GHI_NHAN');
  assert.equal(replay.phieuDat.donDichVu.trangThai, 'Đã thanh toán');
  assert.equal(replay.phieuDat.danhSachVe[0].trangThai, 'Đã xuất');
  assert.equal(charges(booking).length, 1);
  assert.equal(count(''), '1');
});

test('job ghi log khi giao dịch đầu lỗi SQL, vẫn chốt giao dịch sau trong cùng lượt', async t => {
  if (!installed.includes(mealProcedure)) return t.skip('Không can thiệp SP thật của TV4');
  const first = await snackBooking();
  const next = await snackBooking();
  const pay = ({ path, cookie, body }) => request(path + '/thanh-toan', { cookie, body });
  configureMealFixture("SET @MaKetQua = 'THU_LAI'; RETURN;");
  try {
    for (const item of [first, next]) {
      assert.equal((await readJson(await pay(item), 409)).maKetQua, 'THU_LAI');
      assert.equal(charges(item.booking)[0].DaXuLyXong, false);
    }
    const [pending] = charges(first.booking);
    configureMealFixture(`IF @MaHoaDon = ${first.booking.maHoaDon} THROW 51943, N'CI lỗi chốt món', 1;`);
    await waitUntil(() => charges(next.booking)[0]?.DaXuLyXong, 85_000, 'Giao dịch sau bị chặn', 2000);
    assert.equal(charges(first.booking)[0].DaXuLyXong, false);
    assert.equal(charges(next.booking)[0].KetQuaXuLy, 'OK');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${first.booking.maHoaDon};`), '0');
    assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${next.booking.maHoaDon};`), '1');
    const logs = execFileSync('docker', ['compose', 'logs', '--no-color', '--tail', '400', 'api'], {
      cwd: fileURLToPath(new URL('../../../../../', import.meta.url)), encoding: 'utf8', timeout: 30_000,
    });
    assert.ok(logs.includes(pending.MaGiaoDich), 'Thiếu log kèm mã giao dịch lỗi');
  } finally {
    configureMealFixture();
  }
  assert.equal((await readJson(await pay(first), 200)).maKetQua, 'OK');
  assert.equal((await readJson(await pay(next), 200)).maKetQua, 'DA_GHI_NHAN');
  for (const item of [first, next]) {
    assert.equal(charges(item.booking).length, 1);
    assert.equal(charges(item.booking)[0].DaXuLyXong, true);
  }
});

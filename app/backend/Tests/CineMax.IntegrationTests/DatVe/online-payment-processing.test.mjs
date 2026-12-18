import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { readJson, request } from '../DichVu/test-support.mjs';
import { charges, loginStaff, setupCheckout, sql, waitUntil } from './online-payment-support.mjs';

let show, cinema, product, popcorn, combo, member, demoExpiry, book;
before(async () => {
  ({ show, cinema, product, popcorn, combo, member, demoExpiry, book } = await setupCheckout());
});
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
  const cashier = await loginStaff(cinema);
  const body = { phuongThuc: 'QR', maYeuCau: randomUUID() };
  const pay = () => request(path + '/thanh-toan', { cookie, body });
  const beforeStock = Number(stock());
  const snacks = { danhSachMon: [{ maSanPham: product, soLuong: 1 }] };
  const order = (await readJson(await request(path + '/dich-vu', { cookie, body: snacks }), 200)).phieuDat;
  const room=Number(sql(`SELECT MaPhong FROM dbo.SUAT_CHIEU WHERE MaSuatChieu=${show};`));
  const old=sql(`SELECT TrangThai FROM dbo.PHONG_CHIEU WHERE MaPhong=${room};`);
  assert.notEqual(old,'Bảo trì');
  const lookup = '/api/datve/hoan-tre/' + booking.maDatVe;
  const prepare = auth => request(lookup + '/chuan-bi', { cookie: auth, body: { maYeuCau: body.maYeuCau } });
  for (const auth of [undefined, member, cookie + 'invalid']) assert.equal((await prepare(auth)).status, 403);
  const ready = await prepare(cookie);
  assert.equal(ready.status, 204);
  const header = ready.headers.getSetCookie().find(x => x.startsWith('cinemax.kh.hoan.'));
  assert.match(header, /httponly/i);
  assert.match(header, /max-age=2592000/i);
  const proof = header.split(';')[0];
  try {
    sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Bảo trì' WHERE MaPhong=${room};`);
    const res = await readJson(await pay(), 409);
    assert.equal(res.maKetQua, 'THU_LAI');
    assert.equal(res.choDoiSoat, true);
    assert.equal((await readJson(await request(path, { cookie }), 200)).choDoiSoat, true);
    const lookupTicket = dienThoai => request(path + '/tra-cuu-ve', { cookie, body: { dienThoai } });
    assert.equal((await lookupTicket('0931888118')).status, 403);
    assert.equal((await readJson(await lookupTicket('0931888119'), 200)).choDoiSoat, true);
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
    await waitUntil(() => charges(booking)[0]?.DaXuLyXong, 85_000, 'Job chưa tiếp nhận hoàn trễ', 2000);
    const receipts = charges(booking);
    assert.equal(receipts.length, 1);
    const [receipt] = receipts;
    assert.equal(receipt.DaXuLyXong, true);
    assert.equal(receipt.KetQuaXuLy, 'DA_CHUYEN_HOAN');
    const lookupWith = (auth, phone = '0931888119') => request(lookup, {
      cookie: auth, body: { dienThoai: phone },
    });
    for (const auth of [undefined, cookie, proof + 'x', member + '; ' + proof])
      assert.equal((await lookupWith(auth)).status, 403);
    assert.equal((await lookupWith(proof, '0931888110')).status, 403);
    const rows = await readJson(await lookupWith(proof), 200);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].maGiaoDich, receipt.MaGiaoDich);
    assert.equal(rows[0].soTienDaThu, order.tongThanhToan);
    assert.equal(rows[0].trangThai, 'Chờ duyệt');
    assert.equal(rows[0].thoiGianHoan, null);
    const history = await readJson(await request('/api/datve/hoan-tre', { cookie: member }), 200);
    assert.ok(!history.some(r => r.maDatVe === booking.maDatVe));
    assert.equal(sql(`BEGIN TRANSACTION;
      INSERT INTO dbo.HOAN_GIAO_DICH_TRE(MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu)
      VALUES ('CI-${randomUUID()}',${booking.maHoaDon},N'QR',123);
      EXEC datve.sp_TraCuuHoanTre @MaDatVe=${booking.maDatVe}, @MaHoaDon=${booking.maHoaDon},
        @MaGiaoDich='${receipt.MaGiaoDich}', @DienThoai='0931888119';
      ROLLBACK;`).split(/\r?\n/).length, 1);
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

test('TV4 · vé kèm món lẻ và combo, giao tại rạp và phát lại không thu hay trừ kho lần hai', async () => {
  const { booking, cookie, path, seat } = await book(false, false);
  const staff = await loginStaff(cinema, true);
  const invoice = booking.maHoaDon;
  const delivery = '/api/dichvu/hoa-don/' + invoice + '/giao-mon';
  const stockPair = () => sql(`SELECT CONCAT(
    MAX(CASE WHEN MaSanPham=${product} THEN SoLuongTon END), '|',
    MAX(CASE WHEN MaSanPham=${popcorn} THEN SoLuongTon END))
    FROM dbo.TON_KHO WHERE MaCumRap=${cinema};`).split('|').map(Number);
  const [drinks, corn] = stockPair();
  const order = (await readJson(await request(path + '/dich-vu', { cookie, body: {
    danhSachMon: [{ maSanPham: product, soLuong: 1 }, { maCombo: combo, soLuong: 1 }],
  } }), 200)).phieuDat;
  const id = order.donDichVu.maDonHang;
  const movements = () => sql(`SELECT CONCAT(COUNT(*),'|',
    SUM(CASE WHEN b.MaSanPham=${product} THEN b.SoLuong ELSE 0 END),'|',
    SUM(CASE WHEN b.MaSanPham=${popcorn} THEN b.SoLuong ELSE 0 END),'|',
    SUM(CASE WHEN b.LoaiBienDong<>N'Bán' THEN 1 ELSE 0 END))
    FROM dbo.BIEN_DONG_KHO b JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet=b.MaChiTiet
    WHERE c.MaDonHang=${id};`);
  const sold = movements();
  assert.deepEqual(sold.split('|').slice(1), ['3', '1', '0']);
  assert.deepEqual(stockPair(), [drinks - 3, corn - 1]);
  assert.equal(order.donDichVu.danhSachMon.length, 2);
  const saved = (await readJson(await request(path + '/khach-vang-lai', { method: 'PUT', cookie,
    body: { hoTenKhachVangLai: 'QA TV4', dienThoaiKhachVangLai: '0931888125' },
  }), 200)).phieuDat;
  assert.ok(saved.maKhachHang > 0);
  assert.equal(sql(`SELECT MaKhachHang FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=${id};`), String(saved.maKhachHang));
  assert.equal((await request(delivery, { cookie: staff, method: 'POST' })).status, 409);

  const body = { phuongThuc: 'Ví điện tử', maYeuCau: randomUUID() };
  const pay = () => request(path + '/thanh-toan', { cookie, body });
  const paid = await readJson(await pay(), 200);
  assert.equal(paid.maKetQua, 'OK');
  assert.equal(paid.phieuDat.thanhToan.soTien, booking.tongThanhToan + order.donDichVu.tongTien);
  assert.equal(paid.phieuDat.donDichVu.trangThai, 'Đã thanh toán');
  assert.equal(paid.phieuDat.danhSachVe[0].trangThai, 'Đã xuất');
  const maVe = paid.phieuDat.danhSachVe[0].maVe;
  assert.ok(maVe > 0);
  const retryMeal = () => sql(`BEGIN TRANSACTION;
    DECLARE @k VARCHAR(32);
    EXEC dv.sp_ChotDonMonKemVeOnline @MaHoaDon=${invoice}, @MaKetQua=@k OUTPUT;
    SELECT CONCAT(@k,'|',@@TRANCOUNT,'|',TrangThai) FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=${id};
    COMMIT;`);
  assert.equal(retryMeal(), 'OK|1|Đã thanh toán');
  const view = () => request(delivery, { cookie: staff });
  const waiting = await readJson(await view(), 200);
  assert.equal(waiting.maDonHang, id);
  assert.equal(waiting.thoiDiemGiao, null);
  assert.equal(waiting.cacDong.find(line => !line.laCombo).soLuong, 1);
  assert.deepEqual(waiting.cacDong.find(line => line.laCombo).thanhPhan.map(row => row.soLuong).sort(), [1, 2]);

  const deliver = () => request(delivery, { cookie: staff, body: { maVe } });
  const delivered = await readJson(await deliver(), 200);
  assert.equal(delivered.trangThai, 'Đã giao');
  assert.ok(delivered.thoiDiemGiao);
  await delay(1100);
  assert.equal(retryMeal(), 'OK|1|Đã giao');
  const replay = await readJson(await pay(), 200);
  assert.equal(replay.maKetQua, 'DA_GHI_NHAN');
  assert.equal(replay.maThanhToan, paid.maThanhToan);
  assert.equal(replay.phieuDat.donDichVu.trangThai, 'Đã giao');
  assert.ok([200, 409].includes((await deliver()).status));
  assert.equal((await readJson(await view(), 200)).thoiDiemGiao, delivered.thoiDiemGiao);
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=${invoice};`), '1');
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND MaGhe=${seat};`), '2');
  assert.equal(charges(booking).length, 1);
  assert.equal(movements(), sold);
  assert.deepEqual(stockPair(), [drinks - 3, corn - 1]);
});

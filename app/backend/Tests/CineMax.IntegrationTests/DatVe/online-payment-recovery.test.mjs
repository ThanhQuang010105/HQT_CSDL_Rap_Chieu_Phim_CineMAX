import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readJson, request } from '../DichVu/test-support.mjs';
import { chaySqlSongSong } from '../Quay/quay-sql.mjs';
import { charges, setupCheckout, sql, waitUntil } from './online-payment-support.mjs';

let book, product, cinema, show;
before(async () => {
  ({ book, product, cinema, show } = await setupCheckout());
});

async function snackBooking() {
  const { path, cookie, seat } = await book(false, true, '0931888226');
  const { phieuDat: booking } = await readJson(await request(path + '/dich-vu', {
    cookie, body: { danhSachMon: [{ maSanPham: product, soLuong: 1 }] },
  }), 200);
  return { path, cookie, seat, booking, body: { phuongThuc: 'QR', maYeuCau: randomUUID() } };
}

const pay = ({ path, cookie, body }) => request(path + '/thanh-toan', { cookie, body });
const stock = () => sql(`SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${cinema} AND MaSanPham=${product};`);

test('đóng kết nối HTTP khi đang chốt món thật vẫn commit SQL và xác nhận cổng', async () => {
  const item = await snackBooking();
  const { booking, path, cookie, body } = item;
  const controller = new AbortController();
  const count = hint => sql(`SELECT COUNT(*) FROM dbo.THANH_TOAN ${hint} WHERE MaHoaDon=${booking.maHoaDon};`);
  const key = 'CI-F3-' + randomUUID();
  // Giữ khóa đọc trên đúng đơn món. Chờ khoản thu chưa commit rồi mới nhả khóa
  // để kiểm tra hủy HTTP trong lúc giao tác đang mở, không sửa SP của TV4.
  assert.ok(!process.env.CINEMAX_TEST_SQL_DB, 'Chỉ chạy trên Compose CI');
  const locker = chaySqlSongSong(`
    SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    BEGIN TRANSACTION;
    DECLARE @deadline DATETIME2 = DATEADD(SECOND, 12, SYSDATETIME()), @state NVARCHAR(20);
    SELECT @state=TrangThai FROM dbo.DON_HANG_DICH_VU WITH (ROWLOCK, HOLDLOCK)
      WHERE MaDonHang=${booking.donDichVu.maDonHang};
    IF @state<>N'Chờ thanh toán' THROW 51000, 'Unexpected meal state', 1;
    EXEC sys.sp_getapplock @Resource='${key}', @LockMode='Exclusive', @LockOwner='Transaction';
    WHILE NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN WITH (READUNCOMMITTED) WHERE MaHoaDon=${booking.maHoaDon})
    BEGIN
      IF SYSDATETIME()>=@deadline THROW 51000, 'No payment started', 1;
      WAITFOR DELAY '00:00:00.100';
    END;
    WAITFOR DELAY '00:00:03';
    ROLLBACK;`);
  try {
    await waitUntil(() => sql(`SELECT APPLOCK_TEST('public','${key}','Shared','Session');`) === '0',
      8000, 'Chưa khóa được đơn món');
    const response = fetch(new URL(path + '/thanh-toan', process.env.CINEMAX_TEST_API ?? 'http://127.0.0.1:5090'), {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: controller.signal,
    }).then(r => r.status, err => err.name);
    await waitUntil(() => count('WITH (READUNCOMMITTED)') === '1', 8000, 'Chưa vào bước chốt');
    assert.equal(charges(booking)[0].DaXuLyXong, false);
    controller.abort();
    assert.equal(await response, 'AbortError');
    await waitUntil(() => charges(booking)[0]?.DaXuLyXong, 10_000, 'Đóng tab làm mất bước chốt');
    assert.equal(charges(booking)[0].KetQuaXuLy, 'OK');
  } finally {
    controller.abort();
    const result = await locker;
    assert.equal(result.status, 0, result.output);
  }
  const replay = await readJson(await pay(item), 200);
  assert.equal(replay.maKetQua, 'DA_GHI_NHAN');
  assert.equal(replay.phieuDat.donDichVu.trangThai, 'Đã thanh toán');
  assert.equal(replay.phieuDat.danhSachVe[0].trangThai, 'Đã xuất');
  assert.equal(charges(booking).length, 1);
  assert.equal(count(''), '1');
});

function matchCustomer({ booking }, match) {
  sql(`UPDATE m SET MaKhachHang=${match ? 'd.MaKhachHang' : 'NULL'}
    FROM dbo.DON_HANG_DICH_VU m JOIN dbo.DAT_VE d ON d.MaHoaDon=m.MaHoaDon
    WHERE d.MaDatVe=${booking.maDatVe} AND d.KenhDat=N'Online'
      AND m.MaDonHang=${booking.donDichVu.maDonHang} AND m.TrangThai=N'Chờ thanh toán';`);
}

function assertRolledBack({ booking, seat }) {
  const state = sql(`SELECT CONCAT(h.TrangThai,'|',d.TrangThai,'|',v.TrangThai,'|',g.TrangThaiGhe,
      '|',m.TrangThai,'|',(SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=h.MaHoaDon))
    FROM dbo.HOA_DON h JOIN dbo.DAT_VE d ON d.MaHoaDon=h.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon=h.MaHoaDon
    JOIN dbo.TRANG_THAI_GHE g ON g.MaSuatChieu=v.MaSuatChieu AND g.MaGhe=v.MaGhe
    WHERE d.MaDatVe=${booking.maDatVe} AND v.MaSuatChieu=${show} AND v.MaGhe=${seat};`);
  assert.equal(state, 'Chờ thanh toán|Đang giữ chỗ|Chưa xuất|1|Chờ thanh toán|0');
  assert.equal(charges(booking)[0].DaXuLyXong, false);
}

test('sai khách đơn món rollback cả vé và ghế, job bỏ qua giao dịch lỗi SQL để chốt giao dịch sau', async () => {
  const first = await snackBooking();
  const next = await snackBooking();
  const before = stock();
  const hd = first.booking.maHoaDon;
  const conflict = 'CI-F3-' + randomUUID();
  try {
    for (const item of [first, next]) {
      matchCustomer(item, false);
      assert.equal((await readJson(await pay(item), 409)).maKetQua, 'THU_LAI');
      assertRolledBack(item);
      assert.equal(stock(), before);
    }
    // Chỉ tạo dữ liệu xung đột trong CI. UX_THANH_TOAN_ThanhCong làm INSERT
    // đầu tiên ném SqlException. Cổng không phát sinh thêm giao dịch.
    const [pending] = charges(first.booking);
    sql(`INSERT dbo.THANH_TOAN(MaHoaDon, PhuongThuc, SoTien, MaGiaoDich)
      SELECT MaHoaDon,N'QR',TongThanhToan,'${conflict}' FROM dbo.HOA_DON WHERE MaHoaDon=${hd};`);
    matchCustomer(next, true);
    await waitUntil(() => charges(next.booking)[0]?.DaXuLyXong, 85_000, 'Giao dịch sau bị chặn', 2000);
    assert.equal(charges(first.booking)[0].DaXuLyXong, false);
    assert.equal(charges(next.booking)[0].KetQuaXuLy, 'OK');
    const logs = execFileSync('docker', ['compose', 'logs', '--no-color', '--tail', '400', 'api'], {
      cwd: fileURLToPath(new URL('../../../../../', import.meta.url)), encoding: 'utf8', timeout: 30_000,
    });
    assert.ok(logs.includes(pending.MaGiaoDich), 'Thiếu log kèm mã giao dịch lỗi');
  } finally {
    sql(`DELETE FROM dbo.THANH_TOAN WHERE MaHoaDon=${hd} AND MaGiaoDich='${conflict}';`);
    matchCustomer(first, true);
    matchCustomer(next, true);
  }
  const retry = await readJson(await pay(first), 200);
  assert.equal(retry.maKetQua, 'OK');
  assert.equal(retry.phieuDat.donDichVu.trangThai, 'Đã thanh toán');
  assert.equal((await readJson(await pay(next), 200)).maKetQua, 'DA_GHI_NHAN');
  for (const { booking } of [first, next]) {
    const receipts = charges(booking);
    assert.equal(receipts.length, 1);
    assert.equal(receipts[0].DaXuLyXong, true);
    assert.equal(sql(`SELECT MaGiaoDich FROM dbo.THANH_TOAN WHERE MaHoaDon=${booking.maHoaDon};`), receipts[0].MaGiaoDich);
  }
  assert.equal(stock(), before);
});

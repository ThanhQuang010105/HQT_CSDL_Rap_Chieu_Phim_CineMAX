import assert from 'node:assert/strict';
import test from 'node:test';
import { readJson, request } from '../DichVu/test-support.mjs';
import { loginStaff, prepareStaff, setupCheckout, sql } from './online-payment-support.mjs';

test('F5 · phiếu Quầy gắn tài khoản và phiếu Online chưa thu không hủy từ F5, xử lý chung khi rạp hủy suất', async () => {
  const { show, cinema, member, book } = await setupCheckout();
  const guest = await book(false, false);
  const cashier = await loginStaff(cinema);
  const customer = Number(sql("SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap='ci.f2.01';"));
  const seat = Number(sql(`SELECT MIN(MaGhe) FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} AND TrangThaiGhe=0;`));
  const counter = await readJson(await request('/api/quay/phieu', {
    cookie: cashier, body: { maSuatChieu: show, danhSachGhe: [seat], maKhachHang: customer },
  }), 201);
  const id = counter.maDatVe;
  const path = '/api/datve/phieu/' + id;
  const ticket = Number(sql(`SELECT MaVe FROM dbo.VE WHERE MaDatVe=${id};`));
  await readJson(await request('/api/quay/phieu/'+counter.maHoaDon+'/thanh-toan', {
    cookie: cashier, body: { phuongThuc: 'Tiền mặt', soTienKhachDua: 80000 },
  }), 200);
  const snapshot = () => sql(`SELECT CONCAT(d.KenhDat,'|',d.TrangThai,'|',v.TrangThai,'|',g.TrangThaiGhe,'|',ISNULL(CONVERT(INT,h.TienHoan),-1))
    FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe
    JOIN dbo.TRANG_THAI_GHE g ON g.MaGhe=v.MaGhe AND g.MaSuatChieu=v.MaSuatChieu
    LEFT JOIN dbo.HOAN_TIEN h ON h.MaVe=v.MaVe
    WHERE d.MaDatVe IN (${id},${guest.booking.maDatVe}) ORDER BY d.MaDatVe;`).split(/\r?\n/);
  const before = snapshot();
  assert.deepEqual(before, ['Online|Đang giữ chỗ|Chưa xuất|1|-1', 'Quầy|Đã thanh toán|Đã xuất|2|-1']);
  const history = await readJson(await request('/api/datve/ve-da-xuat', { cookie: member }), 200);
  assert.ok(!history.some(row => row.maDatVe === id));
  assert.equal((await request(path+'?yeuCauDangNhap=true', { cookie: member })).status, 403);
  for (const suffix of ['/huy-ve/xem-truoc', '/huy-ve']) {
    const maBaoGia = suffix === '/huy-ve' ? '0'.repeat(64) : undefined;
    const body = { danhSachVe: [ticket], maBaoGia, yeuCauDangNhap: true };
    assert.equal((await request(path + suffix, { cookie: member, body })).status, 403);
    const unpaid = { danhSachVe: [guest.booking.danhSachVe[0].maVe], maBaoGia };
    const response = await request(guest.path + suffix, { cookie: guest.cookie, body: unpaid });
    assert.equal((await readJson(response, 409)).maKetQua, 'PHIEU_CHUA_THANH_TOAN');
  }
  assert.deepEqual(snapshot(), before);

  const { manager } = prepareStaff(cinema);
  assert.match(sql(`EXEC rap.sp_HuySuat ${manager},${cinema},${show},N'F5 phối hợp hai kênh';`), /^OK\s+2$/);
  assert.deepEqual(snapshot(), [
    'Online|Đã hủy|Đã hủy|0|-1',
    'Quầy|Chờ hoàn tiền/Đổi suất|Chờ hoàn tiền/Đổi suất|0|80000',
  ]);
});

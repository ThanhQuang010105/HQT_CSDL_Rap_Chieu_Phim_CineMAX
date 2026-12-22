import { expect, test } from '@playwright/test';

const start = Date.parse('2026-11-21T17:30:00+07:00');
const hour = 3_600_000;

async function lookup(page, sample, elapsed = 0) {
  const state = { elapsed, quotes: 0, confirmations: 0 };
  const momo = sample === 'MoMo';
  const tickets = (momo ? [21, 22] : [21]).map((id, index) => ({
    maVe: id, maGheHienThi: 'A' + (index + 1), trangThai: 'Đã xuất', giaVeApDung: 95000, tienThucTra: 95000,
  }));
  const total = momo ? 230000 : 95000;
  const order = {
    maDatVe: 31, maHoaDon: 938, kenhDat: 'Online', trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
    tenPhim: 'Phim kiểm thử hoàn vé', thoiGianBatDau: '2026-11-21T20:30:00',
    tongThanhToan: total, thanhToan: { maThanhToan: 3, phuongThuc: sample, soTien: total, maGiaoDich: 'GD-31' },
    ...(momo ? { donDichVu: { trangThai: 'Đã thanh toán', danhSachMon: [{ tenMon: 'Bắp nước', soLuong: 1 }] } } : {}),
  };
  function current() {
    return { ...order, danhSachVe: tickets.map(ve => ({ ...ve, coTheHuy: !ve.hoanTien && state.elapsed < 3 * hour })) };
  }
  function fee() { return momo || state.elapsed >= hour ? 100 : 20; }
  await page.clock.setFixedTime(new Date(start + elapsed));
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/khach-hang/me')) return route.fulfill({ status: 401 });
    if (path.endsWith('/phieu/31/tra-cuu-ve')) {
      expect(route.request().postDataJSON()).toEqual({ dienThoai: '0931234567' });
      return route.fulfill(sample === 'Quầy' ? { status: 403, json: { message: 'Phiếu tại quầy chưa gắn tài khoản.' } } : { json: current() });
    }
    if (path.endsWith('/phieu/31')) return route.fulfill({ json: current() });
    if (path.includes('/phieu/31/huy-ve')) {
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ danhSachVe: [21], yeuCauDangNhap: false });
      const rate = fee();
      const row = { maVe: 21, tienThucTra: 95000, tienPhat: 950 * rate, tienHoan: 950 * (100 - rate), loaiHuy: 'Khách hủy' };
      if (path.endsWith('xem-truoc')) {
        state.quotes++;
        expect(body.maBaoGia).toBeUndefined();
        return route.fulfill({ json: { maKetQua: 'OK', maBaoGia: 'QA-' + rate, phuongThuc: sample, danhSachVe: [row] } });
      }
      state.confirmations++;
      if (body.maBaoGia !== 'QA-' + rate) return route.fulfill({ status: 409, json: { maKetQua: 'BAO_GIA_DA_THAY_DOI', message: 'Phí hủy (' + rate + '%) đã thay đổi. Vui lòng xem lại.' } });
      tickets[0] = { ...tickets[0], trangThai: 'Đã hủy', hoanTien: { ...row, maHoanTien: 1, trangThai: row.tienHoan ? 'Chờ hoàn tiền' : 'Đã hoàn tiền' } };
      if (tickets.length === 1) order.trangThaiPhieu = 'Đã hủy';
      return route.fulfill({ json: { maKetQua: 'OK' } });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
  await page.locator('#account-trigger').click();
  await page.locator('#nav-guest-lookup').click();
  const lookupForm = page.locator('#live-guest-ticket');
  await lookupForm.getByLabel('Mã phiếu đặt vé').fill('PD-31');
  await lookupForm.getByLabel('Số điện thoại').fill('0931234567');
  await lookupForm.getByRole('button', { name: 'Xem vé của phiên này' }).click();
  return state;
}

async function preview(page) {
  await page.locator('#live-cancel-open').click();
  const view = page.locator('#live-cancellation');
  await view.getByRole('checkbox').first().check();
  await view.getByRole('button', { name: 'Xem phí và tiền hoàn' }).click();
  return view;
}

test('vãng lai hủy sớm 1 giây trước mốc, hoàn 80% về giao dịch QR gốc', async ({ page }) => {
  const state = await lookup(page, 'QR', hour - 1000);
  const view = await preview(page);
  await expect(view).toContainText('Phí 20%');
  await expect(view).toContainText('76.000');
  await expect(view).toContainText('nguồn thanh toán ban đầu (QR)');
  await view.getByRole('button', { name: 'Xác nhận hủy vé' }).click();
  const history = page.locator('.lookup-refund');
  await expect(history).toContainText('Chờ hoàn tiền');
  await expect(history.getByRole('button')).toHaveCount(0);
  expect([state.quotes, state.confirmations]).toEqual([1, 1]);
});

for (const elapsed of [hour, hour + 1000]) {
  test('vãng lai xác nhận phí 100% khi còn ' + (3 * hour - elapsed) / 1000 + ' giây', async ({ page }) => {
    await lookup(page, 'QR', elapsed);
    const view = await preview(page);
    await expect(view).toContainText('Phí 100%');
    await expect(view).toContainText('Tổng tiền hoàn 0');
    await view.getByRole('button', { name: 'Hủy vé, không nhận tiền hoàn' }).click();
    await expect(page.locator('.lookup-refund')).toContainText('Không phát sinh tiền hoàn');
    await expect(view).not.toContainText('Chờ hoàn tiền');
  });
}

test('quá mốc khi đang xác nhận phải xem lại phí, không tự hủy', async ({ page }) => {
  const state = await lookup(page, 'QR', hour - 1000);
  const view = await preview(page);
  await expect(view).toContainText('Phí 20%');
  state.elapsed = hour;
  await page.clock.setFixedTime(new Date(start + hour));
  await view.getByRole('button', { name: 'Xác nhận hủy vé' }).click();
  await expect(view).toContainText('Phí hủy (100%)');
  await expect(page.locator('.lookup-refund')).toHaveCount(0);
  await expect(page.locator('.cancel-cb')).not.toBeChecked();
});

test('chỉ chọn được vé, hủy một vé vẫn còn vé khác và mã nhận món', async ({ page }) => {
  await lookup(page, 'MoMo');
  const view = await preview(page);
  await expect(page.locator('.cancel-cb')).toHaveCount(2);
  await expect(view).toContainText('Phí 100%');
  await view.getByRole('button', { name: 'Hủy vé, không nhận tiền hoàn' }).click();
  await expect(page.locator('.cancel-cb:enabled')).toHaveCount(1);
  await expect(page.locator('#ticket-pickup')).toBeVisible();
  await expect(page.locator('#issued-invoice')).toContainText('HD-938');
});

test('chặn hủy từ đúng giờ chiếu', async ({ page }) => {
  const state = await lookup(page, 'QR', 3 * hour);
  await expect(page.locator('#issued-title')).toBeVisible();
  await expect(page.locator('#live-cancel-open')).toBeHidden();
  await expect(page.locator('#live-cancellation')).toContainText('Suất chiếu đã bắt đầu');
  expect([state.quotes, state.confirmations]).toEqual([0, 0]);
});

test('phiếu Quầy không gắn tài khoản không thể hủy qua tra cứu vãng lai', async ({ page }) => {
  const state = await lookup(page, 'Quầy');
  await expect(page.locator('#live-guest-ticket')).toContainText('chưa gắn tài khoản');
  await expect(page.locator('#live-cancel-open')).toBeHidden();
  expect([state.quotes, state.confirmations]).toEqual([0, 0]);
});

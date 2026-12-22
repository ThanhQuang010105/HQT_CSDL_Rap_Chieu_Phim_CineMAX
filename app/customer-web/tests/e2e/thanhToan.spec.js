import { test, expect } from '@playwright/test';

test('mất API không cho chọn suất mẫu hoặc xuất vé trong luồng thật', async ({ page }) => {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/');
  await expect(page.locator('.movie-card')).toHaveCount(0);
  await expect(page.getByRole('alert').filter({ hasText: 'Không thể tải danh sách suất chiếu' })).toBeVisible();
  await page.goto('/phim/5');
  await expect(page.locator('#movie-detail-runs')).toContainText('Chưa có suất mở bán từ hệ thống');
  await expect(page.locator('#movie-detail-runs .movie-hour')).toHaveCount(0);
  await expect(page.locator('#issued-title')).toBeHidden();
});

const paid = {
  maDatVe: 15, maHoaDon: 51, kenhDat: 'Online', trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
  tenPhim: 'Phim QA', tenCumRap: 'CineMax', tenPhong: 'P1', thoiGianBatDau: '2026-12-12T12:00:00',
  tongThanhToan: 80000, thanhToan: { maThanhToan: 3, phuongThuc: 'QR', soTien: 80000, maGiaoDich: 'GD-15' },
  danhSachVe: [{ maVe: 21, maGheHienThi: 'A1', trangThai: 'Đã xuất', giaVeApDung: 80000, tienThucTra: 80000 }],
};

test('vé điện tử đồng bộ tiến trình, hiển thị nhiều ghế và in đủ thông tin trên desktop/mobile', async ({ page }, testInfo) => {
  const ticket = { ...paid, tenPhim: 'Hành trình khám phá thế giới phép thuật và những miền đất chưa từng được biết đến',
    tenKhachHang: 'Khách QA', dienThoai: '0908111223', email: 'qa@example.com',
    maSuatChieu: 71, loaiPhong: '3D', thoiGianBatDau: '2030-12-20T18:30:00', tongThanhToan: 629000,
    thanhToan: { ...paid.thanhToan, soTien: 629000, maGiaoDich: 'GD-0123456789-0123456789-0123456789' },
    donDichVu: { tongTien: 149000, trangThai: 'Đã thanh toán', danhSachMon: [{ tenMon: 'Combo Đôi', soLuong: 1 }] },
    danhSachVe: [21, 22, 23, 24, 25, 26].map((id, index) => ({ ...paid.danhSachVe[0], maVe: id,
      maGheHienThi: 'A' + (index + 1), loaiGhe: 'Thường', coTheHuy: true })),
  };
  await page.addInitScript(() => Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true, value: { writeText: async value => { globalThis.__copiedTicketCode = value; } },
  }));
  await page.route('https://assets.cinemax.test/**', route => route.fulfill({ contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#202849"/><text x="100" y="150" text-anchor="middle" fill="white">POSTER QA</text></svg>' }));
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    const movie = { maPhim: 10, tenPhim: ticket.tenPhim, objectKey: 'posters/qa.jpg', gioiHanTuoi: 13 };
    if (path.endsWith('/phim')) return route.fulfill({ json: [movie] });
    if (path.endsWith('/suat-chieu')) return route.fulfill({ json: [{ ...movie, maSuatChieu: 71 }] });
    return route.fulfill(path.endsWith('/me') ? { status: 401 }
      : { json: path.endsWith('/phieu/15') ? ticket : [] });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ve/15');
  await expect(page.locator('.checkout-progress [aria-current=step]')).toContainText('Thông tin vé phim');
  await expect(page.getByRole('navigation', { name: 'Tiến độ đặt vé' })).toHaveCount(0);
  await expect(page.locator('.issued-seat')).toHaveCount(6);
  await expect(page.locator('.issued-seat-chip')).toHaveText(['A1', 'A2', 'A3', 'A4', 'A5', 'A6']);
  await expect(page.locator('.issued-poster img')).toHaveAttribute('src', 'https://assets.cinemax.test/posters/qa.jpg');
  await expect(page.locator('.issued-confirmation')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sao chép mã vé VE-21', exact: true }).click();
  expect(await page.evaluate(() => globalThis.__copiedTicketCode)).toBe('VE-21');
  await expect(page.getByRole('status')).toContainText('Đã sao chép mã vé VE-21');
  await page.getByRole('button', { name: 'Sao chép mã giao dịch', exact: true }).click();
  expect(await page.evaluate(() => globalThis.__copiedTicketCode)).toBe(ticket.thanhToan.maGiaoDich);
  const brandYellow = await page.locator('.main-nav .quick-trigger').evaluate(node => globalThis.getComputedStyle(node).backgroundColor);
  await expect(page.locator('.issued-total .total-price')).toHaveCSS('color', brandYellow);
  await expect(page.locator('#print-issued-ticket')).toHaveCSS('background-color', brandYellow);
  await expect(page.getByRole('link', { name: 'Về trang chủ', exact: true })).toHaveCSS('background-color', 'rgb(67, 52, 95)');
  for (const button of [page.locator('#print-issued-ticket'), page.getByRole('link', { name: 'Về trang chủ', exact: true })]) {
    await button.hover();
    await expect(button).toHaveCSS('background-size', '100% 100%');
    await expect(button).toHaveCSS('transform', 'none');
  }
  await page.mouse.move(0, 0);
  await expect(page.locator('#live-cancel-open')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('issued-ticket-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 768, height: 1024 });
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  await expect(page.locator('#print-issued-ticket')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('issued-ticket-mobile.png'), fullPage: true });
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.issued-actions')).toBeHidden();
  await expect(page.locator('.checkout-progress')).toBeHidden();
  await expect(page.locator('#step4-ticket-codes')).toContainText('VE-22');
  await expect(page.locator('#step4-transaction')).toBeVisible();
  await expect(page.locator('.issued-receipt .total-price')).toContainText('629.000');
});

test('đang tải chỉ hiện skeleton, lỗi tải không hiện thông báo thành công hoặc nút in', async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401 });
    if (path.endsWith('/phieu/15')) { await pending; return route.fulfill({ status: 503, json: {} }); }
    return route.fulfill({ json: [] });
  });
  await page.goto('/ve/15');
  await expect(page.getByRole('region', { name: 'Đang tải vé' })).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('heading', { name: 'Đặt vé thành công' })).toHaveCount(0);
  release();
  await expect(page.getByRole('heading', { name: 'Không thể tải vé' })).toBeVisible();
  await expect(page.locator('#print-issued-ticket')).toHaveCount(0);
});

test('vé đã hủy vẫn hiện trạng thái thật, không báo đặt thành công hoặc cho in và hủy lại', async ({ page }) => {
  const ticket = { ...paid, trangThaiPhieu: 'Đã hủy', danhSachVe: [{ ...paid.danhSachVe[0], trangThai: 'Đã hủy',
    hoanTien: { maHoanTien: 1, loaiHuy: 'Khách hủy', tienPhat: 16000, tienHoan: 64000, trangThai: 'Đã hoàn tiền' } }] };
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill(path.endsWith('/me') ? { status: 401 } : { json: path.endsWith('/phieu/15') ? ticket : [] });
  });
  await page.goto('/ve/15');
  await expect(page.locator('#issued-ticket-status')).toContainText('Tất cả vé đã hủy');
  await expect(page.locator('.issued-seat-state')).toHaveText('Đã hủy');
  await expect(page.getByRole('heading', { name: 'Đặt vé thành công' })).toHaveCount(0);
  await expect(page.locator('#print-issued-ticket, #live-cancel-open')).toHaveCount(0);
  await expect(page.locator('.issued-poster .missing-poster')).toBeVisible();
});

for (const member of [true, false]) {
  test('xem lại vé sau reload bằng phiên ' + (member ? 'thành viên' : 'vãng lai'), async ({ page }) => {
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/khach-hang/me')) {
        return route.fulfill(member ? { json: { maKhachHang: 7, hoTen: 'Khách QA' } } : { status: 401 });
      }
      if (url.pathname.endsWith('/ve-da-xuat')) return route.fulfill({ json: [paid] });
      if (!member && url.pathname.endsWith('/phieu/15/tra-cuu-ve')) {
        expect(route.request().postDataJSON()).toEqual({ dienThoai: '0931234567' });
        return route.fulfill({ json: paid });
      }
      if (url.pathname.endsWith('/phieu/15')) {
        expect(url.searchParams.get('yeuCauDangNhap')).toBe(String(member));
        return route.fulfill({ json: paid });
      }
      return route.fulfill({ json: [] });
    });
    await page.goto('/');
    await page.reload();
    await page.locator('#account-trigger').click();
    if (member) {
      await page.locator('#nav-mytickets').click();
      await page.getByRole('link', { name: /HD-51/ }).click();
    } else {
      await page.locator('#nav-guest-lookup').click();
      await page.locator('#live-guest-ticket [name=booking]').fill('DV-15');
      await page.locator('#live-guest-ticket [name=phone]').fill('0931234567');
      await page.getByRole('button', { name: 'Xem vé của phiên này' }).click();
    }
    await expect(page.locator('#issued-title')).toBeVisible();
    await expect(page.locator('.customer-toast')).toHaveCount(0);
    await expect(page.locator('#step4-ticket-codes')).toContainText('VE-21');
    await expect(page.locator('#step4-transaction')).toHaveText('GD-15');
  });
}

async function openCheckout(page, { member = false, onSave, onPay, bookingOverrides = {} } = {}) {
  const show = {
    maPhim: 15, maSuatChieu: 71, maCumRap: 1, tenPhim: 'Phi Vụ Động Trời 2', tenCumRap: 'CineMax QA',
    thanhPho: 'TP.HCM', tenPhong: 'P1', loaiPhong: '2D', giaVeCoBan: 80000,
    thoiGianBatDau: '2030-05-20T18:00:00', soGheTrong: 1, tongSoGhe: 1,
  };
  const booking = {
    maDatVe: 73, maKhachHang: member ? 74 : null, maHoaDon: 75, maSuatChieu: 71,
    soGiayConLai: 580, thoiGianHetHan: new Date(Date.now() + 580000).toISOString(),
    tongTienGoc: 80000, tongThanhToan: 80000, trangThaiPhieu: 'Đang giữ chỗ', trangThaiHoaDon: 'Chờ thanh toán',
    ...bookingOverrides,
  };
  const saves = [];
  const payments = [];
  let paidOrder;
  const holds = [];
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/khach-hang/me')) {
      return route.fulfill(member ? { json: { maKhachHang: 74, hoTen: 'Thành viên QA' } } : { status: 401 });
    }
    if (path.endsWith('/the-uu-dai')) return route.fulfill({ json: [] });
    if (path.endsWith('/phim')) return route.fulfill({ json: [{ maPhim: 15, tenPhim: show.tenPhim, thoiLuong: 90 }] });
    if (path.endsWith('/suat-chieu')) return route.fulfill({ json: [show] });
    if (path.endsWith('/so-do-ghe')) return route.fulfill({ json: {
      ...show, dangMoBan: true, veToiDaMoiNgay: 6, thoiGianGiuGhePhut: 10,
      danhSachGhe: [{ maGhe: 72, maGheHienThi: 'A1', loaiGhe: 'Thường', hang: 'A', cot: 1, giaGhe: 80000, trangThaiGhe: 0 }],
    } });
    if (path.endsWith('/phieu')) {
      holds.push(route.request().postDataJSON());
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: booking } });
    }
    if (path.endsWith('/phieu/73/khach-vang-lai')) {
      const data = route.request().postDataJSON();
      saves.push(data);
      const override = await onSave?.(saves.length);
      if (override) return route.fulfill(override);
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: {
        ...booking, maKhachHang: 76, tenKhachHang: data.hoTenKhachVangLai, dienThoai: data.dienThoaiKhachVangLai,
      } } });
    }
    if (path.endsWith('/thanh-toan')) {
      const data = route.request().postDataJSON();
      payments.push(data);
      const override = await onPay?.(payments.length, data);
      if (override) return route.fulfill(override);
      paidOrder = { ...paid, ...booking, maDatVe: 73, maHoaDon: 75,
        tenPhim: show.tenPhim, tenCumRap: show.tenCumRap, tenPhong: show.tenPhong,
        trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
        thanhToan: { ...paid.thanhToan, soTien: booking.tongThanhToan, phuongThuc: data.phuongThuc },
        ...(booking.donDichVu && { donDichVu: { ...booking.donDichVu, trangThai: 'Đã thanh toán' } }),
      };
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: paidOrder } });
    }
    if (path.endsWith('/phieu/73') && paidOrder) return route.fulfill({ json: paidOrder });
    return route.fulfill({ json: { danhSachMon: [] } });
  });

  await page.goto('/');
  if (member) await expect(page.locator('#user-logged-view')).toBeVisible();
  await page.getByRole('link', { name: 'Xem Phi Vụ Động Trời 2', exact: true }).click();
  await page.locator('#movie-detail-runs .movie-hour').click();
  await page.getByRole('button', { name: /^A1,/ }).click();
  await expect(page.locator('#guest-name')).toBeHidden();
  await expect(page.locator('#step2-invoice')).toContainText('HD-75');
  expect(holds).toEqual([{ maSuatChieu: 71, danhSachMaGhe: [72], maThe: null, yeuCauDangNhap: member }]);
  await expect(page.locator('#step2-continue')).toHaveText('Đặt vé');
  await page.locator('#step2-continue').click();
  await expect(page.locator('#flow-step-3')).toBeVisible();
  return { saves, payments };
}

for (const discount of [0, 20000]) {
  test('phiếu gọn chỉ hiện tổng thanh toán gồm combo và ưu đãi ' + discount, async ({ page }) => {
    await openCheckout(page, { bookingOverrides: {
      tongTienGoc: 269000, tongGiam: discount, tongThanhToan: 269000 - discount,
      donDichVu: { tongTien: 149000, danhSachMon: [{ tenMon: 'Combo Đôi', soLuong: 1 }] },
    } });
    const prices = page.locator('.checkout-ticket-prices');
    const money = amount => new Intl.NumberFormat('vi-VN').format(amount);
    await expect(prices.locator('.detail-item')).toHaveCount(1);
    await expect(page.locator('.checkout-food')).toContainText('1 Combo Đôi');
    await expect(prices.locator('.total-price')).toContainText(money(269000 - discount));
    await expect(prices).not.toContainText('Giá gốc vé');
    await expect(prices).not.toContainText('Tiền vé trước ưu đãi');
  });
}

test('thanh toán hiển thị form và vé hai cột, xếp dọc trên mobile không tràn ngang', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openCheckout(page);
  await expect(page.getByRole('navigation', { name: 'Tiến độ đặt vé' })).toHaveCount(0);
  await expect(page.locator('.checkout-progress [aria-current=step]')).toContainText('Thông tin khách hàng');
  const contact = await page.locator('.checkout-contact').boundingBox();
  const ticket = await page.getByRole('complementary', { name: 'Tóm tắt đặt vé' }).boundingBox();
  expect(ticket.x).toBeGreaterThanOrEqual(contact.x + contact.width);
  expect(Math.abs(ticket.y - contact.y)).toBeLessThan(2);
  await expect(page.locator('#countdown')).toBeVisible();
  await expect(page.locator('.checkout-payment')).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('checkout-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileContact = await page.locator('.checkout-contact').boundingBox();
  const mobileTicket = await page.locator('.checkout-ticket').boundingBox();
  expect(mobileTicket.y).toBeGreaterThanOrEqual(mobileContact.y + mobileContact.height);
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('checkout-mobile.png'), fullPage: true });
});

test('chọn thẻ phương thức bằng bàn phím và khóa lựa chọn sau xác nhận', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { payments } = await openCheckout(page, { onPay: async () => { await pending; } });
  await page.locator('#guest-name').fill('Khách QA');
  await page.locator('#guest-phone').fill('0908111223');
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  const methods = page.locator('#booking-payment');
  await expect(methods.getByRole('radio')).toHaveCount(4);
  const momo = methods.getByRole('radio', { name: 'Thanh toán qua Ví MoMo' });
  await expect(momo).toBeFocused();
  await momo.press('ArrowRight');
  await expect(methods.getByRole('radio', { name: 'Thanh toán qua VNPAY-QR' })).toBeChecked();
  await expect(page.locator('.checkout-progress li').first()).toHaveClass('is-complete');
  await page.screenshot({ path: testInfo.outputPath('payment-methods-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('payment-methods-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  for (const radio of await methods.getByRole('radio').all()) await expect(radio).toBeDisabled();
  await expect(page.locator('#booking-submit')).toHaveText('Đang thanh toán…');
  await expect(page.locator('#payment-demo-panel')).toHaveCount(0);
  release();
  await expect(page.locator('#issued-title')).toBeVisible();
  expect(payments).toHaveLength(1);
  expect(payments[0].phuongThuc).toBe('QR');
});

test('Bước 3 lưu khách trước khi chọn phương thức, sửa phải lưu lại, trả tại quầy chỉ hiện mã chờ', async ({ page }) => {
  const { saves, payments } = await openCheckout(page);
  const submit = page.locator('#booking-submit');
  const method = page.locator('#booking-payment input').first();
  await expect(submit).toBeDisabled();
  await expect(method).toBeDisabled();
  await page.locator('#guest-save').click();
  await expect(page.locator('#guest-name')).toBeFocused();
  expect(saves).toHaveLength(0);
  await page.locator('#guest-name').fill('  Khách QA  ');
  await page.locator('#guest-phone').fill('0908111223');
  await page.locator('#guest-save').click();
  await expect(page.locator('#guest-saved-phone')).toHaveText('0908111223');
  expect(saves).toEqual([{ hoTenKhachVangLai: 'Khách QA', dienThoaiKhachVangLai: '0908111223', emailKhachVangLai: null }]);
  await expect(submit).toBeEnabled();
  await expect(page.locator('#payment-demo-panel')).toBeHidden();
  await page.locator('#payment-back').click();
  await page.locator('#step2-continue').click();
  await expect(page.locator('#guest-saved-phone')).toHaveText('0908111223');
  await page.locator('#guest-edit').click();
  await expect(submit).toBeDisabled();
  await expect(method).toBeDisabled();
  await page.locator('#guest-phone').fill('0908111224');
  await page.locator('#guest-save').click();
  await expect(page.locator('#guest-saved-phone')).toHaveText('0908111224');
  await page.getByRole('radio', { name: 'Thanh toán tại quầy vé' }).check();
  await submit.click();
  await expect(page.locator('#payment-hold-code')).toHaveText('PD-73');
  await expect(page.locator('#payment-hold-invoice')).toHaveText('HD-75');
  await expect(page.locator('#payment-demo-confirm')).toBeHidden();
  await expect(page.locator('#guest-edit')).toBeDisabled();
  expect(saves).toHaveLength(2);
  expect(payments).toHaveLength(0);
});

test('đang lưu, lỗi và phản hồi sai phiếu đều khóa thanh toán, lưu lại thành công mới mở', async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { saves, payments } = await openCheckout(page, { onSave: async attempt => {
    if (attempt === 1) {
      await pending;
      return { status: 409, json: { message: 'Email đã được dùng.' } };
    }
    if (attempt === 2) return { json: { maKetQua: 'OK', phieuDat: { maDatVe: 999, maKhachHang: 74 } } };
  } });
  const save = page.locator('#guest-save');
  const submit = page.locator('#booking-submit');
  await page.locator('#guest-name').fill('Khách QA');
  await page.locator('#guest-phone').fill('0908111223');
  await page.locator('#guest-email').fill('qa@example.com');
  await save.click();
  await expect(save).toBeDisabled();
  await expect(submit).toBeDisabled();
  release();
  await expect(page.locator('#guest-save-error')).toHaveText('Email đã được dùng.');
  await expect(submit).toBeDisabled();
  await page.locator('#guest-email').fill('');
  await save.click();
  await expect(page.locator('#guest-save-error')).toContainText('Chưa xác nhận');
  await expect(submit).toBeDisabled();
  await save.click();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.locator('#issued-title')).toBeVisible();
  expect(saves).toHaveLength(3);
  expect(payments).toHaveLength(1);
});

test('phản hồi lưu khách đến sau hạn không mở lại thanh toán', async ({ page }) => {
  await page.clock.install();
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { payments } = await openCheckout(page, { onSave: () => pending });
  await page.locator('#guest-name').fill('Khách QA');
  await page.locator('#guest-phone').fill('0908111223');
  const request = page.waitForRequest('**/phieu/73/khach-vang-lai');
  await page.locator('#guest-save').click();
  await request;
  await page.clock.fastForward(600000);
  await expect(page.locator('#checkout-reselect')).toBeVisible();
  release();
  await expect(page.locator('#guest-save')).toHaveText('Tiếp tục');
  await expect(page.locator('#booking-payment input').first()).toBeDisabled();
  await expect(page.locator('#booking-submit')).toBeHidden();
  await expect(page.locator('#guest-contact-saved')).toBeHidden();
  expect(payments).toHaveLength(0);
});

test('lỗi thanh toán không xuất vé, chặn gửi trùng và thử lại giữ nguyên mã yêu cầu', async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { payments } = await openCheckout(page, { member: true, onPay: async attempt => {
    if (attempt === 1) {
      await pending;
      return { status: 409, json: { maKetQua: 'THU_LAI', message: 'Vui lòng thử lại.' } };
    }
  } });
  await page.locator('#booking-submit').evaluate(button => { button.click(); button.click(); });
  await expect.poll(() => payments.length).toBe(1);
  await expect(page.locator('#booking-submit')).toBeDisabled();
  release();
  await expect(page.getByRole('alert')).toContainText('Vui lòng thử lại.');
  await expect(page.locator('#issued-title')).toHaveCount(0);
  await page.getByRole('button', { name: 'Thử lại thanh toán', exact: true }).click();
  await expect(page.locator('#issued-title')).toBeVisible();
  expect(payments).toHaveLength(2);
  expect(payments[1].maYeuCau).toBe(payments[0].maYeuCau);
});

test('thành viên dùng thông tin tài khoản, không gọi API lưu khách vãng lai', async ({ page }) => {
  const { saves, payments } = await openCheckout(page, { member: true });
  await expect(page.locator('#guest-save')).toBeHidden();
  await expect(page.locator('#member-contact-box')).toContainText('Thành viên QA');
  await expect(page.locator('#booking-payment input').first()).toBeEnabled();
  await page.clock.install();
  await page.locator('#booking-submit').click();
  await expect(page.locator('#issued-title')).toBeVisible();
  await expect(page.locator('.customer-toast')).toContainText('Thanh toán thành công. Vé của bạn đã được xác nhận.');
  await expect(page.locator('.customer-toast')).toHaveAttribute('data-tone', 'success');
  await expect(page.locator('.customer-toast-icon svg')).toHaveCount(1);
  await page.clock.fastForward(5100);
  await expect(page.locator('.customer-toast')).toHaveCount(0);
  expect(payments).toHaveLength(1);
  expect(saves).toHaveLength(0);
});

test('chờ đối soát khóa thu, hủy và chỉ kiểm tra lại qua GET đến khi có vé', async ({ page }) => {
  await openCheckout(page, { member:true });
  let charges = 0;
  await page.route('**/phieu/73/thanh-toan', route => {
    charges++;
    return route.fulfill({ status:409, json:{ maKetQua:'THU_LAI', choDoiSoat:true } });
  });
  await page.route('**/phieu/73?yeuCauDangNhap=true', route => {
    expect(route.request().method()).toBe('GET');
    return route.fulfill({ json:{ ...paid, maDatVe:73, maHoaDon:75 } });
  });
  await page.locator('#booking-submit').click();
  await expect(page.locator('#payment-status')).toContainText('Không thanh toán thêm');
  await expect(page.locator('#step3-total-label')).toHaveText('Cổng đã thu');
  await expect(page.locator('#payment-demo-confirm')).toBeHidden();
  await expect(page.locator('#payment-cancel-btn')).toBeHidden();
  await expect(page.locator('#booking-submit')).toBeHidden();
  await expect(page.locator('#booking-payment input').first()).toBeDisabled();
  await page.locator('#check-receipt').click();
  await expect(page.locator('#issued-title')).toBeVisible();
  expect(charges).toBe(1);
});

test('mở trực tiếp phiếu giữ chỗ bằng cookie và giữ nguyên hạn khi back, forward, refresh', async ({ page }) => {
  const deadline = new Date(Date.now() + 9 * 60_000).toISOString();
  const booking = {
    maDatVe: 73, maHoaDon: 75, maSuatChieu: 71, tenPhim: 'Phim QA', tenCumRap: 'Rạp QA',
    soGiayConLai: 540, thoiGianHetHan: deadline, tongTienGoc: 80000, tongThanhToan: 80000,
    trangThaiPhieu: 'Đang giữ chỗ', trangThaiHoaDon: 'Chờ thanh toán',
  };
  let reads = 0;
  let mutations = 0;
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') mutations++;
    if (url.pathname.endsWith('/me')) return route.fulfill({ status: 401 });
    if (url.pathname.endsWith('/phieu/73')) {
      reads++;
      expect(url.searchParams.get('yeuCauDangNhap')).toBe('false');
      return route.fulfill({ json: booking });
    }
    if (url.pathname.endsWith('/so-do-ghe')) return route.fulfill({ json: { ...booking, dangMoBan: true, danhSachGhe: [] } });
    if (url.pathname.endsWith('/dich-vu')) return route.fulfill({ json: { danhSachMon: [] } });
    return route.fulfill({ json: [] });
  });
  await page.goto('/thanh-toan/73');
  await expect(page.locator('#step3-invoice')).toHaveText('HD-75');
  const original = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')));
  expect(original.id).toBe(73);
  await page.locator('#payment-back').click();
  await expect(page.locator('#step2-invoice')).toHaveText('HD-75');
  await page.goBack();
  await expect(page.locator('#step3-invoice')).toHaveText('HD-75');
  await page.goForward();
  await expect(page.locator('#step2-invoice')).toHaveText('HD-75');
  await page.reload();
  await expect(page.locator('#step2-invoice')).toHaveText('HD-75');
  const restored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')));
  expect(restored.deadline).toBe(original.deadline);
  expect(reads).toBe(2);
  expect(mutations).toBe(0);
});

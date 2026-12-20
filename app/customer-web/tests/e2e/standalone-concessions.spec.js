import { expect, test } from '@playwright/test';

async function mockMenu(page, loggedIn = false) {
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return loggedIn ? route.fulfill({ json: { maKhachHang: 7, hoTen: 'Khách QA' } }) : route.fulfill({ status: 401 });
    if (path === '/api/datve/mon-rieng/rap') return route.fulfill({ json: [
      { maCumRap: 1, tenCumRap: 'CineMax Hiệp Phú (TP.HCM)' },
      { maCumRap: 2, tenCumRap: 'CineMax Bình Dương' },
    ] });
    if (path === '/api/datve/mon-rieng/rap/1') return route.fulfill({ json: { danhSachMon: [
      { maCombo: 1, ten: 'Combo nhà gấu (kèm snack Thái)', soLuongCoTheBan: 5, donGia: 274000, thanhPhan: [{ maSanPham: 10, tenSanPham: 'Bắp', soLuongCan: 1, soLuongTon: 15 }] },
      { maCombo: 2, ten: 'Combo gấu (kèm snack Thái)', soLuongCoTheBan: 5, donGia: 134000, thanhPhan: [{ maSanPham: 10, tenSanPham: 'Bắp', soLuongCan: 1, soLuongTon: 15 }] },
      { maCombo: 3, ten: 'Combo có gấu (kèm snack Thái)', soLuongCoTheBan: 5, donGia: 144000, thanhPhan: [{ maSanPham: 10, tenSanPham: 'Bắp', soLuongCan: 1, soLuongTon: 15 }] },
    ] } });
    return route.fulfill({ json: [] });
  });
}

test('chọn rạp bằng bàn phím, đóng bằng Escape và hiện danh mục sau khi chọn', async ({ page }) => {
  await mockMenu(page);
  await page.goto('/bap-nuoc');
  const trigger = page.locator('#rap-nhan-mon');
  await expect(page.getByRole('heading', { name: 'Chọn rạp gần bạn' })).toBeVisible();
  await expect(page.locator('.booking-product')).toHaveCount(0);
  await expect(trigger).toBeEnabled();
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'Chọn rạp', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('CineMax Hiệp Phú');
  await expect(page.locator('.booking-product')).toHaveCount(3);
  await trigger.click();
  await page.getByRole('option', { name: 'CineMax Hiệp Phú (TP.HCM)', exact: true }).click();
  await expect(page.locator('.booking-product')).toHaveCount(3);
  await trigger.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.standalone-selection')).toHaveCount(0);
  await expect(page.locator('.booking-product-stock')).toHaveCount(0);
  await page.getByRole('button', { name: 'Thêm Combo gấu (kèm snack Thái)', exact: true }).click();
  await expect(page.locator('.standalone-selected-items')).toContainText('CineMax Hiệp Phú');
  await expect(page.locator('.standalone-selected-items li')).toHaveText('1 Combo gấu (kèm snack Thái)');
  await expect(page.locator('.standalone-subtotal')).toContainText('134.000');
  await expect(page.getByRole('button', { name: 'Thanh toán', exact: true })).toBeEnabled();
  await expect(page.getByText('Đăng nhập CineMax', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bớt Combo gấu (kèm snack Thái)', exact: true }).click();
  await expect(page.locator('.standalone-selection')).toHaveCount(0);
});

for (const width of [390, 768, 1440, 1920]) {
  test('bố cục bắp nước không tràn tại ' + width + 'px', async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await mockMenu(page);
    await page.goto('/bap-nuoc');
    await page.locator('#rap-nhan-mon').click();
    await page.getByRole('option', { name: 'CineMax Hiệp Phú (TP.HCM)', exact: true }).click();
    await expect(page.locator('.booking-product')).toHaveCount(3);
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await expect(page.getByRole('button', { name: 'Thêm Combo gấu (kèm snack Thái)', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Thêm Combo gấu (kèm snack Thái)', exact: true }).click();
    await expect(page.locator('.standalone-selection')).toBeVisible();
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('standalone-' + width + '.png'), fullPage: true });
  });
}

async function chooseCombo(page) {
  await page.goto('/bap-nuoc');
  await page.locator('#rap-nhan-mon').click();
  await page.getByRole('option', { name: 'CineMax Hiệp Phú (TP.HCM)', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm Combo gấu (kèm snack Thái)', exact: true }).click();
}

function heldOrder() {
  const now = Date.now();
  return { maDonHang: 42, maHoaDon: 142, maCumRap: 1, tenCumRap: 'CineMax Hiệp Phú (TP.HCM)',
    trangThai: 'Chờ thanh toán', tongTien: 134000, thoiGianDat: new Date(now).toISOString(),
    thoiGianMayChu: new Date(now).toISOString(), thoiGianHetHan: new Date(now + 600000).toISOString(),
    danhSachMon: [{ maCombo: 2, ten: 'Combo gấu (kèm snack Thái)', soLuong: 1, donGia: 134000, thanhTien: 134000 }], hoanTien: [] };
}

test('khách vãng lai nhập thông tin bằng form đặt vé và thanh toán không đăng nhập', async ({ page }) => {
  await mockMenu(page);
  let order = heldOrder();
  let contact = null;
  await page.route('**/api/datve/mon-rieng/phien', route => route.fulfill({ status: 204 }));
  await page.route('**/api/datve/mon-rieng', route => route.request().method() === 'POST'
    ? route.fulfill({ json: { maKetQua: 'OK', donHang: order } }) : route.fulfill({ json: [order] }));
  await page.route('**/api/datve/mon-rieng/42', route => route.fulfill({ json: { maKetQua: 'OK', donHang: order } }));
  await page.route('**/api/datve/mon-rieng/42/khach-vang-lai', route => {
    contact = route.request().postDataJSON();
    order = { ...order, maKhachHang: 19, tenKhachHang: contact.hoTenKhachVangLai, dienThoai: contact.dienThoaiKhachVangLai, email: contact.emailKhachVangLai };
    return route.fulfill({ json: { maKetQua: 'OK', donHang: order } });
  });
  await page.route('**/api/datve/mon-rieng/42/thanh-toan', async route => {
    expect(contact).not.toBeNull();
    // Giữ trạng thái đang chờ để tái hiện thời điểm cả hai vùng status cùng tồn tại.
    await new Promise(resolve => setTimeout(resolve, 200));
    order = { ...order, trangThai: 'Đã thanh toán' };
    return route.fulfill({ json: { maKetQua: 'OK', donHang: order } });
  });
  await chooseCombo(page);
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  const checkout = page.locator('.standalone-checkout-page');
  await expect(page).toHaveURL(/\/bap-nuoc\/thanh-toan\/42$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(checkout.locator('.checkout-progress [aria-current=step]')).toContainText('Thông tin khách hàng');
  await expect(checkout).toContainText('Thông tin nhận món');
  await expect(checkout.getByRole('button', { name: 'Xác nhận thanh toán', exact: true })).toHaveCount(0);
  await checkout.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(page.locator('#guest-name')).toBeFocused();
  await page.locator('#guest-name').fill('Khách Vãng Lai');
  await page.locator('#guest-phone').fill('0901234567');
  await checkout.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(checkout.getByRole('radio', { name: 'Thanh toán qua Ví MoMo' })).toBeVisible();
  await expect(checkout.locator('.checkout-progress [aria-current=step]')).toContainText('Thanh toán');
  await checkout.getByRole('radio', { name: 'Thanh toán qua VNPAY-QR' }).check();
  await checkout.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click();
  await expect(checkout.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  await expect(page).toHaveURL(/\/bap-nuoc\/don\/42$/);
  await expect(checkout.locator('.checkout-progress [aria-current=step]')).toContainText('Thông tin bắp nước');
  expect(contact).toEqual({ hoTenKhachVangLai: 'Khách Vãng Lai', dienThoaiKhachVangLai: '0901234567', emailKhachVangLai: null });
  await page.reload();
  await expect(page.locator('.standalone-checkout-page')).toContainText('HD-142');
});

test('đặt riêng, thanh toán, reload biên nhận và nhận mã hóa đơn', async ({ page }) => {
  await mockMenu(page, true);
  let order = heldOrder();
  let creates = 0, payments = 0;
  await page.route('**/api/datve/mon-rieng', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: [order] });
    creates++;
    expect(route.request().postDataJSON().danhSachMon).toEqual([{ maCombo: 2, soLuong: 1 }]);
    return route.fulfill({ json: { maKetQua: 'OK', donHang: order } });
  });
  await page.route('**/api/datve/mon-rieng/42', route => route.fulfill({ json: { maKetQua: 'OK', donHang: order } }));
  await page.route('**/api/datve/mon-rieng/42/thanh-toan', route => {
    payments++; order = { ...order, trangThai: 'Đã thanh toán' };
    return route.fulfill({ json: { maKetQua: 'OK', donHang: order } });
  });
  await chooseCombo(page);
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  const checkout = page.locator('.standalone-checkout-page');
  await expect(checkout).toContainText('10:00');
  await checkout.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click();
  await expect(checkout.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  await expect(checkout).toContainText('HD-142');
  await page.reload();
  await expect(page.locator('.standalone-checkout-page')).toContainText('HD-142');
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true })).toHaveCount(0);
  expect(creates).toBe(1); expect(payments).toBe(1);
});

test('mất phản hồi thu tiền: dùng lại cùng khóa và chỉ hiện thành công sau server xác nhận', async ({ page }) => {
  await mockMenu(page, true);
  let order = heldOrder();
  const paymentKeys = [];
  await page.route('**/api/datve/mon-rieng/42', route => route.fulfill({ json: { maKetQua: 'OK', donHang: order } }));
  await page.route('**/api/datve/mon-rieng/42/thanh-toan', route => {
    paymentKeys.push(route.request().postDataJSON().maYeuCau);
    if (paymentKeys.length === 1) return route.fulfill({ status: 503, json: { message: 'Mất phản hồi. Hãy kiểm tra lại.' } });
    order = { ...order, trangThai: 'Đã thanh toán' };
    return route.fulfill({ json: { maKetQua: 'OK', donHang: order } });
  });
  await page.goto('/bap-nuoc?don=42');
  await page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Mất phản hồi');
  await expect(page.getByText('Thanh toán thành công', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click();
  await expect(page.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  expect(paymentKeys).toHaveLength(2); expect(paymentKeys[0]).toBe(paymentKeys[1]);
});

test('hủy đơn trả hàng và không còn nút thu; đơn chờ đối soát khóa cả thu và hủy', async ({ page }) => {
  await mockMenu(page, true);
  let order = heldOrder();
  await page.route('**/api/datve/mon-rieng/42', route => route.fulfill({ json: { maKetQua: 'OK', donHang: order } }));
  await page.route('**/api/datve/mon-rieng/42/huy', route => {
    order = { ...order, trangThai: 'Đã hủy', lyDoHuy: 'KHACH_HUY' };
    return route.fulfill({ json: { maKetQua: 'OK', donHang: order } });
  });
  await page.goto('/bap-nuoc?don=42');
  await page.getByRole('button', { name: 'Hủy đơn', exact: true }).click();
  await expect(page.locator('.standalone-order-status')).toHaveText('Đã hủy');
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true })).toHaveCount(0);
  order = { ...heldOrder(), choDoiSoat: true };
  await page.reload();
  await expect(page.locator('.standalone-order-status')).toContainText('Đang đối soát');
  await expect(page.getByRole('button', { name: 'Hủy đơn', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán', exact: true })).toHaveCount(0);
});

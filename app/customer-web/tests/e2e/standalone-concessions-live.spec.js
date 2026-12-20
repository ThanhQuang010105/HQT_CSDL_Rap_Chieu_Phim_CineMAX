import { expect, test } from '@playwright/test';

test('đặt và thanh toán bắp nước xuyên suốt giao diện, API và SQL thử nghiệm', async ({ page }) => {
  test.skip(!process.env.CINEMAX_TEST_API || !/^cinemax-ci-/.test(process.env.COMPOSE_PROJECT_NAME || ''), 'Chỉ chạy với API và fixture CI riêng.');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const login = await page.request.post('/api/auth/khach-hang/login', { data: { tenDangNhap: 'ci.mon.01', matKhau: 'CineMax@123' } });
  expect(login.ok()).toBe(true);
  await page.goto('/bap-nuoc');
  await page.locator('#rap-nhan-mon').click();
  await page.getByRole('option', { name: 'CineMax CI Món riêng', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm CI Món riêng Combo', exact: true }).click();
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  const checkout = page.locator('.standalone-checkout-page');
  await expect(checkout).toContainText('CI Món riêng Combo');
  await checkout.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click();
  await expect(checkout.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  await expect(checkout).toContainText(/HD-\d+/);
  await page.reload();
  await expect(page.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  await page.getByRole('link', { name: 'Về trang bắp nước', exact: true }).click();
  await expect(page.getByText('Đơn bắp nước của tôi', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('khách vãng lai mua bằng form nhận món và phương thức đặt vé, không gọi đăng nhập', async ({ page }) => {
  test.skip(!process.env.CINEMAX_TEST_API || !/^cinemax-ci-/.test(process.env.COMPOSE_PROJECT_NAME || ''), 'Chỉ chạy với API và fixture CI riêng.');
  const logins = [];
  page.on('request', request => { if (request.url().endsWith('/api/auth/khach-hang/login')) logins.push(request.url()); });
  await page.goto('/bap-nuoc');
  await page.locator('#rap-nhan-mon').click();
  await page.getByRole('option', { name: 'CineMax CI Món riêng', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm CI Món riêng Combo', exact: true }).click();
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
  const checkout = page.locator('.standalone-checkout-page');
  await expect(checkout).toContainText('Thông tin nhận món');
  await page.locator('#guest-name').fill('Khách Vãng Lai CI');
  await page.locator('#guest-phone').fill('09' + Date.now().toString().slice(-8));
  await checkout.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await checkout.getByText('Thanh toán qua Ví MoMo', { exact: true }).click();
  await checkout.getByRole('button', { name: 'Xác nhận thanh toán', exact: true }).click();
  await expect(checkout.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  await expect(checkout).toContainText(/HD-\d+/);
  await page.reload();
  await expect(page.locator('.standalone-order-status')).toHaveText('Thanh toán thành công');
  expect(logins).toEqual([]);
});

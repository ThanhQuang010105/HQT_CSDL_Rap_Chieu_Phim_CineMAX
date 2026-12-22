import { test, expect } from '@playwright/test';

test('menu tài khoản mở khi hover, giữ mở khi di chuột vào và đóng bằng Escape hoặc click ngoài', async ({ page }) => {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill(
    route.request().url().endsWith('/me') ? { json: { maKhachHang: 1, hoTen: 'Nguyễn Văn An' } } : { json: [] }));
  await page.goto('/');
  const trigger = page.locator('#account-trigger');
  const menu = page.locator('.account-dropdown');
  await trigger.hover();
  await expect(menu).toBeVisible();
  await menu.getByRole('link', { name: 'Thông tin cá nhân' }).hover();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
  await page.mouse.move(0, 300);
  await expect(menu).toBeHidden();
  await trigger.hover();
  await trigger.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.hover();
  await page.getByRole('heading', { name: 'Phim đang chiếu', exact: true }).click();
  await expect(menu).toBeHidden();
});

for (const member of [false, true]) {
  test('header cân tỷ lệ và không tràn với ' + (member ? 'tên khách hàng dài' : 'khách vãng lai'), async ({ page }, testInfo) => {
    await page.route(url => url.pathname.startsWith('/api/'), route => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill(path.endsWith('/me')
        ? member ? { json: { maKhachHang: 1, hoTen: 'Nguyễn Thị Khách Hàng Có Họ Tên Rất Dài' } } : { status: 401 }
        : { json: [] });
    });
    await page.goto('/');
    for (const width of [1920, 1440, 1280, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const logo = page.getByRole('link', { name: 'CineMax · Trang chủ' });
      const booking = page.getByRole('link', { name: 'Đặt vé ngay', exact: true });
      const snacks = page.locator('.main-nav').getByRole('link', { name: 'Đặt bắp nước', exact: true });
      const search = page.getByRole('searchbox', { name: 'Tìm phim', exact: true });
      await expect(logo).toBeVisible();
      await expect(booking).toBeVisible();
      await expect(snacks).toBeVisible();
      await expect(search).toBeVisible();
      await expect(page.getByRole('button', { name: 'Chọn rạp', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Lịch chiếu', exact: true })).toBeVisible();
      expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
      if (width >= 1280) {
        const boxes = await Promise.all([logo.locator('img'), booking, snacks, search, page.locator('#account-trigger')].map(element => element.boundingBox()));
        const centers = boxes.map(box => box.y + box.height / 2);
        expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(3);
        expect(boxes[1].x - (boxes[0].x + boxes[0].width)).toBeGreaterThan(40);
      }
      if ([1920, 1440, 390].includes(width)) await page.locator('header.masthead').screenshot({ path: testInfo.outputPath('header-' + width + '.png'), animations: 'disabled' });
    }
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 480 });
      await page.evaluate(() => globalThis.scrollTo(0, 300));
      await expect.poll(() => page.evaluate(() => globalThis.scrollY)).toBeGreaterThan(0);
      const header = await page.locator('header.masthead').boundingBox();
      expect(Math.abs(header.y)).toBeLessThan(1);
      await expect(page.locator('#account-trigger')).toBeVisible();
    }
    await expect(page.locator('header.masthead')).toHaveCSS('background-color', 'rgb(15, 23, 42)');
    await page.getByRole('button', { name: 'Chọn rạp', exact: true }).click();
    await expect(page.getByText('Hiện chưa có rạp đang hoạt động.', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Lịch chiếu', exact: true }).click();
    await expect(page).toHaveURL(/\/lich-chieu$/);
    await expect(page.getByRole('heading', { name: 'Lịch chiếu', exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Hiện chưa có suất chiếu mở bán.');
    await page.locator('#account-trigger').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.account-dropdown')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.account-dropdown')).toBeHidden();
    await expect(page.locator('#account-trigger')).toBeFocused();
    await page.getByRole('searchbox', { name: 'Tìm phim', exact: true }).fill('Phim QA');
    await page.getByRole('button', { name: 'Tìm phim', exact: true }).click();
    await expect(page).toHaveURL(/tim=Phim\+QA/);
  });
}

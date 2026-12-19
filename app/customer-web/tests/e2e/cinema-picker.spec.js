import { expect, test } from '@playwright/test';

const cinemas = Array.from({ length: 19 }, (_, i) => ({ maCumRap: i + 1, tenCumRap: 'CineMax ' + String(i + 1).padStart(2, '0') }));
async function setup(page, handler) {
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401, json: {} });
    if (path === '/api/datve/mon-rieng/rap') return handler ? handler(route) : route.fulfill({ json: cinemas });
    if (/^\/api\/datve\/rap\/\d+$/.test(path)) {
      const id = Number(path.split('/').at(-1));
      return route.fulfill({ json: { maCumRap: id, tenCumRap: 'CineMax ' + String(id).padStart(2, '0'), diaChi: '123 Đường kiểm thử', thanhPho: 'TP.HCM', phimSapChieu: [], bangGia: [] } });
    }
    if (path === '/api/datve/suat-chieu') return route.fulfill({ json: [{ maSuatChieu: 70, maCumRap: 1, tenCumRap: 'CineMax 01',
      maPhim: 1, tenPhim: 'Phim kiểm thử', tenPhong: 'Phòng 01', thoiGianBatDau: '2030-01-01T10:00:00' }] });
    return route.fulfill({ json: [] });
  });
  await page.goto('/');
}

test('hover hiển thị 3 cột, đi vào danh sách không đóng, click ngoài và Escape đóng', async ({ page }) => {
  await setup(page);
  const trigger = page.getByRole('button', { name: 'Chọn rạp', exact: true });
  await trigger.hover();
  const menu = page.locator('#header-cinema-list');
  await expect(menu.getByRole('link')).toHaveCount(19);
  expect(await menu.locator('ul').evaluate(el => globalThis.getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(3);
  await menu.getByRole('link', { name: 'CineMax 01', exact: true }).hover();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden(); await expect(trigger).toBeFocused();
  await trigger.click(); await expect(menu).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm phim', exact: true }).click();
  await expect(menu).toBeHidden();
});

test('bàn phím chọn rạp chuyển tới trang thông tin và lịch chiếu riêng', async ({ page }) => {
  await setup(page);
  const trigger = page.getByRole('button', { name: 'Chọn rạp', exact: true });
  await trigger.focus(); await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('link', { name: 'CineMax 01', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/rap\/1$/);
  await expect(page.locator('#header-cinema-list')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'CineMax 01', exact: true })).toBeVisible();
  await expect(page.locator('.cinema-film')).toHaveCount(1);
});

test('lỗi API có thử lại, danh sách rỗng và rạp không có suất không tạo dữ liệu giả', async ({ page }) => {
  let attempts = 0;
  await setup(page, route => ++attempts === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: cinemas }));
  await page.getByRole('button', { name: 'Chọn rạp', exact: true }).click();
  await expect(page.locator('#header-cinema-list').getByRole('alert')).toContainText('Không tải được');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await page.getByRole('link', { name: 'CineMax 02', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'CineMax 02', exact: true })).toBeVisible();
  await expect(page.getByText('Hiện chưa có lịch chiếu tại rạp này.', { exact: true })).toBeVisible();
  await page.route('**/api/datve/mon-rieng/rap', route => route.fulfill({ json: [] }));
  await page.reload();
  await page.getByRole('button', { name: 'Chọn rạp', exact: true }).click();
  await expect(page.getByText('Hiện chưa có rạp đang hoạt động.', { exact: true })).toBeVisible();
});

test('mobile mở bằng chạm, danh sách một cột chỉ cuộn bên trong', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  try {
    await setup(page);
    const trigger = page.getByRole('button', { name: 'Chọn rạp', exact: true });
    await trigger.tap();
    const menu = page.locator('#header-cinema-list');
    await expect(menu.getByRole('link')).toHaveCount(19);
    expect(await menu.locator('ul').evaluate(el => globalThis.getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    expect(await menu.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await trigger.tap(); await expect(menu).toBeHidden();
  } finally { await context.close(); }
});

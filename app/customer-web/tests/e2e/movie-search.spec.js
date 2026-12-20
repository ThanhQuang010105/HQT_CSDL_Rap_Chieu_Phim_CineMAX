import { test, expect } from '@playwright/test';

async function setup(page) {
  const movies = [
    { maPhim: 1, tenPhim: 'Hành trình ánh sáng', theLoai: 'Phiêu lưu' },
    { maPhim: 2, tenPhim: 'Hành trình ngày mai', theLoai: 'Gia đình' },
  ];
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401 });
    if (path === '/api/datve/phim') return route.fulfill({ json: movies });
    if (path === '/api/datve/suat-chieu') return route.fulfill({ json: [
      { ...movies[0], maSuatChieu: 1 }, { ...movies[0], maSuatChieu: 2 },
    ] });
    if (path === '/api/phim/sap-chieu') return route.fulfill({ json: [movies[1]] });
    return route.fulfill({ json: [] });
  });
}

test('tìm kiếm hiển thị riêng kết quả, một phim luôn ở giữa desktop và mobile', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Tìm phim', exact: true }).fill('ánh sáng');
  await page.getByRole('searchbox', { name: 'Tìm phim', exact: true }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Kết quả tìm kiếm phim' })).toBeVisible();
  const cards = page.locator('.movie-search-grid .movie-card');
  await expect(cards).toHaveCount(1);
  await expect(cards.getByRole('link', { name: 'Đặt vé', exact: true })).toHaveAttribute('href', '/phim/1');
  await expect(page.locator('#home-filter-bar, .upcoming-movies, .home-banner')).toHaveCount(0);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await cards.boundingBox();
    expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  }
});

test('tìm cả phim đang chiếu và sắp chiếu, không lặp theo suất và giữ nhóm phim ở giữa', async ({ page }) => {
  await setup(page);
  await page.goto('/?tim=Hành+trình');
  const cards = page.locator('.movie-search-grid .movie-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.locator('h3')).toHaveText(['Hành trình ánh sáng', 'Hành trình ngày mai']);
  await expect(cards.nth(1).getByRole('link', { name: 'Tìm hiểu thêm' })).toHaveAttribute('href', '/phim/2');
  const first = await cards.first().boundingBox();
  const last = await cards.last().boundingBox();
  expect(Math.abs((first.x + last.x + last.width) / 2 - 640)).toBeLessThan(2);
  await page.getByRole('searchbox', { name: 'Tìm phim', exact: true }).fill('không có phim này');
  await page.getByRole('searchbox', { name: 'Tìm phim', exact: true }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy phim' })).toBeVisible();
  await expect(cards).toHaveCount(0);
});

test('chỉ tìm khi xác nhận, thêm hoặc xóa chữ giữ nguyên kết quả và URL', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  const input = page.getByRole('searchbox', { name: 'Tìm phim', exact: true });
  const heading = page.getByRole('heading', { name: 'Kết quả tìm kiếm phim' });
  await input.fill('ánh sáng');
  await expect(page).toHaveURL('/');
  await expect(heading).toHaveCount(0);
  await input.press('Enter');
  const submitted = page.url();
  const titles = page.locator('.movie-search-grid h3');
  await expect(titles).toHaveText(['Hành trình ánh sáng']);
  await input.press('End');
  await input.pressSequentially(' ngày mai');
  await expect(page).toHaveURL(submitted);
  await expect(titles).toHaveText(['Hành trình ánh sáng']);
  await input.fill('');
  await expect(page).toHaveURL(submitted);
  await expect(titles).toHaveText(['Hành trình ánh sáng']);
  await input.fill('ngày mai');
  await input.press('Enter');
  await expect(titles).toHaveText(['Hành trình ngày mai']);
  await input.fill('');
  await input.press('Enter');
  await expect(page).toHaveURL('/');
  await expect(heading).toHaveCount(0);
});

test('gõ và xóa từ khóa từ header khi đang cuộn không kéo trang lên', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  const input = page.getByRole('searchbox', { name: 'Tìm phim', exact: true });
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 700 });
    await page.locator('.movie-card').first().waitFor();
    await page.evaluate(() => globalThis.scrollTo(0, 500));
    const before = await page.evaluate(() => globalThis.scrollY);
    expect(before).toBeGreaterThan(100);
    await input.click();
    expect(Math.abs(await page.evaluate(() => globalThis.scrollY) - before)).toBeLessThanOrEqual(2);
    await input.pressSequentially('ánh sáng');
    expect(Math.abs(await page.evaluate(() => globalThis.scrollY) - before)).toBeLessThanOrEqual(2);
    await input.fill('');
    expect(Math.abs(await page.evaluate(() => globalThis.scrollY) - before)).toBeLessThanOrEqual(2);
    await expect(page).toHaveURL('/');
    await input.blur();
  }
  await input.fill('ánh sáng');
  await input.press('Enter');
  await expect(page.locator('.movie-search-grid .movie-card')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => globalThis.scrollY)).toBe(0);
});

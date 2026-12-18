import { expect, test } from '@playwright/test';

const image = '<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="450"><rect width="1500" height="450" fill="#171d38"/></svg>';
const rows = [
  { maBanner: 1, tieuDe: 'Phim hot tháng 12', objectKey: 'banner/ci-one.webp', linkLienKet: null },
  { maBanner: 2, tieuDe: 'Ưu đãi CineMax', objectKey: 'banner/ci-two.webp', linkLienKet: '/?uu-dai=1' },
];
async function setup(page, data = rows) {
  await page.route('https://assets.cinemax.test/**', route => route.fulfill({ contentType: 'image/svg+xml', body: image }));
  await page.route('**/api/banner', route => route.fulfill({ json: data }));
  await page.goto('/');
}

test('banner tự lướt mỗi 5 giây, quay vòng và tạm dừng khi hover hoặc focus', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  const root = page.getByRole('region', { name: 'Thông tin nổi bật' });
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await page.clock.fastForward(5000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
  await page.clock.fastForward(5000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await root.hover();
  await page.clock.fastForward(10000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await page.mouse.move(0, 0);
  await page.clock.fastForward(5000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
  const next = root.getByRole('button', { name: 'Banner tiếp theo', exact: true });
  await next.focus();
  await page.clock.fastForward(10000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
  await next.evaluate(button => button.blur());
  await page.clock.fastForward(5000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
});

test('chế độ giảm chuyển động không tự đổi banner nhưng vẫn chuyển thủ công được', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await setup(page);
  const root = page.getByRole('region', { name: 'Thông tin nổi bật' });
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await page.clock.fastForward(15000);
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await root.getByRole('button', { name: 'Banner tiếp theo', exact: true }).click();
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
});
test('banner đứng trước bộ lọc và phim, chuyển bằng mũi tên và bàn phím', async ({ page }) => {
  await setup(page);
  const root = page.getByRole('region', { name: 'Thông tin nổi bật' });
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await expect(root.getByRole('link')).toHaveCount(0);
  const box = await root.boundingBox();
  const filters = await page.locator('#home-filter-bar').boundingBox();
  expect(box.y + box.height).toBeLessThan(filters.y);
  await root.getByRole('button', { name: 'Banner tiếp theo', exact: true }).click();
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
  await expect(root.getByRole('link')).toHaveAttribute('href', /[?]uu-dai=1$/);
  await root.getByRole('button', { name: 'Banner trước', exact: true }).click();
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  const next = root.getByRole('button', { name: 'Banner tiếp theo', exact: true });
  await next.press('ArrowRight');
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
  await next.press('ArrowLeft');
  await expect(root.getByRole('img')).toHaveAttribute('alt', rows[0].tieuDe);
  await expect(next).toBeFocused();
  await expect(root.getByRole('button')).toHaveCount(2);
});
test('một banner không cần các nút chuyển, link không an toàn bị bỏ', async ({ page }) => {
  await setup(page, [{ ...rows[0], linkLienKet: 'javascript:alert(1)' }]);
  const root = page.getByRole('region', { name: 'Thông tin nổi bật' });
  await expect(root.getByRole('img')).toBeVisible();
  await expect(root.getByRole('button')).toHaveCount(0);
  await expect(root.getByRole('link')).toHaveCount(0);
});
test('không có banner, API lỗi hoặc ảnh hỏng vẫn dùng được danh sách phim', async ({ page }) => {
  await setup(page, []);
  await expect(page.locator('#home-banners')).toBeHidden();
  await page.route('**/api/banner', route => route.fulfill({ status: 503 }));
  await page.reload();
  await expect(page.locator('#home-banners')).toBeHidden();
  await page.route('**/api/banner', route => route.fulfill({ json: rows }));
  await page.route('https://assets.cinemax.test/**', route => route.abort());
  await page.reload();
  await expect(page.locator('#home-banners')).toBeHidden();
  await expect(page.getByRole('heading', { name: /^phim đang chiếu$/i })).toBeVisible();
});
for (const width of [390, 768, 1280, 1440]) {
  test('banner không tràn ngang ở chiều rộng ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setup(page);
    const root = page.getByRole('region', { name: 'Thông tin nổi bật' });
    await expect(root.getByRole('img')).toBeVisible();
    const box = await root.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await root.getByRole('button', { name: 'Banner tiếp theo', exact: true }).click();
    await expect(root.getByRole('img')).toHaveAttribute('alt', rows[1].tieuDe);
    expect(await page.locator('body').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}

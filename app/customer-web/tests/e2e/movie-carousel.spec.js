import { expect, test } from '@playwright/test';

test('trang chủ giới hạn ba lượt bốn phim và Xem thêm mở toàn bộ danh sách', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const movies = Array.from({ length: 15 }, (_, index) => ({
    maPhim: index + 1, maSuatChieu: index + 1, maCumRap: 1, tenCumRap: 'CineMax',
    tenPhim: 'Phim kiểm thử ' + (index + 1), thoiGianBatDau: '2030-05-20T18:00:00',
  }));
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill(path.endsWith('/me') ? { status: 401 } : { json: path.endsWith('/suat-chieu') ? movies : [] });
  });
  await page.goto('/');
  await expect(page.locator('.movie-card')).toHaveCount(12);
  const dots = page.getByRole('group', { name: 'Chọn lượt phim' });
  await expect(dots.getByRole('button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Phim tiếp theo' }).click();
  await expect(dots.getByRole('button', { name: 'Lượt phim 2' })).toHaveAttribute('aria-pressed', 'true');
  await dots.getByRole('button', { name: 'Lượt phim 3' }).click();
  await expect(dots.getByRole('button', { name: 'Lượt phim 3' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Phim tiếp theo' })).toBeDisabled();
  await page.getByRole('button', { name: 'Phim trước' }).click();
  await expect(dots.getByRole('button', { name: 'Lượt phim 2' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Xem thêm', exact: true }).click();
  await expect(page).toHaveURL(/\/phim$/);
  await expect(page.locator('.movie-all-grid .movie-card')).toHaveCount(15);
  await expect(dots).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.movie-all-grid .movie-card')).toHaveCount(15);
  await page.goBack();
  await expect(page.locator('.movie-card')).toHaveCount(12);
});

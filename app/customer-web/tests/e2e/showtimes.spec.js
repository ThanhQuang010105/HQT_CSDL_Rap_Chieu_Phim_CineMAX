import { expect, test } from '@playwright/test';

const movie = { maPhim: 1, tenPhim: 'Phim A', maCumRap: 10, tenCumRap: 'CineMax Huế',
  diaChiCumRap: '20 Hai Bà Trưng', tenPhong: 'Phòng 1', loaiPhong: '2D Standard', soGheTrong: 5 };
const rows = [
  { ...movie, maSuatChieu: 11, thoiGianBatDau: '2030-06-02T19:00:00' },
  { ...movie, maSuatChieu: 12, thoiGianBatDau: '2030-06-01T20:00:00' },
  { ...movie, maSuatChieu: 13, thoiGianBatDau: '2030-06-01T10:00:00', soGheTrong: 0 },
  { ...movie, maSuatChieu: 14, thoiGianBatDau: '2030-06-01T13:00:00', loaiPhong: '3D' },
  { ...movie, maSuatChieu: 15, thoiGianBatDau: '2030-06-01T16:00:00', maCumRap: 20, tenCumRap: 'CineMax Hà Nội' },
  { ...movie, maSuatChieu: 16, thoiGianBatDau: '2030-06-01T12:00:00', maPhim: 2, tenPhim: 'Phim B' },
  { ...movie, maSuatChieu: 17, thoiGianBatDau: '2030-06-01T15:00:00', maPhim: 3, tenPhim: 'Phim sắp chiếu' },
];

async function setup(page, fail = false) {
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401 });
    if (path === '/api/datve/suat-chieu') {
      if (fail) {
        fail = false;
        return route.fulfill({ status: 503, json: {} });
      }
      return route.fulfill({ json: rows });
    }
    if (path === '/api/phim/sap-chieu') return route.fulfill({ json: [{ maPhim: 3 }] });
    if (path === '/api/datve/phim') return route.fulfill({ json: [{ maPhim: 4, tenPhim: 'Chưa có lịch' }] });
    if (path.endsWith('/so-do-ghe')) return route.fulfill({ json: { ...rows[0], danhSachGhe: [] } });
    return route.fulfill({ json: [] });
  });
}

test('lịch chiếu theo ngày, phim và rạp dẫn tới đúng suất được chọn', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Lịch chiếu', exact: true }).click();
  const date = page.getByRole('combobox', { name: '1. Ngày' });
  const film = page.getByRole('combobox', { name: '2. Phim' });
  const cinema = page.getByRole('combobox', { name: '3. Rạp' });
  await expect(date).toHaveValue('2030-06-01');
  await expect(film.locator('option')).toHaveText(['Chọn phim', 'Phim A', 'Phim B', 'Chưa có lịch']);
  await film.selectOption('1');
  const venues = page.locator('.schedule-venue');
  await expect(venues).toHaveCount(2);
  await expect(venues.first()).toContainText('20 Hai Bà Trưng');
  await expect(venues.first().locator('h4')).toHaveText(['2D Standard', '3D']);
  await expect(venues.first().locator('[aria-disabled=true]')).toHaveText('10:00');
  await expect(venues.first().locator('.is-next')).toHaveText('13:00');
  await cinema.selectOption('20');
  await page.reload();
  await expect(venues).toHaveCount(1);
  await expect(venues.getByRole('link', { name: '16:00 · Phòng 1' })).toHaveAttribute('href', '/phim/1?suat=15#chon-ve');
  await date.selectOption('2030-06-02');
  await expect(cinema).toHaveValue('');
  await expect(film).toHaveValue('');
  const seats = page.waitForRequest('**/api/datve/suat-chieu/11/so-do-ghe');
  await venues.getByRole('link', { name: '19:00 · Phòng 1' }).click();
  await seats;
  await expect(page).toHaveURL(/\/phim\/1\?suat=11#chon-ve$/);
  await expect(page.locator('.movie-date[aria-pressed=true]')).toContainText('02/06');
});

test('thử lại khi lịch lỗi, phim chưa có suất và bố cục hẹp', async ({ page }) => {
  await setup(page, true);
  await page.goto('/lich-chieu');
  await page.getByRole('alert').getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.locator('.schedule-venue')).toHaveCount(3);
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole('combobox', { name: '2. Phim' }).selectOption('4');
  await expect(page.getByText('Chưa có suất chiếu', { exact: true })).toBeVisible();
  await expect(page.locator('.schedule-venue')).toHaveCount(0);
});

test('chỉ hiện ba phim, mở tất cả lịch rồi lọc phim trong danh sách đầy đủ', async ({ page }) => {
  await setup(page);
  await page.route('**/api/datve/phim', route => route.fulfill({
    json: Array.from({ length: 4 }, (_, i) => ({ maPhim: i + 4, tenPhim: 'Phim bổ sung ' + i })),
  }));
  await page.goto('/lich-chieu');
  const results = page.locator('#schedule-results .schedule-film');
  const all = page.getByRole('button', { name: 'Xem tất cả lịch chiếu', exact: true });
  await expect(page.getByRole('combobox', { name: '2. Phim' }).locator('option')).toHaveCount(7);
  await expect(results).toHaveCount(3);
  await expect(all).toBeVisible();
  await all.click();
  await expect(results).toHaveCount(6);
  await expect(all).toHaveCount(0);
  const collapse = page.getByRole('button', { name: 'Thu gọn', exact: true });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('combobox', { name: '1. Ngày' })).toHaveValue('2030-06-01');
  await collapse.click();
  await expect(results).toHaveCount(3);
  await expect(all).toHaveAttribute('aria-expanded', 'false');
  await all.click();
  await expect(results).toHaveCount(6);
  await page.goBack();
  await expect(results).toHaveCount(3);
  await page.getByRole('combobox', { name: '2. Phim' }).selectOption('7');
  await expect(results).toHaveCount(1);
  await expect(results).toContainText('Phim bổ sung 3');
  await expect(all).toHaveCount(0);
});

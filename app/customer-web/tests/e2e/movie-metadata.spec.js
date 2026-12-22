import { expect, test } from '@playwright/test';

const movie = {
  maPhim: 101, maSuatChieu: 201, maCumRap: 1, tenCumRap: 'CineMax',
  tenPhim: 'Phim thử nghiệm', tenGoc: 'Original title', daoDien: 'Đạo diễn QA',
  dienVien: 'Diễn viên QA', moTa: 'Nội dung phim từ API', quocGia: 'Việt Nam',
  ngonNgu: 'Tiếng Việt', linkTrailer: 'https://www.youtube.com/watch?v=AbcDefGhI12',
  objectKey: 'movies/qa.jpg', thoiLuong: 120, gioiHanTuoi: 13, theLoai: 'Hành động',
  ngayKhoiChieu: '2030-05-01', thoiGianBatDau: '2030-05-20T18:00:00', tenPhong: 'P1',
};
async function setup(page, row) {
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const pathname = new URL(route.request().url()).pathname;
    return route.fulfill(pathname.endsWith('/me') ? { status: 401 }
      : { json: pathname.endsWith('/suat-chieu') ? [row] : [] });
  });
  await page.route('https://assets.cinemax.test/**', route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#123"/></svg>',
  }));
  await page.route('https://www.youtube-nocookie.com/embed/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Trailer player</p>' }));
  await page.goto('/');
}
test('poster, trailer và hồ sơ phim lấy từ API trên danh sách và chi tiết', async ({ page }) => {
  await setup(page, movie);
  const card = page.locator('.movie-card');
  await expect(card.locator('img')).toHaveAttribute('src', 'https://assets.cinemax.test/movies/qa.jpg');
  await card.getByRole('button', { name: 'Xem Trailer' }).click();
  const modal = page.getByRole('dialog', { name: 'Trailer · ' + movie.tenPhim });
  await expect(modal).toBeVisible();
  await expect(modal.locator('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/AbcDefGhI12?autoplay=1&rel=0');
  expect(page.context().pages()).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Xem Trailer' })).toBeFocused();
  await card.locator('.movie-art').hover();
  await expect(card.locator('.poster-overlay')).toContainText('120 phút');
  await expect(card.locator('.poster-overlay')).toContainText(movie.quocGia);
  await expect(card.locator('.poster-overlay')).toContainText(movie.ngonNgu);
  await card.getByRole('link', { name: 'Đặt vé', exact: true }).click();
  await expect(page.locator('.movie-production')).toContainText(movie.daoDien);
  await expect(page.locator('.movie-production')).toContainText(movie.dienVien);
  await expect(page.locator('.movie-production')).toContainText(movie.tenGoc);
  await expect(page.locator('.movie-synopsis')).toContainText(movie.moTa);
  await page.getByRole('button', { name: 'Xem Trailer' }).click();
  await expect(page.getByRole('dialog').locator('iframe')).toHaveAttribute('src', /embed\/AbcDefGhI12/);
  await page.getByRole('button', { name: 'Đóng hộp thoại' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('thiếu poster hoặc trailer không lấy nội dung phim khác thay thế', async ({ page }) => {
  await setup(page, { ...movie, tenPhim: 'Phi Vụ Động Trời 2', objectKey: null, linkTrailer: 'javascript:alert(1)' });
  const card = page.locator('.movie-card');
  await expect(card).toContainText('Chưa có poster');
  await expect(card.locator('img')).toHaveCount(0);
  await card.getByRole('button', { name: 'Xem Trailer' }).click();
  const toast = page.locator('.customer-toast');
  await expect(toast.getByRole('status')).toContainText('chưa có trailer');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const box = await toast.boundingBox();
  expect(box.x).toBeGreaterThan(page.viewportSize().width / 2);
  expect(box.y).toBeLessThan(50);
  await toast.getByRole('button', { name: 'Đóng thông báo' }).click();
  await expect(toast).toHaveCount(0);
  await expect(card.getByRole('link', { name: 'Đặt vé', exact: true })).toBeVisible();
});

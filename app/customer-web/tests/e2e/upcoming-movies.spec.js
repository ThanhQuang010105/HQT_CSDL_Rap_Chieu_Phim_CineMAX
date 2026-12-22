import { test, expect } from '@playwright/test';

async function prepare(page, fail = false, withTrailer = true) {
  const upcoming = Array.from({ length: 15 }, (_, i) => ({ maPhim: 100 + i, tenPhim: 'Phim sắp chiếu ' + i,
    ngayKhoiChieu: '2030-12-20', thoiLuong: 110, theLoai: 'Hành động', quocGia: 'Việt Nam',
    linkTrailer: withTrailer ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' : null, objectKey: 'upcoming/poster.jpg' }));
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401 });
    if (path === '/api/phim/sap-chieu') return route.fulfill(fail ? { status: 503 } : { json: upcoming });
    if (path.endsWith('/suat-chieu')) return route.fulfill({ json: [{ maPhim: 1, maSuatChieu: 2,
      tenPhim: 'Phim hiện tại', tenCumRap: 'CineMax', thoiGianBatDau: '2030-05-20T18:00:00' }] });
    return route.fulfill({ json: [] });
  });
}

test('phim sắp chiếu nằm dưới phim đang chiếu, giới hạn 12 phim và xem thêm đủ danh sách', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await prepare(page);
  await page.goto('/');
  const section = page.getByRole('region', { name: 'Phim sắp chiếu', exact: true });
  await expect(section.locator('.movie-card')).toHaveCount(12);
  await expect(section.getByRole('link', { name: 'Đặt vé', exact: true })).toHaveCount(0);
  await expect(section).toContainText('Khởi chiếu: 20/12/2030');
  const showing = await page.getByRole('heading', { name: 'Phim đang chiếu' }).boundingBox();
  const heading = await section.getByRole('heading', { name: 'Phim sắp chiếu', exact: true }).boundingBox();
  expect(heading.y).toBeGreaterThan(showing.y);
  await section.getByRole('button', { name: 'Phim tiếp theo' }).click();
  await expect(section.getByRole('button', { name: 'Lượt phim 2' })).toHaveAttribute('aria-pressed', 'true');
  await section.getByRole('link', { name: 'Xem thêm', exact: true }).click();
  await expect(page).toHaveURL(/\/phim-sap-chieu$/);
  await expect(page.locator('.movie-all-grid .movie-card')).toHaveCount(15);
  await page.reload();
  await expect(page.locator('.movie-all-grid .movie-card')).toHaveCount(15);
});

test('chi tiết phim sắp chiếu có trailer nhưng không có lịch chọn ghế kể cả URL có mã suất', async ({ page }) => {
  await prepare(page);
  await page.goto('/phim/100?suat=2');
  await expect(page.getByRole('heading', { name: 'Phim sắp chiếu 0', exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Hiện chưa có lịch chiếu');
  await expect(page.locator('.movie-schedule')).toHaveCount(0);
  await expect(page.locator('#flow-step-1')).toHaveCount(0);
  await page.getByRole('button', { name: /Xem Trailer/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('iframe')).toHaveAttribute('src', /youtube.*embed/);
});

test('API phim sắp chiếu lỗi không làm mất danh sách đang chiếu', async ({ page }) => {
  await prepare(page, true);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Xem Phim hiện tại', exact: true })).toBeVisible();
  const section = page.getByRole('region', { name: 'Phim sắp chiếu', exact: true });
  await expect(section.getByRole('alert')).toContainText('Không thể tải phim sắp chiếu');
});


test('card có ngày khởi chiếu trước tên và Tìm hiểu thêm mở chi tiết phim', async ({ page }) => {
  await prepare(page);
  await page.goto('/phim-sap-chieu');
  const card = page.locator('.movie-card').first();
  const date = await card.locator('.upcoming-release').boundingBox();
  const title = await card.getByRole('heading').boundingBox();
  expect(date.y).toBeLessThan(title.y);
  await card.getByRole('link', { name: 'Tìm hiểu thêm', exact: true }).click();
  await expect(page).toHaveURL(/\/phim\/100$/);
  await expect(page.getByText('Hiện chưa có lịch chiếu', { exact: true })).toBeVisible();
});

test('phim sắp chiếu chưa có trailer vẫn có nút và thông báo góc phải tự đóng', async ({ page }) => {
  await page.clock.install();
  await prepare(page, false, false);
  await page.goto('/phim-sap-chieu');
  const card = page.locator('.movie-card').first();
  await card.getByRole('button', { name: 'Xem Trailer' }).click();
  const toast = page.locator('.customer-toast');
  await expect(toast.getByRole('status')).toContainText('Phim sắp chiếu 0');
  await expect(toast).toHaveCount(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card.getByRole('link', { name: 'Tìm hiểu thêm', exact: true })).toBeVisible();
  await page.clock.fastForward(5100);
  await expect(toast).toHaveCount(0);
});

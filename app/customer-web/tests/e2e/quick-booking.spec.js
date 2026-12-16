import { expect, test } from '@playwright/test';

test('đặt nhanh chỉ chọn suất thuộc rạp, phim và ngày đã chọn', async ({ page }) => {
  const rows = [
    { maCumRap: 1, tenCumRap: 'CineMax TP.HCM', thanhPho: 'TP.HCM', maPhim: 5, tenPhim: 'Phim kiểm thử', maSuatChieu: 70, thoiGianBatDau: '2026-12-17T08:00:00', tenPhong: 'Phòng 01' },
    { maCumRap: 2, tenCumRap: 'CineMax Hà Nội', thanhPho: 'Hà Nội', maPhim: 6, tenPhim: 'Phim khác', maSuatChieu: 71, thoiGianBatDau: '2026-12-18T19:00:00', tenPhong: 'Phòng 02' },
  ];
  await page.route('**/api/datve/suat-chieu', route => route.fulfill({ json: rows }));
  await page.route('**/api/banner', route => route.fulfill({ json: [] }));
  await page.goto('/');
  const bar = page.getByRole('region', { name: 'Đặt vé nhanh', exact: true });
  const cinema = bar.getByRole('combobox', { name: 'Chọn rạp', exact: true });
  const movie = bar.getByRole('combobox', { name: 'Chọn phim', exact: true });
  const date = bar.getByRole('combobox', { name: 'Chọn ngày', exact: true });
  const showtime = bar.getByRole('combobox', { name: 'Chọn suất', exact: true });
  const book = bar.getByRole('button', { name: 'Đặt ngay', exact: true });
  await expect(cinema).toBeEnabled();
  await expect(movie).toBeDisabled();
  await cinema.selectOption('1');
  await movie.selectOption('5');
  await date.selectOption('2026-12-17');
  await showtime.selectOption('70');
  await expect(book).toBeEnabled();
  await cinema.selectOption('2');
  await expect(movie).toHaveValue('');
  await expect(date).toBeDisabled();
  await expect(book).toBeDisabled();
  await movie.selectOption('6');
  await date.selectOption('2026-12-18');
  await showtime.selectOption('71');
  await page.route('**/api/datve/suat-chieu/71/so-do-ghe', route => route.fulfill({ status: 503 }));
  const request = page.waitForRequest('**/api/datve/suat-chieu/71/so-do-ghe');
  await book.click();
  await request;
  const barBox = await bar.boundingBox();
  const headingBox = await page.getByRole('heading', { name: /^phim đang chiếu$/i }).boundingBox();
  expect(barBox.y + barBox.height).toBeLessThan(headingBox.y);
});

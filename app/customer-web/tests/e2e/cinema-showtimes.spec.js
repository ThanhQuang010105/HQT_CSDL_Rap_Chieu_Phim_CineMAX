import { expect, test } from '@playwright/test';

test('lọc khu vực, đổi ngày, thu gọn rạp và chọn đúng suất chiếu', async ({ page }) => {
  const first = { maPhim: 1, tenPhim: 'Phim QA', maCumRap: 1, tenCumRap: 'CineMax A', thanhPho: 'TP.HCM',
    diaChiCumRap: 'Địa chỉ rạp A', loaiPhong: '2D Standard', maPhong: 1, tenPhong: 'P1', thoiGianBatDau: '2030-05-20T18:00:00', maSuatChieu: 11 };
  const rows = [first, { ...first, maSuatChieu: 12, maCumRap: 2, tenCumRap: 'CineMax B', thanhPho: 'Đà Nẵng',
    diaChiCumRap: 'Địa chỉ rạp B', loaiPhong: '3D', thoiGianBatDau: '2030-05-21T19:00:00' }];
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill(path.endsWith('/me') ? { status: 401 } : { json: path.endsWith('/suat-chieu') ? rows : [] });
  });
  await page.goto('/phim/1');
  const a = page.locator('.cinema-showtime-card').filter({ hasText: 'CineMax A' });
  const b = page.locator('.cinema-showtime-card').filter({ hasText: 'CineMax B' });
  await expect(a).toContainText('Địa chỉ rạp A');
  await expect(a.getByRole('link', { name: '18:00 · P1' })).toHaveAttribute('href', '/phim/1?suat=11#chon-ve');
  await expect(b).toContainText('Hiện chưa có lịch chiếu');
  await a.locator('summary').click();
  await expect(a.getByRole('link')).toBeHidden();
  await a.locator('summary').click();
  await page.getByRole('group', { name: 'Ngày chiếu' }).getByRole('button').nth(1).click();
  await expect(a).toContainText('Hiện chưa có lịch chiếu');
  await expect(b).toContainText('3D');
  await page.getByRole('combobox', { name: 'Khu vực' }).click();
  const filterBox = await page.getByRole('combobox', { name: 'Khu vực' }).boundingBox();
  const menuBox = await page.getByRole('listbox', { name: 'Khu vực' }).boundingBox();
  expect(Math.abs(filterBox.width - menuBox.width)).toBeLessThan(1);
  await page.getByRole('combobox', { name: 'Khu vực' }).press('End');
  await page.getByRole('combobox', { name: 'Khu vực' }).press('Enter');
  await expect(a).toHaveCount(0);
  await expect(b.getByRole('link', { name: '19:00 · P1' })).toHaveAttribute('href', '/phim/1?suat=12#chon-ve');
  await b.getByRole('link', { name: '19:00 · P1' }).click();
  await expect(page).toHaveURL(/\/phim\/1\?suat=12#chon-ve$/);
});

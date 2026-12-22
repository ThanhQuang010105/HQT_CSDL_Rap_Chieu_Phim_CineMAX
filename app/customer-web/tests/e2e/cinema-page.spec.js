import { expect, test } from '@playwright/test';

const movie = { maPhim: 1, tenPhim: 'Phim kiểm thử tên dài tại rạp', thoiLuong: 120, gioiHanTuoi: 13, theLoai: 'Hành động', quocGia: 'Việt Nam', ngonNgu: 'Tiếng Việt' };
async function setup(page, fail = false, upcomingRoute) {
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401, json: {} });
    if (path === '/api/datve/rap/1') return fail ? route.fulfill({ status: 404, json: { message: 'Rạp không tồn tại hoặc hiện chưa hoạt động.' } })
      : route.fulfill({ json: { maCumRap: 1, tenCumRap: 'CineMax Hùng Vương', diaChi: '126 Hùng Vương, TP.HCM', thanhPho: 'TP.HCM',
        bangGia: [
          { loaiPhong: '2D Standard', loaiNgay: 'Ngày thường', khungGio: 'Suất sớm', giaVe: 75000 },
          { loaiPhong: '2D Standard', loaiNgay: 'Ngày thường', khungGio: 'Suất tối', giaVe: 90000 },
          { loaiPhong: '2D Standard', loaiNgay: 'Cuối tuần', khungGio: 'Suất sớm', giaVe: 85000 },
          { loaiPhong: '3D', loaiNgay: 'Ngày thường', khungGio: 'Suất sớm', giaVe: 100000 },
        ] } });
    if (path === '/api/phim/sap-chieu') return upcomingRoute ? upcomingRoute(route)
      : route.fulfill({ json: [{ ...movie, maPhim: 3, tenPhim: 'Phim sắp chiếu chung từ trang chủ', ngayKhoiChieu: '2030-02-01' }] });
    if (path === '/api/datve/suat-chieu') return route.fulfill({ json: [
      ...[1,2,3].map((day, i) => ({ ...movie, maCumRap: 1, maSuatChieu: 10 + i, loaiPhong: '2D Standard', tenPhong: 'Phòng 01', thoiGianBatDau: `2030-01-0${day}T10:00:00`, soGheTrong: 50 })),
      { ...movie, maCumRap: 1, maSuatChieu: 20, loaiPhong: '3D', tenPhong: 'Phòng 02', thoiGianBatDau: '2030-01-01T12:00:00', soGheTrong: 0 },
      { ...movie, maPhim: 2, maCumRap: 1, maSuatChieu: 21, tenPhim: 'Phim thứ hai', loaiPhong: '3D', tenPhong: 'Phòng 02', thoiGianBatDau: '2030-01-01T14:00:00', soGheTrong: 20 },
      { ...movie, maPhim: 4, maCumRap: 2, maSuatChieu: 22, tenPhim: 'Phim rạp khác', thoiGianBatDau: '2030-01-01T14:00:00' },
    ] });
    return route.fulfill({ json: [] });
  });
  await page.goto('/rap/1');
}

test('trang rạp: banner thông tin, hai phim mỗi hàng, ngày/định dạng, mở thêm và link suất đúng', async ({ page }) => {
  await setup(page);
  await expect(page.getByRole('heading', { name: 'CineMax Hùng Vương', exact: true })).toBeVisible();
  await expect(page.locator('.cinema-film')).toHaveCount(2);
  expect(await page.locator('.cinema-film-list').evaluate(el => globalThis.getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(2);
  await expect(page.getByText('Phim rạp khác', { exact: true })).toHaveCount(0);
  const first = page.locator('.cinema-film').first();
  await expect(first.locator('details')).toHaveCount(2);
  await expect(first.getByRole('link', { name: '10:00 · Phòng 01', exact: true }).first()).toHaveAttribute('href', '/phim/1?suat=10#chon-ve');
  await expect(first.locator('[aria-disabled=true]')).toContainText('12:00');
  await first.getByRole('button', { name: 'Xem thêm lịch chiếu', exact: true }).click();
  await expect(first.locator('details')).toHaveCount(3);
  await page.getByRole('button', { name: 'Bảng giá vé', exact: true }).click();
  await expect(page.getByRole('table')).toContainText('75.000');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Phim đang chiếu', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Phim sắp chiếu', exact: true }).click();
  await expect(page.getByText('Phim sắp chiếu chung từ trang chủ', { exact: true })).toBeVisible();
  await expect(page.locator('.cinema-show-hour')).toHaveCount(0);
  await page.getByRole('button', { name: 'Suất chiếu đặc biệt', exact: true }).click();
  await expect(page.getByText('Hiện chưa có suất chiếu đặc biệt được công bố.', { exact: true })).toBeVisible();
});

test('responsive và thanh tab cố định dưới header không tràn trang', async ({ page }) => {
  await setup(page);
  for (const width of [1440,1280,768,390]) {
    await page.setViewportSize({ width, height: 850 });
    await expect.poll(() => page.evaluate(() => {
      const header = globalThis.document.querySelector('header.masthead');
      const offset = parseFloat(globalThis.getComputedStyle(globalThis.document.documentElement).getPropertyValue('--customer-header-height'));
      return Math.abs(offset - header.getBoundingClientRect().height);
    })).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await page.evaluate(() => globalThis.scrollTo(0, 700));
    await expect.poll(() => page.evaluate(() => {
      const nav = globalThis.document.querySelector('.cinema-page-tabs').getBoundingClientRect();
      const header = globalThis.document.querySelector('header.masthead').getBoundingClientRect();
      return nav.top - header.bottom;
    })).toBeGreaterThanOrEqual(-2);
    await page.evaluate(() => globalThis.scrollTo(0, 0));
  }
});

test('rạp ngừng hoạt động/không tồn tại không hiển thị dữ liệu rạp khác', async ({ page }) => {
  await setup(page, true);
  await expect(page.getByRole('alert')).toContainText('Rạp không tồn tại');
  await expect(page.locator('.cinema-film')).toHaveCount(0);
});

test('phim sắp chiếu dùng API trang chủ, có lỗi/thử lại và trạng thái rỗng', async ({ page }) => {
  let attempts = 0;
  await setup(page, false, route => ++attempts === 1
    ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Phim sắp chiếu', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Không thể tải phim sắp chiếu');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByText('Hiện chưa có phim sắp chiếu được công bố.', { exact: true })).toBeVisible();
  await expect(page.locator('.cinema-film')).toHaveCount(0);
});

test('bảng giá đổi định dạng, khớp ngày/khung giờ và cuộn bên trong trên mobile', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Bảng giá vé', exact: true }).click();
  const formats = page.getByRole('group', { name: 'Định dạng vé' });
  await expect(formats.getByRole('button', { name: '2D', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const table = page.getByRole('table');
  const weekday = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Ngày thường', exact: true }) });
  await expect(weekday).toContainText('75.000');
  await expect(weekday).toContainText('90.000');
  const weekend = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Cuối tuần', exact: true }) });
  await expect(weekend).toContainText('85.000');
  await expect(weekend).toContainText('Chưa có giá');
  await formats.getByRole('button', { name: '3D', exact: true }).click();
  await expect(table).toContainText('100.000');
  await expect(table).not.toContainText('75.000');
  await expect(table.getByRole('rowheader', { name: 'Cuối tuần', exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
  const region = page.getByRole('region', { name: 'Chi tiết giá vé 3D', exact: true });
  await expect(region).toHaveAttribute('tabindex', '0');
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await region.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
});

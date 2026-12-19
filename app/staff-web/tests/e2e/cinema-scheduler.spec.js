import { expect, test } from '@playwright/test';
import { join } from 'node:path';

const ngay = '2031-05-10';
const phim = {
  maPhim: 51, tenPhim: 'Hành trình qua những thành phố không ngủ', thoiLuong: 106,
  gioiHanTuoi: 13, batDau: ngay, ketThuc: '2031-06-10', dangSuDung: true,
  dangKhaiThac: true, trangThaiCongBo: 0, tinhTrang: 'Sắp chiếu', soSuat: 2, phienBan: 'AAAAAAAAAAA=',
};
const phong = [
  { maPhong: 1, tenPhong: 'Phòng 01', loaiPhong: '2D Standard', trangThai: 'Sẵn sàng' },
  { maPhong: 2, tenPhong: 'Phòng 02', loaiPhong: '2D Standard', trangThai: 'Sẵn sàng' },
];
const lich = [
  { maSuatChieu: 19, maPhim: 51, maPhong: 1, tenPhong: 'Phòng 01', tenPhim: phim.tenPhim,
    thoiGianBatDau: ngay + 'T09:00:00', thoiGianKetThuc: ngay + 'T11:01:00', trangThai: 'Mở bán', khungGio: 'Suất sớm' },
  { maSuatChieu: 20, maPhim: 51, maPhong: 2, tenPhong: 'Phòng 02', tenPhim: 'Đêm trên biển',
    thoiGianBatDau: ngay + 'T22:45:00', thoiGianKetThuc: '2031-05-11T00:55:00', trangThai: 'Chưa mở bán', khungGio: 'Suất tối' },
];

async function mockApi(page) {
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanLy', hoTen: 'Quản lý kiểm thử', tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/rap/phim?*', route => route.fulfill({ json: { tong: 1, items: [phim] } }));
  await page.route('**/api/rap/phim/51', route => route.fulfill({ json: { tong: 1, items: [phim], lich } }));
  await page.route('**/api/rap/lich-chieu?*', route => route.fulfill({
    json: new URL(route.request().url()).searchParams.get('ngay') === ngay ? lich : [],
  }));
  await page.route('**/api/rap/lich-chieu/du-lieu?*', route => route.fulfill({ json: {
    phim: [phim], phong, bangGia: [], thamSo: { gioMoCua: 480, gioDongCua: 1440, gioBatDauSuatToi: 1020,
      phutDonDep: 15, phutDongBanTruocGio: 15 },
  } }));
}

const screenshot = (page, ten) => process.env.CINEMAX_PHASE2_SCREENSHOTS
  ? page.screenshot({ path: join(process.env.CINEMAX_PHASE2_SCREENSHOTS, ten + '.png'), animations: 'disabled' }) : undefined;

test('từ phim tại rạp vào form lập lịch, giữ phim đã chọn và lọc theo ngày', async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#quan-ly/phim');
  await expect(page.getByRole('heading', { name: phim.tenPhim })).toBeVisible();
  await screenshot(page, 'phim-tai-rap');
  await page.getByRole('button', { name: 'Xem ' + phim.tenPhim }).click();
  await expect(page.getByText('Thông tin phim do Quản trị hệ thống quản lý.')).toBeVisible();
  await screenshot(page, 'chi-tiet-phim');
  await page.getByRole('link', { name: 'Lập lịch chiếu', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Phim', exact: true })).toHaveValue(new RegExp(phim.tenPhim));
  await expect(page.getByLabel('Ngày chiếu', { exact: true })).toHaveValue(ngay);
  await screenshot(page, 'tao-suat');
  await page.getByLabel('Ngày chiếu', { exact: true }).fill('2031-05-09');
  await expect(page.getByText('Phim chưa đủ điều kiện lập lịch cho ngày này.', { exact: false })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Tạo suất chiếu', exact: true })).toBeDisabled();
});

test('timeline, phòng chiếu, khoảng trống và suất qua nửa đêm trong hai giao diện', async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#quan-ly/lich-chieu?ngay=' + ngay);
  const suat = page.getByRole('button', { name: /Hành trình qua những thành phố/ });
  await expect(suat).toBeVisible();
  await screenshot(page, 'lich-chieu-sau');
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const sizes = await page.locator('html').evaluate(el => [el.scrollWidth, el.clientWidth]);
    expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Chọn giao diện', exact: false }).click();
  await page.getByRole('button', { name: 'Tối', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await screenshot(page, 'lich-chieu-dark');
  await page.getByRole('button', { name: 'Thu gọn sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Mở rộng sidebar' })).toBeVisible();
  await page.getByRole('button', { name: 'Mở rộng sidebar' }).click();
  await page.getByRole('button', { name: 'Phòng 01 lúc 08:00', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Phòng chiếu', { exact: true })).toHaveValue('1');
  await expect(page.getByLabel('Giờ bắt đầu', { exact: true })).toHaveValue(/^08:/);
  await page.getByRole('button', { name: 'Đóng form', exact: true }).click();
  await page.getByRole('button', { name: /Đêm trên biển/ }).click();
  await expect(page.getByRole('dialog').getByText('11/05/2031 · 00:55')).toBeVisible();
  await page.getByRole('button', { name: 'Đóng form', exact: true }).click();
  await page.getByRole('button', { name: 'Bảng', exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'Ngày tiếp theo' }).click();
  await expect(page.getByText('Ngày này chưa có suất chiếu.')).toBeVisible();
});

test('phòng mới lấy động theo mã phòng, nêu lý do bảo trì và cho xếp lịch sau khi sẵn sàng', async ({ page }) => {
  await mockApi(page);
  let ready = false;
  const rooms = Array.from({ length: 12 }, (_, index) => ({ maPhong: 100 + index, tenPhong: 'Phòng mới ' + (index + 1), loaiPhong: '3D', trangThai: 'Sẵn sàng' }));
  await page.route('**/api/rap/lich-chieu/du-lieu?*', route => route.fulfill({ json: {
    phim: [phim], phong: [...phong, ...rooms, { maPhong: 999, tenPhong: 'Phòng đang kiểm tra', loaiPhong: '3D', trangThai: ready ? 'Sẵn sàng' : 'Bảo trì' }],
    bangGia: [], thamSo: { gioMoCua: 480, gioDongCua: 1440, gioBatDauSuatToi: 1020, phutDonDep: 15, phutDongBanTruocGio: 15 },
  } }));
  await page.goto('/#quan-ly/lich-chieu?ngay=' + ngay);
  await expect(page.getByRole('button', { name: 'Tạo suất tại Phòng mới 12', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Tạo suất tại Phòng mới 12', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Phòng chiếu', { exact: true })).toHaveValue('111');
  await page.getByRole('button', { name: 'Đóng form', exact: true }).click();
  const pending = page.getByRole('button', { name: 'Tạo suất tại Phòng đang kiểm tra', exact: true });
  await expect(pending).toBeDisabled();
  await expect(pending).toHaveAttribute('title', /Kỹ thuật cần kiểm tra/);
  await expect(page.getByRole('note')).toContainText('chuyển sang Sẵn sàng');
  ready = true;
  await page.getByRole('button', { name: 'Làm mới lịch', exact: true }).click();
  await expect(pending).toBeEnabled();
  await pending.click();
  await expect(page.getByRole('dialog').getByLabel('Phòng chiếu', { exact: true })).toHaveValue('999');
});

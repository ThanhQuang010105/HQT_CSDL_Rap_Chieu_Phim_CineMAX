import { expect, test } from '@playwright/test';

const storageKey = 'cinemax.staff.theme';

async function openStaff(page, mode, items = []) {
  await page.addInitScript(([key, value]) => {
    if (value && localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, [storageKey, mode]);
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanTri', tenVaiTro: 'Quản trị', maNhanVien: 900, hoTen: 'Quản trị kiểm thử',
  } }));
  await page.route('**/api/quan-tri/phim?*', route => route.fulfill({ json: { tong: items.length, items } }));
  await page.route('**/api/quan-tri/phim/de-xuat-luu-tru?*', route => route.fulfill({ json: { tong: 0, items: [] } }));
  await page.goto('/#quan-tri/phim');
  await expect(page.getByRole('button', { name: /Chọn giao diện/ })).toBeVisible();
}

test('đổi qua lại Light và Dark giữ đồng bộ nền, chữ và thẻ phim', async ({ page }) => {
  await openStaff(page, 'light', [{
    maPhim: 501, tenPhim: 'Phim kiểm tra giao diện', tenGoc: 'Theme Movie',
    thoiLuong: 108, gioiHanTuoi: 13, dangSuDung: true, trangThaiCongBo: 0,
    phienBan: 'AAAAAAAAAAA=',
  }]);
  const switcher = page.getByRole('button', { name: /Chọn giao diện/ });
  const checkColors = async (mode, canvas, surface, ink) => {
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
    await expect(page.locator('body')).toHaveCSS('background-color', canvas);
    await expect(page.locator('.staff-topbar')).toHaveCSS('background-color', surface);
    await expect(page.locator('.movie-card').first()).toHaveCSS('background-color', surface);
    await expect(page.locator('.movie-workspace')).toHaveCSS('color', ink);
  };
  await checkColors('light', 'rgb(245, 246, 248)', 'rgb(255, 255, 255)', 'rgb(24, 24, 27)');
  await switcher.click();
  await page.getByRole('button', { name: 'Tối' }).click();
  await checkColors('dark', 'rgb(16, 18, 25)', 'rgb(29, 32, 41)', 'rgb(243, 244, 246)');
  await switcher.click();
  await page.getByRole('button', { name: 'Sáng' }).click();
  await checkColors('light', 'rgb(245, 246, 248)', 'rgb(255, 255, 255)', 'rgb(24, 24, 27)');
});

test('lọc nhanh đang chọn có chữ sáng trên nền gold nhạt ở Dark Mode', async ({ page }) => {
  await openStaff(page, 'dark');
  for (const name of ['Tất cả', 'Đã công bố', 'Chưa công bố', 'Lên lịch công bố', 'Ngừng sử dụng']) {
    const button = page.getByRole('group', { name: 'Lọc nhanh phim' }).getByRole('button', { name });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveCSS('background-color', 'rgba(245, 188, 66, 0.18)');
    await expect(button).toHaveCSS('color', 'rgb(243, 244, 246)');
  }
});

test('theme đã có nền tối kể cả trước khi React được tải', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, 'dark'), storageKey);
  await page.route(url => url.pathname === '/src/main.jsx', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#root')).toBeEmpty();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(16, 18, 25)');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 18, 25)');
});

test('theme lưu lựa chọn và mở menu bằng bàn phím', async ({ page }) => {
  await openStaff(page, 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
  const switcher = page.getByRole('button', { name: /Chọn giao diện/ });
  await switcher.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: 'Chế độ giao diện' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Chế độ giao diện' })).toHaveCount(0);

  await switcher.click();
  await page.getByRole('button', { name: 'Sáng' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('chế độ hệ thống cập nhật khi thay đổi màu hệ điều hành', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openStaff(page, 'system');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /Chọn giao diện/ }).click();
  await page.getByRole('button', { name: 'Tối' }).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('màu tối áp dụng cho biểu mẫu đăng nhập và danh mục phim', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, 'dark'), storageKey);
  await page.route('**/api/auth/me', route => route.fulfill({ json: null }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
  await expect(page.locator('.staff-login-panel')).toHaveCSS('background-color', 'rgb(29, 32, 41)');
  await expect(page.getByRole('button', { name: 'Đăng nhập' })).toHaveCSS('color', 'rgb(24, 27, 37)');
});

test('nút thêm phim và form nhập vẫn dễ đọc trong Dark Mode', async ({ page }) => {
  await openStaff(page, 'dark');
  await page.getByRole('button', { name: 'Thêm phim' }).click();
  await expect(page.getByRole('heading', { name: 'Thêm phim' })).toBeVisible();
  await expect(page.locator('.movie-panel').first()).toHaveCSS('background-color', 'rgb(29, 32, 41)');
});

test('quầy dịch vụ dùng surface tối và nút thêm món tương phản', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, 'dark'), storageKey);
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'DichVu', tenVaiTro: 'Dịch vụ', maNhanVien: 901, hoTen: 'Nhân viên kiểm thử', tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/dichvu/danh-muc', route => route.fulfill({ json: [{
    maSanPham: 1, ten: 'Bắp caramel', loaiSanPham: 'Bắp', donGia: 55000,
    donViTinh: 'Phần', soLuongCoTheBan: 20, mucTonToiThieu: 5,
  }] }));
  await page.goto('/#dich-vu/ban-dich-vu');
  await expect(page.getByText('Bắp caramel')).toBeVisible();
  await expect(page.locator('.pos-product').first()).toHaveCSS('background-color', 'rgb(29, 32, 41)');
  await expect(page.getByRole('button', { name: 'Thêm Bắp caramel' })).toHaveCSS('color', 'rgb(24, 27, 37)');
});

test('quầy bán vé giữ nền than và tổng tiền vàng trong Dark Mode', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, 'dark'), storageKey);
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'BanVe', hoTen: 'Nhân viên bán vé kiểm thử', maNhanVien: 903, tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/quay/suat-chieu?*', route => route.fulfill({ json: [] }));
  await page.goto('/#quay/ban-ve-quay');
  const quote = page.locator('.quay-bao-gia-chan');
  await expect(quote).toHaveCSS('background-color', 'rgb(24, 27, 37)');
  await expect(quote.getByLabel('Tổng tiền')).toHaveCSS('color', 'rgb(245, 188, 66)');
});

test('báo cáo doanh thu giữ các lớp surface tối trong bảng và biểu đồ', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, 'dark'), storageKey);
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanLy', tenVaiTro: 'Quản lý', maNhanVien: 902, hoTen: 'Quản lý kiểm thử', tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/bao-cao/doanh-thu?*', route => route.fulfill({ json: {
    maCumRap: 1, tenCumRap: 'CineMax TP.HCM', tuNgay: '2026-12-01', denNgay: '2026-12-03', daTruHoanTien: false,
    tongQuan: { doanhThuVe: 1000000, doanhThuDichVu: 500000, tongDoanhThu: 1500000 },
    chiTietTheoNgay: [
      { ngay: '2026-12-01', doanhThuVe: 300000, doanhThuDichVu: 100000, tongDoanhThu: 400000 },
      { ngay: '2026-12-02', doanhThuVe: 300000, doanhThuDichVu: 200000, tongDoanhThu: 500000 },
      { ngay: '2026-12-03', doanhThuVe: 400000, doanhThuDichVu: 200000, tongDoanhThu: 600000 },
    ],
    xepHang: null,
  } }));
  await page.goto('/#quan-ly/doanh-thu');
  await expect(page.locator('.ql9-gia-tri[data-chiso="tongDoanhThu"]')).toContainText('1.500.000');
  await expect(page.locator('.ql9-card').first()).toHaveCSS('background-color', 'rgb(24, 27, 37)');
  await expect(page.locator('.ql9-card').nth(1)).toHaveCSS('background-color', 'rgb(29, 32, 41)');
});

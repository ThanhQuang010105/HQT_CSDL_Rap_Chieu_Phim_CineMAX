import { test, expect } from '@playwright/test';

for (const role of ['self', 'peer', 'staff']) {
  const self = role === 'self';
  const locked = role !== 'staff';
  test(locked ? 'hồ sơ quản lý khóa lương: ' + role : 'hồ sơ nhân viên khác vẫn sửa được lương', async ({ page }) => {
    const profile = { maNhanVien: self ? 1 : 2, maCumRapQuanLy: 1, hoTen: 'Nhân viên kiểm thử', ngaySinh: '1990-01-01',
      gioiTinh: 'Nam', cmndCccd: '099800001234', dienThoai: '0900000001', loaiNV: locked ? 'Quản lý' : 'Dịch vụ',
      luongCoBan: 10000000, hinhThucLuong: 'Theo tháng', loaiHinhLamViec: 'Full-time', trangThai: 'Đang làm', coTheSuaLuong: !locked };
    let saved;
    await page.route(url => url.pathname.startsWith('/api/'), route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/auth/me')) return route.fulfill({ json: { maNhanVien: 1, hoTen: 'Quản lý kiểm thử', vaiTro: 'QuanLy', tenCumRap: 'CineMax' } });
      if (path === '/api/nhan-su/nhan-vien') return route.fulfill({ json: [profile] });
      if (path === '/api/nhan-su/nhan-vien/' + profile.maNhanVien) {
        if (route.request().method() === 'PUT') {
          saved = route.request().postDataJSON();
          return route.fulfill({ json: { maNhanVien: profile.maNhanVien } });
        }
        return route.fulfill({ json: profile });
      }
      return route.fulfill({ json: [] });
    });
    await page.goto('/#quan-ly/nhan-vien');
    await page.getByRole('button', { name: 'Sửa hồ sơ Nhân viên kiểm thử' }).click();
    const salary = page.locator('#ho-so-luongCoBan');
    const basis = page.locator('#ho-so-hinhThucLuong');
    const employment = page.locator('#ho-so-loaiHinhLamViec');
    if (locked) {
      await expect(salary).toBeDisabled();
      await expect(basis).toBeDisabled();
      await expect(employment).toBeDisabled();
      await expect(page.getByText(/Chỉ quản trị viên được sửa mức lương/)).toBeVisible();
    } else {
      await expect(salary).toBeEnabled();
      await expect(basis).toBeEnabled();
      await expect(employment).toBeEnabled();
      await salary.fill('12000000');
    }
    await page.locator('#ho-so-dienThoai').fill('0900000003');
    await page.getByRole('button', { name: 'Lưu hồ sơ', exact: true }).click();
    await expect.poll(() => saved?.dienThoai).toBe('0900000003');
    expect(saved.luongCoBan).toBe(locked ? 10000000 : 12000000);
    expect(saved.hinhThucLuong).toBe('Theo tháng');
    expect(saved.loaiHinhLamViec).toBe('Full-time');
  });
}

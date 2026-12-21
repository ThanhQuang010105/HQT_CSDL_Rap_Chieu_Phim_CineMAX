import { test, expect } from '@playwright/test';

for (const conflict of [false, true]) {
  test(conflict ? 'lương thay đổi ở phiên khác yêu cầu tải lại' : 'quản trị cập nhật lương quản lý từ màn tài khoản', async ({ page }) => {
    const profile = { maNhanVien: 501, hoTen: 'Quản lý kiểm thử', loaiNV: 'Quản lý', trangThai: 'Đang làm',
      tenDangNhap: 'manager', trangThaiTaiKhoan: 'Hoạt động' };
    let salary = { luongCoBan: 12000000, hinhThucLuong: 'Theo tháng', loaiHinhLamViec: 'Full-time' };
    let saved;
    await page.route(url => url.pathname.startsWith('/api/'), route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/auth/me')) return route.fulfill({ json: { vaiTro: 'QuanTri', maNhanVien: 900, hoTen: 'Quản trị' } });
      if (path.endsWith('/501/luong')) {
        if (route.request().method() === 'PUT') {
          saved = route.request().postDataJSON();
          if (conflict) {
            salary = { ...salary, luongCoBan: 14000000 };
            return route.fulfill({ status: 409, json: { maKetQua: 'LUONG_DA_THAY_DOI', message: 'Lương đã thay đổi ở phiên khác. Hãy tải lại trước khi sửa.' } });
          }
          salary = saved.moi;
        }
        return route.fulfill({ json: salary });
      }
      return route.fulfill({ json: path.endsWith('/tai-khoan-nhan-vien') ? [profile] : [] });
    });
    await page.goto('/#quan-tri/tai-khoan');
    await page.getByRole('button', { name: 'Quản lý tài khoản của Quản lý kiểm thử' }).click();
    await page.getByRole('button', { name: 'Cập nhật lương quản lý', exact: true }).click();
    await page.getByLabel('Lương cơ bản (đ/tháng)').fill('13000000');
    await page.getByRole('button', { name: 'Lưu lương', exact: true }).click();
    await expect.poll(() => saved?.moi.luongCoBan).toBe(13000000);
    expect(saved.daXem.luongCoBan).toBe(12000000);
    if (conflict) {
      await expect(page.getByRole('button', { name: 'Lưu lương', exact: true })).toBeDisabled();
      await page.getByRole('button', { name: 'Tải lại thông tin lương' }).click();
      await expect(page.getByLabel('Lương cơ bản (đ/tháng)')).toHaveValue('14000000');
    } else {
      await expect(page.getByRole('dialog', { name: 'Cập nhật lương quản lý', exact: true })).not.toBeVisible();
      await expect(page.getByText('Đã cập nhật lương quản lý.')).toBeVisible();
    }
  });
}

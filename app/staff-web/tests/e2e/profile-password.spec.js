import { expect, test } from '@playwright/test';

async function setup(page, vaiTro = 'QuanTri') {
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    maNhanVien: 900, hoTen: 'Nguyễn Minh Anh', tenVaiTro: vaiTro, vaiTro, tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/auth/nhan-vien/mat-khau/chinh-sach',
    route => route.fulfill({ json: { doDaiToiThieu: 8, doDaiToiDa: 100 } }));
  await page.goto('/#kiem-tra-profile');
}

async function openDialog(page) {
  await page.getByRole('button', { name: 'Tài khoản Nguyễn Minh Anh' }).click();
  await page.getByRole('menuitem', { name: 'Đổi mật khẩu' }).click();
  return page.getByRole('dialog', { name: 'Đổi mật khẩu' });
}

async function fill(dialog) {
  await dialog.getByLabel('Mật khẩu hiện tại', { exact: true }).fill('CineMax@123');
  await dialog.getByLabel('Mật khẩu mới', { exact: true }).fill('MatKhauMoi@456');
  await dialog.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill('MatKhauMoi@456');
}

for (const vaiTro of ['QuanTri', 'QuanLy', 'BanVe', 'DichVu', 'KyThuat', 'SoatVe']) {
  test('profile menu dùng chung cho ' + vaiTro + ', mở rộng và thu gọn', async ({ page }) => {
    await setup(page, vaiTro);
    const trigger = page.getByRole('button', { name: 'Tài khoản Nguyễn Minh Anh' });
    for (const collapsed of [false, true]) {
      if (collapsed) await page.getByRole('button', { name: 'Thu gọn sidebar' }).click();
      await trigger.click();
      const menu = page.getByRole('menu', { name: 'Tài khoản cá nhân' });
      await expect(menu).toBeVisible();
      const box = await menu.boundingBox();
      const button = await trigger.boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(button.y);
      await expect(page.getByRole('menuitem', { name: 'Đăng xuất' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await trigger.click();
      await page.locator('main').click();
      await expect(menu).toHaveCount(0);
      const dialog = await openDialog(page);
      await expect(dialog).toBeVisible();
      await expect(dialog.getByLabel('Mật khẩu hiện tại', { exact: true })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }
  });
}

test('validation, hiện mật khẩu độc lập, focus trap và xóa dữ liệu khi đóng', async ({ page }) => {
  await setup(page);
  const dialog = await openDialog(page);
  const save = dialog.getByRole('button', { name: 'Đổi mật khẩu', exact: true });
  await expect(save).toBeDisabled();
  await fill(dialog);
  await dialog.getByLabel('Xác nhận mật khẩu mới', { exact: true }).fill('khong-trung');
  await dialog.getByLabel('Mật khẩu mới', { exact: true }).click();
  await expect(dialog.getByText('Mật khẩu xác nhận chưa trùng khớp.')).toBeVisible();
  await expect(save).toBeDisabled();
  await fill(dialog);
  await dialog.getByRole('button', { name: 'Hiện mật khẩu mới', exact: true }).click();
  await expect(dialog.getByLabel('Mật khẩu mới', { exact: true })).toHaveAttribute('type', 'text');
  await expect(dialog.getByLabel('Mật khẩu hiện tại', { exact: true })).toHaveAttribute('type', 'password');
  await dialog.getByLabel('Mật khẩu mới', { exact: true }).fill('CineMax@123');
  await dialog.getByLabel('Xác nhận mật khẩu mới', { exact: true }).click();
  await expect(dialog.getByText('Mật khẩu mới phải khác mật khẩu hiện tại.')).toBeVisible();
  await expect(save).toBeDisabled();
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate(el => el.contains(el.ownerDocument.activeElement))).toBe(true);
  }
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  const reopened = await openDialog(page);
  await expect(reopened.getByLabel('Mật khẩu hiện tại', { exact: true })).toHaveValue('');
  await expect(reopened.getByLabel('Mật khẩu mới', { exact: true })).toHaveValue('');
  await expect(reopened.getByLabel('Xác nhận mật khẩu mới', { exact: true })).toHaveValue('');
});

test('lỗi tại trường hiện tại, lỗi máy chủ và gửi thành công một lần rồi đăng nhập lại', async ({ page }) => {
  await setup(page);
  let mode = 'wrong';
  let submitted = 0;
  let release;
  await page.route('**/api/auth/nhan-vien/mat-khau', async route => {
    submitted++;
    if (mode === 'wrong') return route.fulfill({ status: 400, json: {
      field: 'matKhauHienTai', message: 'Mật khẩu hiện tại không đúng.',
    } });
    if (mode === 'failed') return route.fulfill({ status: 503, json: { message: 'Máy chủ đang bận.' } });
    await new Promise(resolve => { release = resolve; });
    await route.fulfill({ json: { yeuCauDangNhapLai: true } });
  });
  const dialog = await openDialog(page);
  await fill(dialog);
  await dialog.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Mật khẩu hiện tại không đúng.');
  mode = 'failed';
  await dialog.getByLabel('Mật khẩu hiện tại', { exact: true }).fill('CineMax@124');
  await dialog.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Máy chủ đang bận.');
  mode = 'success';
  await dialog.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Đang đổi mật khẩu…' })).toBeDisabled();
  await page.keyboard.press('Enter');
  expect(submitted).toBe(3);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  release();
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Đã đổi mật khẩu');
  expect(await page.evaluate(() => Object.values(localStorage).concat(Object.values(sessionStorage)).some(
    value => value.includes('CineMax@') || value.includes('MatKhauMoi@')))).toBe(false);
});

test('menu và modal dùng được trên màn hình hẹp', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.getByRole('button', { name: 'Mở menu', exact: true }).click();
  const dialog = await openDialog(page);
  await expect(dialog).toBeVisible();
  await fill(dialog);
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tài khoản Nguyễn Minh Anh' })).toBeFocused();
});

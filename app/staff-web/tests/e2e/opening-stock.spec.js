import { expect, test } from '@playwright/test';

test('quản lý lưu bản nháp bị ẩn bởi bộ lọc và thấy số tồn mới', async ({ page }) => {
  const tenSanPham = 'CI Bắp rang bơ E2E';

  await page.goto('/');
  await page.getByLabel('Tên đăng nhập').fill('ci.ql.a1');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('CineMax@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('link', { name: 'Kho', exact: true }).click();
  await page.getByRole('button', { name: /^Nhập đầu kỳ/ }).click();

  const input = page.getByRole('textbox', { name: 'Số lượng đầu kỳ ' + tenSanPham });
  await input.fill('12');
  await page.getByRole('searchbox', { name: 'Tìm sản phẩm' }).fill('CI Kiểm tra giao tác');
  await expect(input).toHaveCount(0);
  const tomTat = page.getByRole('list', { name: 'Sản phẩm đã nhập số lượng' });
  await expect(tomTat.getByText(tenSanPham)).toBeVisible();

  await page.getByRole('button', { name: 'Lưu tồn đầu kỳ (1)' }).click();
  const xacNhan = page.getByRole('dialog', { name: 'Xác nhận nhập tồn đầu kỳ' });
  await xacNhan.getByRole('button', { name: 'Xác nhận lưu' }).click();
  await expect(page.getByText('Đã lưu tồn đầu kỳ cho 1 sản phẩm.')).toBeVisible();

  await page.getByRole('button', { name: 'Tồn hiện tại' }).click();
  const row = page.getByRole('row', { name: /CI Bắp rang bơ E2E/ });
  await expect(row.getByRole('cell', { name: '12', exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: 'Còn hàng', exact: true })).toBeVisible();
});

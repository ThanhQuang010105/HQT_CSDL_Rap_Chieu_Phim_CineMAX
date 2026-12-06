import { expect, test } from '@playwright/test';

test('QL4 · quản lý thấy combo liên quan và không mất bản nháp khi bấm ra ngoài', async ({ page }) => {
  const mon = 'CI Danh mục Nước ngọt';
  await page.goto('/');
  await page.getByLabel('Tên đăng nhập').fill('ci.ql.catalog');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('CineMax@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/#quan-ly\/lich-chieu$/);
  await page.getByRole('link', { name: 'Danh mục', exact: true }).click();
  await page.getByRole('searchbox').fill(mon);
  await expect(page.getByRole('status').filter({ hasText: /^1 sản phẩm$/ })).toBeVisible();

  const edit = page.getByRole('button', { name: 'Sửa ' + mon, exact: true });
  await edit.click();
  const drawer = page.getByRole('dialog', { name: 'Chỉnh sửa sản phẩm', exact: true });
  const save = drawer.getByRole('button', { name: 'Lưu thay đổi', exact: true });
  const status = drawer.getByRole('switch', { name: 'Trạng thái bán' });
  await expect(save).toBeDisabled();
  await expect(status).toBeChecked();
  await status.click();
  const stop = page.getByRole('dialog', { name: 'Ngừng bán sản phẩm?' });
  await expect(stop.getByText(/vẫn là thành phần của 1 combo đang bán/)).toBeVisible();
  await stop.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(status).toBeChecked();

  const name = drawer.getByLabel('Tên sản phẩm', { exact: true });
  const draft = mon + ' (bản nháp)';
  await name.fill(draft);
  await expect(save).toBeEnabled();
  const bounds = await drawer.boundingBox();
  await page.mouse.click(bounds.x / 2, bounds.y + 100);
  const discard = page.getByRole('dialog', { name: 'Bỏ thay đổi chưa lưu?' });
  await discard.getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true }).click();
  await expect(name).toHaveValue(draft);

  await page.mouse.click(bounds.x / 2, bounds.y + 100);
  await discard.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
  await expect(drawer).toBeHidden();
  await expect(edit).toBeFocused();
  await edit.click();
  await expect(name).toHaveValue(mon);
  await expect(save).toBeDisabled();
});

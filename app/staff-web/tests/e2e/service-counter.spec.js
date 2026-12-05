
import { expect, test } from '@playwright/test';

test('DV2 · khách đổi ý trước khi trả tiền, nhân viên hủy phiếu và tồn được trả lại', async ({ page }) => {
  const tenMon = 'CI DV E2E Bắp caramel';

  await page.goto('/');
  await page.getByLabel('Tên đăng nhập').fill('ci.dv.a1');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('CineMax@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('link', { name: 'Bán tại quầy', exact: true }).click();

  const theMon = page.getByRole('article').filter({ hasText: tenMon });
  await expect(theMon).toContainText(/(?:Có thể thêm|Còn) 4 phần/i);
  await theMon.getByRole('button', { name: 'Thêm ' + tenMon }).click();
  await page.getByRole('button', { name: 'Lập phiếu', exact: true }).click();

  const huyPhieu = page.getByRole('button', { name: 'Hủy phiếu', exact: true });
  await expect(huyPhieu).toBeVisible();
  await expect(theMon).toContainText(/(?:Có thể thêm|Còn) 3 phần/i);
  await huyPhieu.click();
  const dialog = page.getByRole('dialog', { name: /^Hủy phiếu #/ });
  await dialog.getByRole('button', { name: 'Xác nhận hủy' }).click();

  await expect(page.getByText(/Đã hủy phiếu #\d+ và hoàn kho/)).toBeVisible();
  await expect(theMon).toContainText(/(?:Có thể thêm|Còn) 4 phần/i);
});

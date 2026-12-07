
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

test('DV2 · thu đủ tiền mặt thì xuất hóa đơn, ghi đã giao và mở được phiếu mới', async ({ page }) => {
  const tenMon = 'CI DV E2E Bắp caramel';
  await page.goto('/');
  await page.getByLabel('Tên đăng nhập').fill('ci.dv.a1');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('CineMax@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('link', { name: 'Bán tại quầy', exact: true }).click();
  await page.getByRole('article').filter({ hasText: tenMon })
    .getByRole('button', { name: 'Thêm ' + tenMon }).click();

  await expect(page.getByRole('heading', { name: 'Danh mục sản phẩm' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Món trong phiếu' })).toContainText(tenMon);

  // Đơn chưa lập phải được giữ khi nhân viên chọn tiếp tục nhập.
  await page.getByRole('link', { name: 'Giao hàng', exact: true }).click();
  const canhBao = page.getByRole('dialog', { name: 'Bạn có thay đổi chưa lưu' });
  await canhBao.getByRole('button', { name: 'Tiếp tục chọn món' }).click();
  await expect(page.getByRole('list', { name: 'Món trong phiếu' })).toContainText(tenMon);

  await page.getByRole('button', { name: 'Lập phiếu', exact: true }).click();
  await page.getByRole('button', { name: 'Tiếp tục thanh toán', exact: true }).click();
  const thanhToan = page.getByRole('dialog', { name: /^Thanh toán phiếu #/ });
  const xacNhan = thanhToan.getByRole('button', { name: 'Xác nhận thu tiền và giao món', exact: true });
  await thanhToan.getByLabel('Tiền khách đưa (VND)').fill('50000');
  await expect(xacNhan).toBeDisabled();
  await thanhToan.getByLabel('Tiền khách đưa (VND)').fill('100000');
  await expect(thanhToan.getByText(/Tiền thừa/)).toContainText(/49.000/);
  await xacNhan.click();

  await expect(page.getByRole('heading', { name: /^Hóa đơn HD-/ })).toBeVisible();
  await expect(page.getByRole('status', { name: '', exact: true }).filter({ hasText: 'Đã giao' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hủy phiếu', exact: true })).toHaveCount(0);
  await expect(page.getByRole('img', { name: /Mã QR/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Phiếu mới', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lập phiếu', exact: true })).toBeDisabled();
  await expect(page.getByRole('article').filter({ hasText: tenMon })).toContainText('Còn 3 phần');
});

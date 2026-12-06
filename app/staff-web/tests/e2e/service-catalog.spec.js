import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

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

test('QL5 · tạo combo, gộp món trùng, đổi thông tin và trạng thái từ danh mục', async ({ page }) => {
  const token = randomUUID();
  const mon = 'CI Nước ngọt cho combo ' + token;
  const ten = 'CI Combo qua giao diện ' + token;
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByLabel('Tên đăng nhập').fill('ci.ql.catalog');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('CineMax@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('link', { name: 'Danh mục', exact: true }).click();
  const seeded = await page.request.post('/api/dichvu/quan-ly/danh-muc/san-pham', {
    data: { tenSanPham: mon, loaiSanPham: 'Nước', donViTinh: 'Ly', donGia: 39000 },
  });
  expect(seeded.status()).toBe(201);
  const tabs = page.getByRole('group', { name: 'Danh mục dịch vụ' });
  await tabs.getByRole('button', { name: 'Combo', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Tìm tên combo' });
  await search.fill(ten);
  await page.getByRole('button', { name: 'Thêm combo', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Thêm combo', exact: true });
  await create.getByLabel('Tên combo').fill(ten);
  await create.getByLabel('Giá bán').fill('79.000');
  await create.getByRole('button', { name: 'Lưu combo' }).click();
  await expect(create.getByText('Combo cần ít nhất một món.')).toBeVisible();
  await create.getByRole('button', { name: 'Thêm món' }).click();
  await create.getByRole('searchbox', { name: 'Tìm theo tên hoặc mã sản phẩm' }).fill(mon);
  const chon = create.getByRole('button', { name: `Thêm ${mon}`, exact: true });
  await chon.click();
  await chon.click();
  const soLuong = create.getByLabel(`Số lượng ${mon}`);
  await expect(soLuong).toHaveCount(1);
  await expect(soLuong).toHaveValue('2');
  await soLuong.fill('0');
  await expect(soLuong).toHaveAttribute('aria-invalid', 'true');
  await soLuong.fill('2');
  await create.getByRole('button', { name: 'Đóng chọn món' }).click();
  await create.getByRole('button', { name: 'Lưu combo' }).click();

  const edit = page.getByRole('dialog', { name: 'Chỉnh sửa combo', exact: true });
  await expect(edit.getByText('Đã thêm combo.')).toBeVisible();
  await edit.locator('input[type="file"]').setInputFiles({ name: 'loi.txt', mimeType: 'text/plain', buffer: Buffer.from('Không phải ảnh') });
  await expect(edit.getByRole('alert')).toHaveText(/Chỉ hỗ trợ ảnh JPG/);
  await edit.getByRole('button', { name: 'Đóng form' }).click();

  await page.setViewportSize({ width: 1440, height: 900 });
  const row = page.getByRole('row', { name: new RegExp(ten) });
  await expect(row).toContainText('79.000 đ');
  const gia = page.getByRole('columnheader', { name: 'Giá bán' });
  await gia.getByRole('button').click();
  await expect(gia).toHaveAttribute('aria-sort', 'ascending');
  await gia.getByRole('button').click();
  await expect(gia).toHaveAttribute('aria-sort', 'descending');
  await row.getByRole('rowheader').click();
  await expect(edit.getByLabel(`Số lượng ${mon}`)).toHaveValue('2');
  await edit.getByRole('button', { name: `Tăng ${mon}`, exact: true }).click();
  await edit.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(edit.getByText('Đã lưu thay đổi combo.')).toBeVisible();
  const trangThai = edit.getByRole('switch', { name: 'Trạng thái bán' });
  await trangThai.click();
  await page.getByRole('dialog', { name: 'Ngừng bán combo?' }).getByRole('button', { name: 'Ngừng bán', exact: true }).click();
  await expect(trangThai).not.toBeChecked();
  await edit.getByRole('button', { name: 'Đóng form' }).click();

  const filter = page.getByRole('group', { name: 'Lọc nhanh theo trạng thái bán' });
  await filter.getByRole('button', { name: 'Đang bán (0)', exact: true }).click();
  await expect(row).toHaveCount(0);
  await filter.getByRole('button', { name: 'Ngừng bán (1)', exact: true }).click();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: `Sửa ${ten}` }).click();
  await expect(edit.getByLabel(`Số lượng ${mon}`)).toHaveValue('3');
  await trangThai.click();
  await page.getByRole('dialog', { name: 'Bán lại combo?' }).getByRole('button', { name: 'Bán lại', exact: true }).click();
  await expect(trangThai).toBeChecked();
});

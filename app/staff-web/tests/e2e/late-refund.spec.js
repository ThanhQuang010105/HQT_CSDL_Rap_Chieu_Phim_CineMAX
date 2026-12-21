import { expect, test } from '@playwright/test';

test('quản trị duyệt khoản thu trễ và thấy kết quả cổng xác nhận', async ({ page }) => {
  let row = { maGiaoDich: 'GD-LATE-1', maHoaDon: 42, phuongThuc: 'QR', soTienDaThu: 180000,
    trangThai: 'Chờ duyệt', thoiGianTiepNhan: '2026-12-21T10:00:00' };
  let approved;
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/auth/me')) return route.fulfill({ json: { vaiTro: 'QuanTri', maNhanVien: 1, hoTen: 'Quản trị' } });
    if (path.endsWith('/hoan-thu-tre/duyet')) {
      approved = route.request().postDataJSON();
      row = { ...row, trangThai: 'Chờ cổng xác nhận', nguoiDuyet: 'Quản trị', thoiGianDuyet: '2026-12-21T10:05:00' };
    }
    return route.fulfill({ json: [row] });
  });
  await page.goto('/#quan-tri/hoan-thu-tre');
  await expect(page.getByRole('cell', { name: '180.000 ₫' })).toBeVisible();
  await page.getByRole('button', { name: 'Duyệt hoàn', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Duyệt hoàn khoản thu trễ?' });
  await expect(dialog).toContainText('GD-LATE-1');
  await dialog.getByRole('button', { name: 'Duyệt hoàn', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Chờ cổng xác nhận', exact: true })).toBeVisible();
  expect(approved).toEqual({ maGiaoDich: 'GD-LATE-1' });
  row = { ...row, trangThai: 'Đã hoàn', thoiGianHoan: '2026-12-21T10:05:10' };
  await page.getByRole('button', { name: 'Tải lại', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Đã hoàn', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Duyệt hoàn', exact: true })).toHaveCount(0);
});

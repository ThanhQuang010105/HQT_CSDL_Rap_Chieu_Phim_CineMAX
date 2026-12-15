import { expect, test } from '@playwright/test';

// Đồng hồ demo bắt đầu lúc 17:30. Suất QR bắt đầu lúc 20:30.
const start = Date.parse('2026-11-21T17:30:00+07:00');
const hour = 3_600_000;

async function lookup(page, sample, elapsed = 0) {
  await page.clock.setFixedTime(new Date(start));
  await page.goto('/?demo=1');
  await page.clock.setFixedTime(new Date(start + elapsed));
  await page.locator('#account-trigger').click();
  await page.locator('#nav-guest-lookup').click();
  await page.getByText('Đơn mẫu để thử', { exact: true }).click();
  await page.getByRole('button', { name: sample }).click();
  return page.locator('#lookup-issued-order').getByRole('button', { name: 'Hủy vé', exact: true });
}

async function preview(page, cancel) {
  await cancel.click();
  const view = page.locator('#cancel-view-content');
  await view.getByRole('checkbox').first().check();
  await view.getByRole('button', { name: 'Hủy vé đã chọn' }).click();
  return page.locator('#modal-body');
}

test('vãng lai hủy sớm 1 giây trước mốc, hoàn 80% về giao dịch QR gốc', async ({ page }) => {
  const modal = await preview(page, await lookup(page, /Online QR/, hour - 1000));
  await expect(modal).toContainText('Phí 20%');
  await expect(modal).toContainText('76.000');
  await expect(modal).toContainText('nguồn thanh toán ban đầu (QR)');
  await page.locator('#modal-btn-confirm').click();
  const history = page.locator('.lookup-refund');
  await expect(history).toContainText('Chờ hoàn tiền');
  await expect(history.getByRole('button')).toHaveCount(0);
});

for (const elapsed of [hour, hour + 1000]) {
  test('vãng lai xác nhận phí 100% khi còn ' + (3 * hour - elapsed) / 1000 + ' giây', async ({ page }) => {
    const modal = await preview(page, await lookup(page, /Online QR/, elapsed));
    await expect(modal).toContainText('Phí 100%');
    await expect(modal).toContainText('Tổng hoàn 0');
    await expect(page.locator('#modal-btn-confirm')).toHaveText('Hủy vé, không nhận tiền hoàn');
    await page.locator('#modal-btn-confirm').click();
    await expect(page.locator('.lookup-refund')).toContainText('Không phát sinh tiền hoàn');
    await expect(page.locator('#cancel-view-content')).not.toContainText('Chờ hoàn tiền');
  });
}

test('quá mốc khi đang xác nhận phải xem lại phí, không tự hủy', async ({ page }) => {
  const modal = await preview(page, await lookup(page, /Online QR/, hour - 1000));
  await expect(modal).toContainText('Phí 20%');
  await page.clock.setFixedTime(new Date(start + hour));
  await page.locator('#modal-btn-confirm').click();
  await expect(page.locator('#cancel-view-content')).toContainText('Phí hủy (100%)');
  await expect(page.locator('.lookup-refund')).toHaveCount(0);
  await expect(page.locator('.cancel-cb')).not.toBeChecked();
});

test('chỉ chọn được vé, hủy một vé vẫn còn vé khác và mã nhận món', async ({ page }) => {
  const modal = await preview(page, await lookup(page, /Online MoMo/));
  await expect(page.locator('.cancel-cb')).toHaveCount(2);
  await expect(modal).toContainText('Phí 100%');
  await page.locator('#modal-btn-confirm').click();
  await expect(page.locator('.cancel-cb:enabled')).toHaveCount(1);
  await page.locator('#cancel-view-back-top').click();
  await page.locator('#lookup-issued-order').getByRole('button', { name: 'Xem vé' }).click();
  await expect(page.locator('#ticket-pickup')).toBeVisible();
  await expect(page.locator('#issued-invoice')).toContainText('HD-211126-0938');
});

test('chặn hủy từ đúng giờ chiếu', async ({ page }) => {
  await expect(await lookup(page, /Online QR/, 3 * hour)).toBeDisabled();
  await expect(page.locator('#lookup-issued-order')).toContainText('Suất chiếu đã bắt đầu');
});

test('phiếu Quầy không gắn tài khoản không được hủy bằng dữ liệu mẫu vãng lai', async ({ page }) => {
  await expect(await lookup(page, /Quầy QR/)).toBeDisabled();
  await expect(page.locator('#lookup-issued-order')).toContainText('chưa gắn tài khoản');
});

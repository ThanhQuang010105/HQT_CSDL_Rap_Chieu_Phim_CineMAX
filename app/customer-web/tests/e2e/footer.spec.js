import { expect, test } from '@playwright/test';

async function setup(page, member = null) {
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/me')) return route.fulfill(member ? { json: member } : { status: 401 });
    if (path === '/api/datve/mon-rieng/rap') return route.fulfill({ json: [{ maCumRap: 1, tenCumRap: 'CineMax TP.HCM' }] });
    return route.fulfill({ json: [] });
  });
}

test('footer dùng chung, liên kết thông tin có nội dung và khách vãng lai tra cứu vé', async ({ page }) => {
  await setup(page);
  await page.goto('/thong-tin/gioi-thieu');
  const footer = page.getByRole('contentinfo', { name: 'Thông tin CineMax' });
  await expect(footer.getByRole('heading')).toHaveText(['Khám phá', 'Hỗ trợ', 'Tài khoản', 'Về dự án']);
  await expect(footer.getByRole('link', { name: 'Lịch sử đặt vé' })).toHaveAttribute('href', '/tra-cuu-ve');
  for (const label of ['Hướng dẫn đặt vé', 'Câu hỏi thường gặp', 'Chính sách đặt vé', 'Giới thiệu CineMax', 'Thông tin đồ án', 'Nhóm thực hiện']) {
    await footer.getByRole('link', { name: label, exact: true }).click();
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(label);
    await expect(page.locator('.information-sections section').first()).toBeVisible();
  }
  await footer.getByRole('link', { name: 'Hệ thống rạp' }).click();
  await expect(page.getByRole('main').getByRole('link', { name: /CineMax TP.HCM/ })).toHaveAttribute('href', '/rap/1');
  await page.goto('/bap-nuoc');
  await expect(footer).toHaveCount(1);
  await expect(footer).toContainText('Student Project');
});

test('footer tài khoản thành viên dẫn tới hồ sơ và lịch sử', async ({ page }) => {
  await setup(page, { maKhachHang: 1, hoTen: 'Nguyễn Văn An' });
  await page.goto('/thong-tin/gioi-thieu');
  await expect(page.locator('#user-name-text')).toHaveText('Nguyễn Văn An');
  const footer = page.locator('.customer-footer');
  await expect(footer.getByRole('link', { name: 'Lịch sử đặt vé' })).toHaveAttribute('href', '/ve-cua-toi');
  await expect(footer.getByRole('link', { name: 'Thông tin cá nhân' })).toHaveAttribute('href', '/ho-so');
  await expect(footer.getByRole('link', { name: 'Đăng nhập / Đăng ký' })).toHaveCount(0);
});

test('footer vừa màn hình hẹp và điều hướng được bằng bàn phím', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/thong-tin/gioi-thieu');
  const footer = page.locator('.customer-footer');
  await footer.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); // eslint-disable-line no-undef
  const link = footer.getByRole('link', { name: 'Hướng dẫn đặt vé' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Hướng dẫn đặt vé');
  await expect(page.getByRole('main')).toBeFocused();
});

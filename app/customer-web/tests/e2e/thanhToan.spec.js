import { test, expect } from '@playwright/test';

test('mất API không cho chọn suất mẫu hoặc xuất vé trong luồng thật', async ({ page }) => {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/');
  await page.locator('[onclick="openMovieDetail(0)"]').click();
  await expect(page.locator('#movie-detail-runs')).toContainText('Chưa có suất mở bán từ hệ thống');
  await expect(page.locator('#movie-detail-runs button')).toHaveCount(0);
  await expect(page.locator('#issued-title')).toBeHidden();
});

const paid = {
  maDatVe: 15, maHoaDon: 51, trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
  tenPhim: 'Phim QA', tenCumRap: 'CineMax', tenPhong: 'P1', thoiGianBatDau: '2026-12-12T12:00:00',
  tongThanhToan: 80000, thanhToan: { maThanhToan: 3, phuongThuc: 'QR', soTien: 80000, maGiaoDich: 'GD-15' },
  danhSachVe: [{ maVe: 21, maGheHienThi: 'A1', trangThai: 'Đã xuất', giaVeApDung: 80000, tienThucTra: 80000 }],
};

for (const member of [true, false]) {
  test('xem lại vé sau reload bằng phiên ' + (member ? 'thành viên' : 'vãng lai'), async ({ page }) => {
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/khach-hang/me')) {
        return route.fulfill(member ? { json: { maKhachHang: 7, hoTen: 'Khách QA' } } : { status: 401 });
      }
      if (url.pathname.endsWith('/ve-da-xuat')) return route.fulfill({ json: [paid] });
      if (url.pathname.endsWith('/phieu/15')) {
        expect(url.searchParams.get('yeuCauDangNhap')).toBe(String(member));
        return route.fulfill({ json: paid });
      }
      return route.fulfill({ json: [] });
    });
    await page.goto('/');
    await page.reload();
    await page.locator('#account-trigger').click();
    if (member) {
      await page.locator('#nav-mytickets').click();
      await page.getByRole('button', { name: /HD-51/ }).click();
    } else {
      await page.locator('#nav-guest-lookup').click();
      await page.locator('#live-guest-ticket input').fill('DV-15');
      await page.getByRole('button', { name: 'Xem vé của phiên này' }).click();
    }
    await expect(page.locator('#issued-title')).toBeVisible();
    await expect(page.locator('#step4-ticket-codes')).toContainText('VE-21');
    await expect(page.locator('#step4-transaction')).toHaveText('GD-15');
  });
}

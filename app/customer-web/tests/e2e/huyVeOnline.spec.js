import { expect, test } from '@playwright/test';
import { randomInt } from 'node:crypto';
import { setupCheckout, sql } from '../../../backend/Tests/CineMax.IntegrationTests/DatVe/online-payment-support.mjs';

// Chỉ tạo dữ liệu bằng SQL trong CSDL riêng của Compose CI.
if (/^cinemax-ci-[a-z0-9-]+$/.test(process.env.COMPOSE_PROJECT_NAME ?? '')) {
  for (const member of [false, true]) {
    test('F5 SQL Server · '+(member ? 'thành viên' : 'vãng lai')+' hủy và xem lại sau khi tải trang', async ({ page }) => {
      test.setTimeout(100_000);
      const { show, product } = await setupCheckout();
      const post = async (url, data, method = 'POST') => {
        const response = await page.request.fetch(url,{ method, data });
        expect(response.status(),await response.text()).toBe(200);
        return response.json();
      };
      if (member) {
        await page.goto('/dang-nhap');
        await page.getByLabel('Tên đăng nhập').fill('ci.f2.02');
        await page.getByLabel('Mật khẩu').fill('CineMax@123');
        await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
        await expect(page.locator('#user-logged-view')).toBeVisible();
      }
      const ghe = sql(`SELECT TOP (2) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show} ORDER BY MaGhe;`).split(/\s+/).map(Number);
      const {phieuDat} = await post('/api/datve/phieu',{maSuatChieu:show,danhSachMaGhe:ghe,yeuCauDangNhap:member});
      const id = phieuDat.maDatVe;
      const path = '/api/datve/phieu/' + id;
      const phone = '093'+randomInt(1000000,10000000);
      if (!member) await post(path+'/khach-vang-lai',{hoTenKhachVangLai:'QA Web F5',dienThoaiKhachVangLai:phone},'PUT');
      await post(path+'/dich-vu',{danhSachMon:[{maSanPham:product,soLuong:1}],yeuCauDangNhap:member});
      await page.goto('/thanh-toan/' + id);
      await page.locator('#booking-payment').selectOption('momo');
      await page.locator('#booking-submit').click();
      await page.locator('#payment-demo-confirm').click();
      await expect(page.locator('#issued-invoice')).toHaveText('HD-' + phieuDat.maHoaDon);
      async function lookup() {
        await page.goto('/');
        await page.locator('#account-trigger').click();
        if (member) {
          await page.locator('#nav-mytickets').click();
          await page.locator('#live-issued-bookings a').filter({hasText:'HD-'+phieuDat.maHoaDon+' ·'}).click();
        } else {
          await page.locator('#nav-guest-lookup').click();
          await page.locator('#live-guest-ticket [name=booking]').fill('PD-'+id);
          await page.locator('#live-guest-ticket [name=phone]').fill(phone);
          await page.locator('#live-guest-ticket button').click();
        }
        await expect(page.locator('#issued-invoice')).toHaveText('HD-'+phieuDat.maHoaDon);
        await expect(page.locator('#flow-step-4')).toBeVisible();
      }
      const root = page.locator('#live-cancellation');
      await lookup();
      for (const remaining of [1,0]) {
        await page.locator('#live-cancel-open').click();
        await root.getByRole('checkbox').first().check();
        await root.getByRole('button',{name:'Xem phí và tiền hoàn'}).click();
        await expect(root).toContainText('Tổng tiền hoàn 64.000');
        await expect(root).toContainText('nguồn thanh toán ban đầu (Ví điện tử)');
        await root.getByRole('button',{name:'Xác nhận hủy vé'}).click();
        await expect(root.getByText('Đã hoàn tiền',{exact:true})).toHaveCount(2-remaining);
        await expect(page.locator('#ticket-pickup')).toBeVisible();
        await lookup();
        await expect(root.getByText('Đã hoàn tiền',{exact:true})).toHaveCount(2-remaining);
        if (remaining) await expect(page.locator('#print-issued-ticket')).toBeVisible();
      }
      await expect(page.locator('#live-cancel-open')).toBeHidden();
      await expect(page.locator('#print-issued-ticket')).toBeHidden();
      await expect(page.locator('#ticket-pickup')).toBeVisible();
      await expect(page.locator('#issued-ticket-status')).toContainText('TẤT CẢ VÉ ĐÃ HỦY');
    });
  }
}

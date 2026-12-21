import { expect, test } from '@playwright/test';

for (const payment of [false, true]) {
  test(payment ? 'API báo hết hạn thì đóng thanh toán và tải lại phiếu' : 'hết hạn giữ hàng tự tải trạng thái, đóng hộp thanh toán và cho lập phiếu mới', async ({ page }) => {
    let reads = 0;
    let expired = false;
    const profile = { maDonHang: 777, maHoaDon: null, tenCumRap: 'CineMax', trangThai: 'Chờ thanh toán', tongTien: 10000,
      soGiayConLai: payment ? 600 : 2, cacDong: [{ maChiTiet: 1, tenMon: 'Bắp thử', soLuong: 1, donGia: 10000,
        laCombo: false, maSanPham: 1, loaiSanPham: 'Bắp', thanhPhan: [] }] };
    await page.addInitScript(() => {
      sessionStorage.setItem('cinemax.dichVu.phieu.' + JSON.stringify([3, 'CineMax']), JSON.stringify({ maDonHang: 777, cacDong: [] }));
    });
    await page.route(url => url.pathname.startsWith('/api/'), route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/auth/me')) return route.fulfill({ json: { vaiTro: 'DichVu', maNhanVien: 3, hoTen: 'Dịch vụ QA', tenCumRap: 'CineMax' } });
      if (path.endsWith('/phieu/777/thanh-toan')) {
        if (route.request().method() === 'POST') {
          expired = true;
          return route.fulfill({ status: 409, json: { maKetQua: 'PHIEU_DA_HET_HAN', message: 'Phiếu đã hết hạn giữ hàng 10 phút và được hủy, hoàn kho.' } });
        }
        reads++;
        return route.fulfill({ json: { phieu: { ...profile, trangThai: expired || reads > 1 ? 'Đã hủy' : 'Chờ thanh toán' }, choPhepQrGiaLap: false } });
      }
      return route.fulfill({ json: [] });
    });
    await page.goto('/#dich-vu/ban-dich-vu');
    await expect(page.getByText(/Phiếu tự hủy và hoàn kho sau 10 phút/)).toBeVisible();
    await page.getByRole('button', { name: 'Tiếp tục thanh toán', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /^Thanh toán phiếu #/ });
    await expect(dialog).toBeVisible();
    if (payment) {
      await dialog.getByLabel('Tiền khách đưa (VND)').fill('10000');
      await dialog.getByRole('button', { name: 'Xác nhận thu tiền và giao món', exact: true }).click();
    }
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Phiếu mới', exact: true })).toBeVisible();
    await expect(page.locator('[data-status="cancelled"]')).toHaveText('Đã hủy');
    await page.getByRole('button', { name: 'Phiếu mới', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Lập phiếu', exact: true })).toBeDisabled();
  });
}

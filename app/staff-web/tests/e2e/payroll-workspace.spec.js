import { expect, test } from '@playwright/test';

const viewports = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const soTien = new Intl.NumberFormat('vi-VN');

async function moBangLuong(page, soNhanVien, coLoi = false) {
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    maNhanVien: 1, hoTen: 'Quản lý kiểm thử', tenCumRap: 'CineMax kiểm thử', vaiTro: 'QuanLy',
  } }));
  await page.route('**/api/nhan-su/nhan-vien', route => route.fulfill({ json: [] }));
  const rows = Array.from({ length: soNhanVien }, (_, index) => {
    const thieu = coLoi && index === soNhanVien - 1;
    return {
      maNhanVien: index + 1,
      hoTen: index === 0 ? 'Nguyễn Thị Ánh Dương' : 'Nhân viên kiểm thử ' + (index + 1),
      trangThaiNhanVien: 'Đang làm',
      hinhThucLuong: index % 2 === 0 ? 'Theo tháng' : 'Theo giờ',
      luongCoBan: index % 2 === 0 ? 8000000 : 30000,
      soGiayLam: index ? 3600 : 0, soGiayNghi: 0, soGiayTangCa: 0,
      tienLuong: thieu ? null : index ? 1000000 : 0,
      tienTangCa: 0, tienHoaHong: index && !thieu ? 50000 : null,
      tongDuTinh: thieu ? null : index ? 1050000 : 0,
      soCaChuaXacNhan: thieu ? 1 : 0, canXuLy: thieu,
    };
  });
  let gioCongChuan = 160;
  await page.route(/\/api\/nhan-su\/luong\/\d{4}\/\d{1,2}$/, route => {
    expect(route.request().method()).toBe('PUT');
    gioCongChuan = route.request().postDataJSON().gioCongChuan;
    return route.fulfill({ status: 204 });
  });
  await page.route('**/api/nhan-su/luong?*', route => route.fulfill({ json: {
    gioCongChuan, heSoTangCa: 1.5, kyDaKetThuc: true, coTheChot: !coLoi,
    lichSu: [], nhanVien: rows, gioNghi: [], donNghi: [], caCanDoiChieu: [],
    phienBan: 'A'.repeat(64),
  } }));
  await page.goto('/#quan-ly/nhan-vien');
  await page.getByRole('button', { name: 'Bảng lương', exact: true }).click();
  return {
    table: page.getByRole('table', { name: 'Bảng lương theo kỳ' }),
    scroll: page.getByRole('region', { name: 'Danh sách lương nhân viên' }),
    footer: page.locator('[data-payroll-footer]'),
    tong: soTien.format(rows.reduce((sum, row) => sum + (row.tongDuTinh ?? 0), 0)) + ' đ',
  };
}

for (const soNhanVien of [2, 20, 50, 100, 200]) {
  test(`Bảng lương ${soNhanVien} nhân viên chỉ cuộn trong bảng ở bốn kích thước desktop`, async ({ page }) => {
    const { table, scroll, footer, tong } = await moBangLuong(page, soNhanVien);
    await expect(table.getByRole('rowheader')).toHaveCount(Math.min(20, soNhanVien));
    await expect(footer).toContainText(tong);
    await expect(footer.getByRole('button', { name: 'Chốt kỳ lương' })).toBeEnabled();

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      const layout = await scroll.evaluate(el => {
        const doc = el.ownerDocument;
        const { innerWidth, innerHeight } = doc.defaultView;
        el.scrollTo(0, 0);
        const footer = doc.querySelector('[data-payroll-footer]');
        const head = el.querySelector('thead th');
        const total = el.querySelector('thead th:last-child');
        const first = el.querySelector('tbody th');
        const edge = el.getBoundingClientRect();
        const footerBefore = footer.getBoundingClientRect();
        const totalBefore = total.getBoundingClientRect().right - edge.left - el.clientWidth;
        el.scrollLeft = el.scrollWidth;
        const nameOffset = first.getBoundingClientRect().left - edge.left;
        const totalOffset = total.getBoundingClientRect().right - edge.left - el.clientWidth;
        el.scrollTop = el.scrollHeight;
        return {
          bodyOverflow: doc.documentElement.scrollWidth - innerWidth,
          pageScroll: doc.documentElement.scrollHeight - innerHeight,
          tableHeight: edge.height,
          headOffset: head.getBoundingClientRect().top - edge.top,
          hasHorizontalScroll: el.scrollLeft > 0,
          nameOffset, totalOffset, totalBefore,
          footerShift: footer.getBoundingClientRect().top - footerBefore.top,
          footerBottom: footerBefore.bottom - innerHeight,
          tableScrollTop: el.scrollTop,
        };
      });
      expect(layout.bodyOverflow).toBeLessThanOrEqual(0);
      expect(layout.pageScroll).toBeLessThanOrEqual(0);
      expect(layout.tableHeight).toBeGreaterThan(150);
      expect(Math.abs(layout.headOffset)).toBeLessThanOrEqual(1);
      expect(Math.abs(layout.footerShift)).toBeLessThanOrEqual(1);
      expect(layout.footerBottom).toBeLessThanOrEqual(0);
      if (soNhanVien >= 20) expect(layout.tableScrollTop).toBeGreaterThan(0);
      if (layout.hasHorizontalScroll) {
        expect(Math.abs(layout.nameOffset)).toBeLessThanOrEqual(1);
        expect(Math.abs(layout.totalOffset)).toBeLessThanOrEqual(1);
        expect(Math.abs(layout.totalBefore)).toBeLessThanOrEqual(1);
      }
    }
  });
}

test('Phân trang và bộ lọc giữ tổng và điều kiện chốt của toàn kỳ', async ({ page }) => {
  const { table, footer, tong } = await moBangLuong(page, 200, true);
  const nav = page.getByRole('navigation', { name: 'Phân trang bảng lương' });
  const search = page.getByRole('searchbox', { name: /Tìm theo mã hoặc tên/ });
  const payroll = page.locator('[data-payroll-workspace]');
  const kpi = payroll.locator('dl');
  await expect(kpi.locator('dt')).toHaveCount(4);
  await expect(kpi).toContainText(tong);
  await expect(footer).toContainText('200 nhân viên');
  await expect(footer.getByRole('button', { name: 'Chốt kỳ lương' })).toBeDisabled();
  await nav.getByRole('button', { name: 'Trang sau' }).click();
  await expect(nav).toContainText('Trang 2/10');
  await expect(table.getByRole('rowheader').first()).toContainText('NV021');
  const size = nav.getByRole('combobox');
  for (const n of [10, 50, 100]) {
    await size.selectOption(String(n));
    await expect(table.getByRole('rowheader')).toHaveCount(n);
    await expect(nav).toContainText(`Trang 1/${Math.ceil(200 / n)}`);
  }
  await nav.getByRole('button', { name: 'Trang sau' }).click();
  await search.fill('nhan vien kiem thu');
  await expect(nav).toContainText('Trang 1/2');
  await search.fill('nguyen thi anh duong');
  await expect(nav).toContainText('Trang 1/1');
  await expect(table.getByRole('rowheader')).toHaveCount(1);
  await expect(table.getByRole('row').filter({ hasText: 'NV001' }).locator('td').last()).toHaveText('0 đ');
  await search.fill('NV200');
  const target = table.getByRole('row').filter({ hasText: 'NV200' });
  await expect(target.getByRole('rowheader')).toContainText('1 ca chưa xác nhận');
  await expect(target.locator('td').last()).toHaveText('—');
  await search.clear();
  await payroll.getByLabel('Hình thức lương').selectOption('thang');
  await expect(payroll.getByRole('status')).toContainText('100 kết quả');
  await payroll.getByLabel('Trạng thái tính lương').selectOption('chuaXacNhan');
  await expect(table.getByText('Không tìm thấy nhân viên phù hợp.')).toBeVisible();
  await expect(footer).toContainText(tong);
  await expect(footer.getByRole('button', { name: 'Chốt kỳ lương' })).toBeDisabled();
});

test('Thiết lập bằng drawer và xác nhận chốt theo toàn kỳ khi đang lọc', async ({ page }) => {
  const { footer, tong } = await moBangLuong(page, 50);
  await expect(page.getByLabel('Giờ công chuẩn trong tháng')).toHaveCount(0);
  await page.getByRole('button', { name: 'Thiết lập kỳ lương' }).click();
  const drawer = page.getByRole('dialog', { name: 'Thiết lập kỳ lương' });
  await expect(drawer.getByLabel('Giờ công chuẩn trong tháng')).toHaveValue('160');
  await drawer.getByLabel('Giờ công chuẩn trong tháng').fill('168');
  await drawer.getByRole('button', { name: 'Lưu định mức' }).click();
  await expect(page.getByText('168 giờ', { exact: true })).toBeVisible();
  await page.getByRole('searchbox').fill('NV015');
  await footer.getByRole('button', { name: 'Chốt kỳ lương' }).click();
  const confirm = page.getByRole('dialog', { name: 'Chốt kỳ lương?' });
  await expect(confirm).toContainText('50 nhân viên');
  await expect(confirm).toContainText(tong);
});

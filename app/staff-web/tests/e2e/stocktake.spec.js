import { expect, test } from '@playwright/test';

const duongDan = '**/api/dichvu/kho/kiem-ke';
const bap = { maSanPham: 11, tenSanPham: 'Bắp rang bơ', donViTinh: 'Phần', soLuongTon: 10, phienBan: 'AAAAAAAAAAE=' };
const nuoc = { maSanPham: 12, tenSanPham: 'Nước chanh dây CineMax phiên bản mùa lễ hội với tên sản phẩm dài', donViTinh: 'Ly', soLuongTon: 2147483647, phienBan: 'AAAAAAAAAAI=' };

async function moKho(page) {
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { maNhanVien: 1, hoTen: 'Lê Thùy Linh', vaiTro: 'QuanLy', tenVaiTro: 'Quản lý', tenCumRap: 'CineMax TP.HCM' },
  }));
  await page.route('**/api/dichvu/kho/ton-hien-tai', route => route.fulfill({ json: [bap, nuoc] }));
  await page.route('**/api/dichvu/kho/nhap-dau-ky', async route => {
    if (route.request().method() === 'GET')
      await route.fulfill({ json: [{ maSanPham: 13, tenSanPham: 'Ly lưu niệm', donViTinh: 'Cái' }] });
    else
      await route.fulfill({ json: { maKetQua: 'OK', soDong: 1 } });
  });
  await page.goto('/#quan-ly/ton-kho');
}

test('đơn chưa giao chặn lưu, bỏ số đếm cũ và yêu cầu tải lại trước khi đếm lại', async ({ page }) => {
  let writes = 0;
  await page.route(duongDan, async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: [bap, nuoc] });
    writes++;
    return route.fulfill({ status: 409, json: { maKetQua: 'CON_DON_CHUA_GIAO',
      message: 'Có sản phẩm còn trong đơn chưa giao. Hãy hoàn tất giao món hoặc hủy đơn chưa thanh toán, rồi tải lại và đếm lại trước khi kiểm kê.' } });
  });
  await moKho(page);
  await page.getByRole('button', { name: 'Kiểm kê', exact: true }).click();
  const input = page.getByRole('textbox', { name: 'Số đếm thực tế Bắp rang bơ' });
  await input.fill('10');
  await page.getByRole('button', { name: 'Lưu kiểm kê (1)' }).click();
  await page.getByRole('dialog', { name: 'Xác nhận lưu kiểm kê' }).getByRole('button', { name: 'Xác nhận lưu' }).click();
  await expect(page.getByText(/^Có sản phẩm còn trong đơn chưa giao/)).toBeVisible();
  await expect(input).toHaveValue('');
  await input.fill('10');
  await expect(page.getByRole('button', { name: 'Lưu kiểm kê (1)' })).toBeDisabled();
  expect(writes).toBe(1);
});

test('kiểm kê giữ dòng số 0 qua tìm kiếm và chuyển tab, gửi phiên bản và ghi chú khi xác nhận', async ({ page }) => {
  let payload;
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route(duongDan, async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: [bap, nuoc] });
      return;
    }
    payload = route.request().postDataJSON();
    await route.fulfill({ json: { maKetQua: 'OK', soDong: 1, soDongChenhLech: 1 } });
  });
  await moKho(page);
  await page.getByRole('button', { name: /^Nhập đầu kỳ/ }).click();
  const nhapDauKy = page.getByRole('textbox', { name: 'Số lượng đầu kỳ Ly lưu niệm' });
  await nhapDauKy.fill('5');
  await page.getByRole('button', { name: 'Kiểm kê', exact: true }).click();
  const soDem = page.getByRole('textbox', { name: 'Số đếm thực tế Bắp rang bơ' });
  const tienDo = page.getByRole('progressbar', { name: 'Tiến độ kiểm kê' });
  const boLoc = page.getByRole('group', { name: 'Lọc theo trạng thái kiểm kê' });
  await boLoc.getByRole('button', { name: 'Chưa đếm (2)' }).click();
  const timKiem = page.getByRole('searchbox', { name: 'Tìm sản phẩm kiểm kê' });
  expect((await boLoc.boundingBox()).y).toBeGreaterThan((await timKiem.boundingBox()).y);
  await soDem.fill('-1');
  await expect(soDem).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Lưu kiểm kê (0)' })).toBeDisabled();
  await soDem.fill('0');
  await expect(soDem).toBeFocused();
  await expect(tienDo).toHaveAttribute('value', '1');
  await expect(tienDo).toHaveAttribute('max', '2');
  await timKiem.fill('SP012');
  await expect(soDem).toHaveCount(0);
  const tomTat = page.getByRole('list', { name: 'Sản phẩm đã nhập số đếm' });
  await expect(tomTat.getByText('10 → 0 phần')).toBeVisible();
  const soDemNuoc = page.getByRole('textbox', { name: /^Số đếm thực tế Nước chanh dây/ });
  await soDemNuoc.fill('2147483647');
  await expect(tienDo).toHaveAttribute('value', '2');
  await expect(boLoc.getByRole('button', { name: 'Đã đếm (2)' })).toBeVisible();
  await expect(tomTat.getByRole('button', { name: /ghi chú Nước chanh dây/i })).toHaveCount(0);
  await boLoc.getByRole('button', { name: 'Chênh lệch (1)' }).click();
  await expect(page.getByText('Không tìm thấy sản phẩm phù hợp.')).toBeVisible();
  await timKiem.clear();
  await expect(soDem).toHaveValue('0');
  await expect(soDemNuoc).toHaveCount(0);
  const ghiChu = tomTat.getByRole('textbox', { name: 'Ghi chú kiểm kê Bắp rang bơ' });
  const moGhiChu = tomTat.getByRole('button', { name: /ghi chú Bắp rang bơ/i });
  await expect(ghiChu).toBeHidden();
  await moGhiChu.click();
  await ghiChu.fill('Đã đếm lại');
  await moGhiChu.click();
  await expect(ghiChu).toBeHidden();
  await moGhiChu.click();
  await expect(ghiChu).toHaveValue('Đã đếm lại');
  await boLoc.getByRole('button', { name: 'Đã đếm (2)' }).click();
  await soDemNuoc.clear();
  await page.getByRole('button', { name: /^Nhập đầu kỳ/ }).click();
  await expect(nhapDauKy).toHaveValue('5');
  await page.getByRole('button', { name: 'Kiểm kê', exact: true }).click();
  await expect(soDem).toHaveValue('0');
  await page.getByRole('button', { name: 'Lưu kiểm kê (1)' }).click();
  const xacNhan = page.getByRole('dialog', { name: 'Xác nhận lưu kiểm kê' });
  await expect(xacNhan.getByText('Đã đếm lại')).toBeVisible();
  await xacNhan.getByRole('button', { name: 'Xác nhận lưu' }).click();
  await expect(page.getByText('Đã lưu kiểm kê cho 1 sản phẩm. 1 sản phẩm có chênh lệch.')).toBeVisible();
  expect(payload).toEqual({ cacDong: [{ maSanPham: 11, soLuongThucTe: 0, phienBan: bap.phienBan, ghiChu: 'Đã đếm lại' }] });
  await expect(soDem).toHaveValue('');
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(1280);
});

test('xung đột giữ bản nháp, chờ đếm lại và dùng phiên bản tồn mới khi lưu', async ({ page }) => {
  let luotLuu = 0;
  const bapCu = { ...bap, soLuongTon: 90 };
  const bapMoi = { ...bap, soLuongTon: 85, phienBan: 'AAAAAAAAAAM=' };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(duongDan, async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: [luotLuu ? bapMoi : bapCu, nuoc] });
      return;
    }
    luotLuu++;
    if (luotLuu === 1) {
      await route.fulfill({ status: 409, json: { maKetQua: 'TON_DA_THAY_DOI', message: 'Tồn kho đã thay đổi.' } });
    } else {
      expect(route.request().postDataJSON().cacDong).toEqual([
        { maSanPham: bap.maSanPham, phienBan: bapMoi.phienBan, soLuongThucTe: 85, ghiChu: null },
        { maSanPham: nuoc.maSanPham, phienBan: nuoc.phienBan, soLuongThucTe: 6, ghiChu: null },
      ]);
      await route.fulfill({ json: { maKetQua: 'OK', soDong: 2, soDongChenhLech: 1 } });
    }
  });
  await moKho(page);
  await page.getByRole('button', { name: 'Kiểm kê', exact: true }).click();
  const soDem = page.getByRole('textbox', { name: 'Số đếm thực tế Bắp rang bơ' });
  const soDemNuoc = page.getByRole('textbox', { name: /^Số đếm thực tế Nước chanh dây/ });
  const luu = page.getByRole('button', { name: 'Lưu kiểm kê (2)' });
  const xacNhan = page.getByRole('dialog', { name: 'Xác nhận lưu kiểm kê' }).getByRole('button', { name: 'Xác nhận lưu' });
  const boLoc = page.getByRole('group', { name: 'Lọc theo trạng thái kiểm kê' });
  const locDemLai = boLoc.getByRole('button', { name: 'Cần đếm lại (1)' });
  await soDem.fill('90');
  await soDemNuoc.fill('6');
  const timKiem = page.getByRole('searchbox', { name: 'Tìm sản phẩm kiểm kê' });
  expect((await boLoc.boundingBox()).y).toBe((await timKiem.boundingBox()).y);
  await expect(locDemLai).toHaveCount(0);
  await luu.click();
  await xacNhan.click();
  await expect(page.getByRole('alert')).toContainText('Tồn kho đã thay đổi.');
  await expect(luu).toBeDisabled();
  await page.getByRole('button', { name: 'Tải lại để đối chiếu danh sách kiểm kê' }).click();
  const soDemMoi = page.getByRole('textbox', { name: 'Số đếm mới Bắp rang bơ' });
  const xacNhanDemLai = page.getByRole('button', { name: 'Xác nhận đếm lại Bắp rang bơ' });
  const dongBap = page.getByRole('row', { name: /Bắp rang bơ/ });
  await expect(soDemMoi).toHaveValue('');
  await expect(dongBap.getByTitle('Tồn 90 → 85 · Số đếm trước 90')).toBeVisible();
  await expect(soDemMoi).toHaveAccessibleDescription('Cần đếm lại. Tồn trước đó 90, tồn hiện tại 85, số đếm trước đó 90.');
  const chieuCaoDongThuong = (await soDemNuoc.locator('xpath=ancestor::tr').boundingBox()).height;
  expect(Math.abs((await dongBap.boundingBox()).height - chieuCaoDongThuong)).toBeLessThanOrEqual(1);
  await expect(dongBap.getByText('+5', { exact: true })).toHaveCount(0);
  await expect(soDemNuoc).toHaveValue('6');
  await locDemLai.click();
  await expect(locDemLai).toHaveAttribute('aria-pressed', 'true');
  await expect(soDemNuoc).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Lưu kiểm kê (1)' })).toBeDisabled();
  await expect(xacNhanDemLai).toBeDisabled();
  await soDemMoi.fill('85');
  await expect(page.getByRole('button', { name: 'Lưu kiểm kê (1)' })).toBeDisabled();
  await xacNhanDemLai.click();
  await expect(locDemLai).toHaveCount(0);
  await expect(boLoc.getByRole('button', { name: 'Tất cả (2)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(soDem).toHaveValue('85');
  await expect(luu).toBeEnabled();
  await luu.click();
  await xacNhan.click();
  await expect(page.getByText('Đã lưu kiểm kê cho 2 sản phẩm. 1 sản phẩm có chênh lệch.')).toBeVisible();
  expect(luotLuu).toBe(2);
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBe(1440);
});

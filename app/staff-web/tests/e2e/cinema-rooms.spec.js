import { expect, test } from '@playwright/test';

async function setup(page, { createError = false, deleteError = false } = {}) {
  const calls = [], deletes = [];
  const cinema = { maCumRap: 1, tenCumRap: 'CineMax Kiểm thử phòng', thanhPho: 'Huế', diaChi: '123 Đường mới', trangThai: 'Chuẩn bị vận hành',
    phienBan: 'AAAAAAAAAAE=', soPhong: 1, soGhe: 12, soNhanVien: 0, soPhongSanSang: 0,
    phongChieu: [{ maPhong: 8, tenPhong: 'Phòng 01', loaiPhong: '3D', soGhe: 12, trangThai: 'Bảo trì', phienBan: 'AAAAAAAAAAI=' }], nhanVien: [], lichSu: [] };
  await page.route('**/api/auth/me', route => route.fulfill({ json: { vaiTro: 'QuanTri', maNhanVien: 900, hoTen: 'QA' } }));
  await page.route('**/api/quan-tri/cum-rap**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'POST') {
      calls.push(route.request().postDataJSON());
      if (createError && calls.length === 1) return route.fulfill({ status: 503, json: { message: 'Chưa thể lưu phòng, hãy thử lại.' } });
      const data = calls.at(-1);
      const room = { maPhong: 9, tenPhong: data.tenPhong, loaiPhong: data.loaiPhong, soGhe: data.hangGhe.reduce((sum, row) => sum + row.soGhe, 0), trangThai: 'Bảo trì', phienBan: 'AAAAAAAAAAM=' };
      cinema.phongChieu.push(room); cinema.soPhong++; cinema.soGhe += room.soGhe;
      return route.fulfill({ status: 201, json: { maPhong: 9 } });
    }
    if (route.request().method() === 'DELETE') {
      deletes.push(route.request().postDataJSON());
      if (deleteError) return route.fulfill({ status: 409, json: { message: 'Phòng đã phát sinh lịch chiếu, không thể xóa.' } });
      cinema.phongChieu = []; cinema.soPhong = 0; cinema.soGhe = 0;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: path.endsWith('/1') ? cinema : [cinema] });
  });
  await page.goto('/#quan-tri/cum-rap');
  await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
  await page.getByRole('button', { name: 'Cơ sở vật chất', exact: true }).click();
  return { calls, deletes };
}

test('khởi tạo phòng: ghế cùng hàng khác loại, validation, thử lại không đổi khóa, cập nhật tổng', async ({ page }) => {
  const state = await setup(page, { createError: true });
  await page.getByRole('button', { name: 'Khởi tạo phòng', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Khởi tạo phòng chiếu', exact: true });
  await drawer.getByRole('button', { name: 'Khởi tạo phòng', exact: true }).click();
  await expect(drawer.getByLabel('Tên phòng *', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await drawer.getByLabel('Tên phòng *', { exact: true }).fill('Phòng 02');
  await drawer.getByLabel('Định dạng', { exact: true }).selectOption('IMAX');
  await drawer.getByLabel('Số ghế hàng A', { exact: true }).fill('6');
  await drawer.getByLabel('Số ghế hàng B', { exact: true }).fill('4');
  await drawer.getByRole('button', { name: 'Xóa hàng E', exact: true }).click();
  await drawer.getByRole('button', { name: 'Xóa hàng D', exact: true }).click();
  await drawer.getByLabel('Số ghế hàng C', { exact: true }).fill('2');
  await drawer.getByRole('button', { name: 'B2 · Thường', exact: true }).click();
  await drawer.getByRole('button', { name: 'B3 · Thường', exact: true }).click();
  await drawer.getByRole('button', { name: 'Gán VIP', exact: true }).click();
  await drawer.getByRole('button', { name: 'Bỏ chọn', exact: true }).click();
  await drawer.getByRole('button', { name: 'C1 · Thường', exact: true }).click();
  await drawer.getByRole('button', { name: 'Gán Đôi', exact: true }).click();
  await expect(drawer.getByLabel('Xem trước sơ đồ ghế')).toContainText('C2');
  await drawer.getByRole('button', { name: 'Khởi tạo phòng', exact: true }).click();
  await expect(drawer.getByRole('alert')).toContainText('Chưa thể lưu phòng');
  await drawer.getByRole('button', { name: 'Khởi tạo phòng', exact: true }).dblclick();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Phòng 02' })).toContainText('12');
  expect(state.calls).toHaveLength(2);
  expect(state.calls[0].khoaTao).toBe(state.calls[1].khoaTao);
  expect(state.calls[1].hangGhe).toEqual([{ hang: 'A', soGhe: 6, loaiGhe: 'Thường' }, { hang: 'B', soGhe: 4, loaiGhe: 'Thường' }, { hang: 'C', soGhe: 2, loaiGhe: 'Thường' }]);
  expect(state.calls[1].ghe).toEqual([{ hang: 'B', cot: 2, loaiGhe: 'VIP' }, { hang: 'B', cot: 3, loaiGhe: 'VIP' }, { hang: 'C', cot: 1, loaiGhe: 'Đôi' }]);
  await page.getByRole('button', { name: 'Tổng quan', exact: true }).click();
  await expect(page.locator('.cinema-capacity')).toContainText('24');
});

test('kéo chọn vùng trung tâm và thao tác bàn phím, thay đổi hàng không làm sai phân loại', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Khởi tạo phòng', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Khởi tạo phòng chiếu', exact: true });
  await drawer.getByRole('button', { name: 'B3 · Thường', exact: true }).scrollIntoViewIfNeeded();
  const from = await drawer.getByRole('button', { name: 'B3 · Thường', exact: true }).boundingBox();
  const to = await drawer.getByRole('button', { name: 'D6 · Thường', exact: true }).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(drawer.getByRole('status')).toContainText('12 ghế');
  await drawer.getByRole('button', { name: 'Gán VIP', exact: true }).click();
  await expect(drawer.getByRole('button', { name: 'C4 · VIP', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(drawer.getByRole('button', { name: 'B2 · Thường', exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Bỏ chọn', exact: true }).click();
  await drawer.getByRole('button', { name: 'A1 · Thường', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(drawer.getByRole('status')).toContainText('1 ghế');
  await drawer.getByRole('button', { name: 'Gán Đôi', exact: true }).click();
  await drawer.getByLabel('Số ghế hàng A', { exact: true }).fill('10');
  await expect(drawer.getByRole('button', { name: 'A1 · Đôi', exact: true })).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'C4 · VIP', exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Xóa hàng A', exact: true }).click();
  await expect(drawer.getByRole('button', { name: 'B4 · VIP', exact: true })).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'A1 · Thường', exact: true })).toBeVisible();
});

for (const blocked of [false, true]) test('xóa phòng có xác nhận và giữ kết quả backend: ' + (blocked ? 'đã có lịch' : 'chưa dùng'), async ({ page }) => {
  const state = await setup(page, { deleteError: blocked });
  await page.getByRole('button', { name: 'Xóa Phòng 01', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Xóa phòng chưa sử dụng?', exact: true });
  expect(state.deletes).toHaveLength(0);
  await confirm.getByRole('button', { name: 'Xóa phòng', exact: true }).click();
  if (blocked) {
    await expect(confirm.getByRole('alert')).toContainText('đã phát sinh lịch chiếu');
    await confirm.getByRole('button', { name: 'Quay lại', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Phòng 01', exact: true })).toBeVisible();
  } else {
    await expect(confirm).toBeHidden();
    await expect(page.getByText('Chưa có phòng chiếu.', { exact: false })).toBeVisible();
  }
  expect(state.deletes).toEqual([{ phienBan: 'AAAAAAAAAAE=', phienBanPhong: 'AAAAAAAAAAI=' }]);
});

test('drawer Light/Dark trên mobile: xem trước chỉ cuộn bên trong, đóng nháp có xác nhận', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.getByRole('button', { name: 'Khởi tạo phòng', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Khởi tạo phòng chiếu', exact: true });
  await drawer.getByLabel('Tên phòng *', { exact: true }).fill('Phòng mới');
  await drawer.getByLabel('Số ghế hàng A', { exact: true }).fill('40');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => globalThis.document.documentElement.dataset.theme = value, theme);
    expect(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  await drawer.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Bỏ thiết lập phòng?', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
  await expect(drawer).toBeHidden();
});

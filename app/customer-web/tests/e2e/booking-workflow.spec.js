import { expect, test } from '@playwright/test';

async function prepare(page, { failCancel = false } = {}) {
  const show = { maPhim: 5, maSuatChieu: 71, maCumRap: 1, tenCumRap: 'CineMax QA', tenPhim: 'Phim QA',
    thanhPho: 'TP.HCM', tenPhong: 'P1', loaiPhong: '2D', giaVeCoBan: 80000, thoiGianBatDau: '2030-05-20T18:00:00' };
  const seats = [1, 2, 3].map(id => ({ maGhe: id, maGheHienThi: 'A' + id, hang: 'A', cot: id, loaiGhe: 'Thường', giaGhe: 80000, trangThaiGhe: id === 3 ? 2 : 0 }));
  let order;
  const state = { holds: [], changes: [], snacks: [], cancellations: 0 };
  const deadline = Date.now() + 580000;
  await page.route(url => url.pathname.startsWith('/api/'), route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/me')) return route.fulfill({ status: 401 });
    if (path.endsWith('/suat-chieu')) return route.fulfill({ json: [show] });
    if (path.endsWith('/so-do-ghe')) return route.fulfill({ json: { ...show, dangMoBan: true, veToiDaMoiNgay: 6, danhSachGhe: seats } });
    if (path.endsWith('/phieu') && request.method() === 'POST') {
      const body = request.postDataJSON();
      state.holds.push(body);
      order = { ...show, maDatVe: 73, maHoaDon: 75, trangThaiPhieu: 'Đang giữ chỗ', trangThaiHoaDon: 'Chờ thanh toán',
        tongTienGoc: 80000 * body.danhSachMaGhe.length, tongThanhToan: 80000 * body.danhSachMaGhe.length,
        danhSachVe: seats.filter(seat => body.danhSachMaGhe.includes(seat.maGhe)) };
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: { ...order, soGiayConLai: 580, thoiGianHetHan: new Date(deadline).toISOString() } } });
    }
    if (/\/phieu\/73\/ghe\/\d+$/.test(path)) {
      const id = Number(path.split('/').at(-1));
      const body = request.postDataJSON();
      state.changes.push({ id, ...body });
      const chosen = order.danhSachVe.filter(seat => seat.maGhe !== id);
      if (body.giu) chosen.push(seats.find(seat => seat.maGhe === id));
      order = { ...order, danhSachVe: chosen, tongTienGoc: 80000 * chosen.length, tongThanhToan: 80000 * chosen.length };
      if (!chosen.length) return route.fulfill({ json: { maKetQua: 'DA_HUY' } });
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: { ...order, soGiayConLai: 580, thoiGianHetHan: new Date(deadline).toISOString() } } });
    }
    if (path.endsWith('/phieu/73')) return route.fulfill({ json: { ...order, soGiayConLai: Math.max(0, Math.floor((deadline - Date.now()) / 1000)), thoiGianHetHan: new Date(deadline).toISOString() } });
    if (path.endsWith('/phieu/73/huy')) {
      state.cancellations++;
      return route.fulfill(failCancel && state.cancellations === 1
        ? { status: 409, json: { message: 'Chưa thể hủy phiếu.' } } : { json: { maKetQua: 'OK' } });
    }
    if (path.endsWith('/dich-vu') && request.method() === 'POST') {
      const body = request.postDataJSON();
      state.snacks.push(body);
      order = { ...order, tongThanhToan: order.tongTienGoc + 40000, donDichVu: { maDonHang: 99, trangThai: 'Chờ thanh toán',
        tongTien: 40000, danhSachMon: [{ maSanPham: 80, tenMon: 'Coke QA', donGia: 20000, soLuong: 2 }] } };
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: order } });
    }
    if (path.endsWith('/dich-vu')) return route.fulfill({ json: { tenCumRap: show.tenCumRap, danhSachMon: [
      { maSanPham: 80, ten: 'Coke QA', loaiSanPham: 'Nước uống', donGia: 20000, soLuongCoTheBan: 2, objectKey: 'qa/coke.jpg' },
    ] } });
    return route.fulfill({ json: [] });
  });
  await page.route('https://assets.cinemax.test/**', route => route.fulfill({ contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"><rect width="100" height="150" fill="#a22"/></svg>' }));
  await page.goto('/phim/5');
  await page.locator('.movie-hour').click();
  return state;
}

test('chọn số vé, giữ đúng ghế và chọn món trong cùng trang phim trước khi thanh toán', async ({ page }) => {
  const state = await prepare(page);
  await expect(page.locator('#flow-step-2')).toBeVisible();
  await expect(page.locator('#seat-continue')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Thêm Coke QA' })).toBeDisabled();
  await expect(page).toHaveURL(/\/phim\/5\?suat=71#chon-ve$/);
  await expect(page.getByRole('heading', { name: 'Chọn loại vé' })).toBeVisible();
  await page.getByRole('button', { name: 'Tăng số lượng vé' }).click();
  await page.getByRole('button', { name: /^A1,/ }).click();
  await expect(page.locator('#step2-continue')).toBeDisabled();
  await expect.poll(() => state.holds.length).toBe(1);
  await expect(page.getByRole('button', { name: /^A1,/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^A2,/ }).click();
  await expect.poll(() => state.changes.length).toBe(1);
  await expect(page.getByRole('button', { name: /^A3,/ })).toBeDisabled();
  await expect(page.locator('#flow-step-2')).toBeVisible();
  await expect(page).toHaveURL(/\/phim\/5\?suat=71#chon-ve$/);
  expect(state.holds).toEqual([{ maSuatChieu: 71, danhSachMaGhe: [1], maThe: null, yeuCauDangNhap: false }]);
  await expect(page.locator('.booking-product-image img')).toHaveAttribute('src', 'https://assets.cinemax.test/qa/coke.jpg');
  const originalDeadline = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')).deadline);
  await page.reload();
  await expect(page.locator('#flow-step-2')).toBeVisible();
  expect(state.holds).toHaveLength(1);
  const restored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')).deadline);
  expect(restored).toBeLessThanOrEqual(originalDeadline);
  await page.getByRole('button', { name: 'Thêm Coke QA' }).click();
  await page.getByRole('button', { name: 'Thêm Coke QA' }).click();
  await expect(page.getByRole('button', { name: 'Thêm Coke QA' })).toBeDisabled();
  await page.locator('#step2-continue').click();
  await expect(page).toHaveURL(/\/thanh-toan\/73$/);
  expect(state.snacks).toEqual([{ danhSachMon: [{ maSanPham: 80, maCombo: null, soLuong: 2 }], yeuCauDangNhap: false }]);
  await expect(page.locator('#flow-step-3')).toContainText('Coke QA × 2');
});

test('chọn lại ghế phải hủy thành công, lỗi hủy vẫn giữ nguyên phiếu', async ({ page }) => {
  const state = await prepare(page, { failCancel: true });
  await page.getByRole('button', { name: /^A1,/ }).click();
  await expect(page.locator('#flow-step-2')).toBeVisible();
  await page.getByRole('button', { name: 'Chọn lại ghế', exact: true }).first().click();
  await page.getByRole('button', { name: 'Hủy phiếu và chọn lại' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa thể hủy phiếu');
  await expect(page.locator('#step2-invoice')).toContainText('HD-75');
  await page.getByRole('button', { name: 'Chọn lại ghế', exact: true }).first().click();
  await page.getByRole('button', { name: 'Hủy phiếu và chọn lại' }).click();
  await expect(page.locator('#seat-continue')).toHaveCount(0);
  await expect(page.locator('#flow-step-2')).toBeVisible();
  expect(state.cancellations).toBe(2);
  expect(state.holds).toHaveLength(1);
});


test('bấm ghế giữ ngay, bỏ chọn trả ngay và giữ nguyên thời hạn', async ({ page }) => {
  const state = await prepare(page);
  await page.getByRole('button', { name: 'Tăng số lượng vé' }).click();
  const a1 = page.getByRole('button', { name: /^A1,/ });
  const a2 = page.getByRole('button', { name: /^A2,/ });
  await a1.click();
  await expect(a1).toHaveAttribute('aria-pressed', 'true');
  expect(state.holds).toHaveLength(1);
  await expect(page.locator('#flow-step-2')).toBeVisible();
  const deadline = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')).deadline);
  await a2.click();
  await expect(a2).toHaveAttribute('aria-pressed', 'true');
  await a1.click();
  await expect(a1).toHaveAttribute('aria-pressed', 'false');
  await expect(a2).toHaveAttribute('aria-pressed', 'true');
  expect(state.holds).toHaveLength(1);
  expect(state.changes).toEqual([{ id: 2, giu: true, yeuCauDangNhap: false }, { id: 1, giu: false, yeuCauDangNhap: false }]);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')).deadline)).toBeLessThanOrEqual(deadline);
  await a2.click();
  await expect(a2).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('cinemax.booking.reference'))).toBeNull();
  await expect(page.locator('#step2-continue')).toBeDisabled();
});

test('ghế vừa bị người khác giữ không được tô đã chọn hoặc làm mất ghế đã giữ', async ({ page }) => {
  const state = await prepare(page);
  await page.getByRole('button', { name: 'Tăng số lượng vé' }).click();
  const a1 = page.getByRole('button', { name: /^A1,/ });
  const a2 = page.getByRole('button', { name: /^A2,/ });
  await a1.click();
  await expect(a1).toHaveAttribute('aria-pressed', 'true');
  await page.route('**/api/datve/phieu/73/ghe/2', route => route.fulfill({ status: 409,
    json: { maKetQua: 'GHE_DA_CO_NGUOI', cacGheTrung: ['A2'], message: 'Ghế vừa được người khác giữ.' } }));
  await a2.click();
  await expect(page.getByRole('alert')).toContainText('Ghế vừa được người khác giữ');
  await expect(a1).toHaveAttribute('aria-pressed', 'true');
  await expect(a2).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#step2-continue')).toBeDisabled();
  expect(state.holds).toHaveLength(1);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
  test(`thanh đơn cố định, cập nhật món và không tràn ngang tại ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await prepare(page);
    await expect(page.locator('#flow-step-2')).toBeVisible();
    await page.getByRole('button', { name: /^A1,/ }).click();
    await page.getByRole('button', { name: 'Thêm Coke QA' }).click();
    const dock = page.getByRole('complementary', { name: 'Thông tin đặt vé' });
    await expect(dock).toContainText('1 Coke QA');
    await expect(dock).toContainText('100.000');
    await expect(dock.getByRole('timer')).toHaveText(/^\d{2}:\d{2}$/);
    await expect(dock.getByRole('button', { name: 'Đặt vé', exact: true })).toBeEnabled();
    await page.evaluate(() => globalThis.scrollTo(0, globalThis.document.documentElement.scrollHeight));
    const box = await dock.boundingBox();
    expect(Math.abs(box.y + box.height - viewport.height)).toBeLessThanOrEqual(1);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.width).toBeLessThanOrEqual(viewport.width);
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await expect(page.locator('#seat-continue')).toHaveCount(0);
  });
}

import { test, expect } from '@playwright/test';

test('mất API không cho chọn suất mẫu hoặc xuất vé trong luồng thật', async ({ page }) => {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/');
  await expect(page.locator('.movie-card')).toHaveCount(0);
  await expect(page.getByRole('alert').filter({ hasText: 'Không thể tải danh sách suất chiếu' })).toBeVisible();
  await page.goto('/phim/5');
  await expect(page.locator('#movie-detail-runs')).toContainText('Chưa có suất mở bán từ hệ thống');
  await expect(page.locator('#movie-detail-runs .movie-hour')).toHaveCount(0);
  await expect(page.locator('#issued-title')).toBeHidden();
});

const paid = {
  maDatVe: 15, maHoaDon: 51, kenhDat: 'Online', trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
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
      if (!member && url.pathname.endsWith('/phieu/15/tra-cuu-ve')) {
        expect(route.request().postDataJSON()).toEqual({ dienThoai: '0931234567' });
        return route.fulfill({ json: paid });
      }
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
      await page.getByRole('link', { name: /HD-51/ }).click();
    } else {
      await page.locator('#nav-guest-lookup').click();
      await page.locator('#live-guest-ticket [name=booking]').fill('DV-15');
      await page.locator('#live-guest-ticket [name=phone]').fill('0931234567');
      await page.getByRole('button', { name: 'Xem vé của phiên này' }).click();
    }
    await expect(page.locator('#issued-title')).toBeVisible();
    await expect(page.locator('#step4-ticket-codes')).toContainText('VE-21');
    await expect(page.locator('#step4-transaction')).toHaveText('GD-15');
  });
}

async function openCheckout(page, { member = false, onSave } = {}) {
  const show = {
    maPhim: 15, maSuatChieu: 71, maCumRap: 1, tenPhim: 'Phi Vụ Động Trời 2', tenCumRap: 'CineMax QA',
    thanhPho: 'TP.HCM', tenPhong: 'P1', loaiPhong: '2D', giaVeCoBan: 80000,
    thoiGianBatDau: '2030-05-20T18:00:00', soGheTrong: 1, tongSoGhe: 1,
  };
  const booking = {
    maDatVe: 73, maKhachHang: member ? 74 : null, maHoaDon: 75, maSuatChieu: 71,
    soGiayConLai: 580, thoiGianHetHan: new Date(Date.now() + 580000).toISOString(),
    tongTienGoc: 80000, tongThanhToan: 80000, trangThaiPhieu: 'Đang giữ chỗ', trangThaiHoaDon: 'Chờ thanh toán',
  };
  const saves = [];
  const payments = [];
  const holds = [];
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/khach-hang/me')) {
      return route.fulfill(member ? { json: { maKhachHang: 74, hoTen: 'Thành viên QA' } } : { status: 401 });
    }
    if (path.endsWith('/the-uu-dai')) return route.fulfill({ json: [] });
    if (path.endsWith('/phim')) return route.fulfill({ json: [{ maPhim: 15, tenPhim: show.tenPhim, thoiLuong: 90 }] });
    if (path.endsWith('/suat-chieu')) return route.fulfill({ json: [show] });
    if (path.endsWith('/so-do-ghe')) return route.fulfill({ json: {
      ...show, dangMoBan: true, veToiDaMoiNgay: 6, thoiGianGiuGhePhut: 10,
      danhSachGhe: [{ maGhe: 72, maGheHienThi: 'A1', loaiGhe: 'Thường', hang: 'A', cot: 1, giaGhe: 80000, trangThaiGhe: 0 }],
    } });
    if (path.endsWith('/phieu')) {
      holds.push(route.request().postDataJSON());
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: booking } });
    }
    if (path.endsWith('/phieu/73/khach-vang-lai')) {
      const data = route.request().postDataJSON();
      saves.push(data);
      const override = await onSave?.(saves.length);
      if (override) return route.fulfill(override);
      return route.fulfill({ json: { maKetQua: 'OK', phieuDat: {
        ...booking, maKhachHang: 76, tenKhachHang: data.hoTenKhachVangLai, dienThoai: data.dienThoaiKhachVangLai,
      } } });
    }
    if (path.endsWith('/thanh-toan')) payments.push(route.request().postDataJSON());
    return route.fulfill({ json: { danhSachMon: [] } });
  });

  await page.goto('/');
  if (member) await expect(page.locator('#user-logged-view')).toBeVisible();
  await page.getByRole('link', { name: 'Xem Phi Vụ Động Trời 2', exact: true }).click();
  await page.locator('#movie-detail-runs .movie-hour').click();
  await page.getByRole('button', { name: /^A1,/ }).click();
  await expect(page.locator('#guest-name')).toBeHidden();
  await expect(page.locator('#step2-invoice')).toContainText('HD-75');
  expect(holds).toEqual([{ maSuatChieu: 71, danhSachMaGhe: [72], maThe: null, yeuCauDangNhap: member }]);
  await expect(page.locator('#step2-continue')).toHaveText('Đặt vé');
  await page.locator('#step2-continue').click();
  await expect(page.locator('#flow-step-3')).toBeVisible();
  return { saves, payments };
}

test('Bước 3 lưu khách trước khi chọn phương thức, sửa phải lưu lại, trả tại quầy chỉ hiện mã chờ', async ({ page }) => {
  const { saves, payments } = await openCheckout(page);
  const submit = page.locator('#booking-submit');
  const method = page.locator('#booking-payment');
  await expect(submit).toBeDisabled();
  await expect(method).toBeDisabled();
  await page.locator('#guest-save').click();
  await expect(page.locator('#guest-name')).toBeFocused();
  expect(saves).toHaveLength(0);
  await page.locator('#guest-name').fill('  Khách QA  ');
  await page.locator('#guest-phone').fill('0908111223');
  await page.locator('#guest-save').click();
  await expect(page.locator('#guest-saved-phone')).toHaveText('0908111223');
  expect(saves).toEqual([{ hoTenKhachVangLai: 'Khách QA', dienThoaiKhachVangLai: '0908111223', emailKhachVangLai: null }]);
  await expect(submit).toBeEnabled();
  await expect(page.locator('#payment-demo-panel')).toBeHidden();
  await page.locator('#payment-back').click();
  await page.locator('#step2-continue').click();
  await expect(page.locator('#guest-saved-phone')).toHaveText('0908111223');
  await page.locator('#guest-edit').click();
  await expect(submit).toBeDisabled();
  await expect(method).toBeDisabled();
  await page.locator('#guest-phone').fill('0908111224');
  await page.locator('#guest-save').click();
  await expect(page.locator('#guest-saved-phone')).toHaveText('0908111224');
  await method.selectOption('counter');
  await submit.click();
  await expect(page.locator('#payment-hold-code')).toHaveText('PD-73');
  await expect(page.locator('#payment-hold-invoice')).toHaveText('HD-75');
  await expect(page.locator('#payment-demo-confirm')).toBeHidden();
  await expect(page.locator('#guest-edit')).toBeDisabled();
  expect(saves).toHaveLength(2);
  expect(payments).toHaveLength(0);
});

test('đang lưu, lỗi và phản hồi sai phiếu đều khóa thanh toán, lưu lại thành công mới mở', async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { saves, payments } = await openCheckout(page, { onSave: async attempt => {
    if (attempt === 1) {
      await pending;
      return { status: 409, json: { message: 'Email đã được dùng.' } };
    }
    if (attempt === 2) return { json: { maKetQua: 'OK', phieuDat: { maDatVe: 999, maKhachHang: 74 } } };
  } });
  const save = page.locator('#guest-save');
  const submit = page.locator('#booking-submit');
  await page.locator('#guest-name').fill('Khách QA');
  await page.locator('#guest-phone').fill('0908111223');
  await page.locator('#guest-email').fill('qa@example.com');
  await save.click();
  await expect(save).toBeDisabled();
  await expect(submit).toBeDisabled();
  release();
  await expect(page.locator('#guest-save-error')).toHaveText('Email đã được dùng.');
  await expect(submit).toBeDisabled();
  await page.locator('#guest-email').fill('');
  await save.click();
  await expect(page.locator('#guest-save-error')).toContainText('Chưa xác nhận');
  await expect(submit).toBeDisabled();
  await save.click();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.locator('#payment-demo-confirm')).toBeVisible();
  expect(saves).toHaveLength(3);
  expect(payments).toHaveLength(0);
});

test('phản hồi lưu khách đến sau hạn không mở lại thanh toán', async ({ page }) => {
  await page.clock.install();
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const { payments } = await openCheckout(page, { onSave: () => pending });
  await page.locator('#guest-name').fill('Khách QA');
  await page.locator('#guest-phone').fill('0908111223');
  const request = page.waitForRequest('**/phieu/73/khach-vang-lai');
  await page.locator('#guest-save').click();
  await request;
  await page.clock.fastForward(600000);
  await expect(page.locator('#checkout-reselect')).toBeVisible();
  release();
  await expect(page.locator('#guest-save')).toHaveText('Lưu thông tin');
  await expect(page.locator('#booking-payment')).toBeDisabled();
  await expect(page.locator('#booking-submit')).toBeHidden();
  await expect(page.locator('#guest-contact-saved')).toBeHidden();
  expect(payments).toHaveLength(0);
});

test('thành viên dùng thông tin tài khoản, không gọi API lưu khách vãng lai', async ({ page }) => {
  const { saves } = await openCheckout(page, { member: true });
  await expect(page.locator('#guest-save')).toBeHidden();
  await expect(page.locator('#member-contact-box')).toContainText('Thành viên QA');
  await expect(page.locator('#booking-payment')).toBeEnabled();
  await page.locator('#booking-submit').click();
  await expect(page.locator('#payment-demo-confirm')).toBeVisible();
  expect(saves).toHaveLength(0);
});

test('chờ đối soát khóa thu, hủy và chỉ kiểm tra lại qua GET đến khi có vé', async ({ page }) => {
  await openCheckout(page, { member:true });
  let charges = 0;
  await page.route('**/phieu/73/thanh-toan', route => {
    charges++;
    return route.fulfill({ status:409, json:{ maKetQua:'THU_LAI', choDoiSoat:true } });
  });
  await page.route('**/phieu/73?yeuCauDangNhap=true', route => {
    expect(route.request().method()).toBe('GET');
    return route.fulfill({ json:{ ...paid, maDatVe:73, maHoaDon:75 } });
  });
  await page.locator('#booking-submit').click();
  await page.locator('#payment-demo-confirm').click();
  await expect(page.locator('#payment-status')).toContainText('Không thanh toán thêm');
  await expect(page.locator('#step3-total-label')).toHaveText('Cổng đã thu');
  await expect(page.locator('#payment-demo-confirm')).toBeHidden();
  await expect(page.locator('#payment-cancel-btn')).toBeHidden();
  await expect(page.locator('#booking-submit')).toBeHidden();
  await expect(page.locator('#booking-payment')).toBeDisabled();
  await page.locator('#check-receipt').click();
  await expect(page.locator('#issued-title')).toBeVisible();
  expect(charges).toBe(1);
});

test('mở trực tiếp phiếu giữ chỗ bằng cookie và giữ nguyên hạn khi back, forward, refresh', async ({ page }) => {
  const deadline = new Date(Date.now() + 9 * 60_000).toISOString();
  const booking = {
    maDatVe: 73, maHoaDon: 75, maSuatChieu: 71, tenPhim: 'Phim QA', tenCumRap: 'Rạp QA',
    soGiayConLai: 540, thoiGianHetHan: deadline, tongTienGoc: 80000, tongThanhToan: 80000,
    trangThaiPhieu: 'Đang giữ chỗ', trangThaiHoaDon: 'Chờ thanh toán',
  };
  let reads = 0;
  let mutations = 0;
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') mutations++;
    if (url.pathname.endsWith('/me')) return route.fulfill({ status: 401 });
    if (url.pathname.endsWith('/phieu/73')) {
      reads++;
      expect(url.searchParams.get('yeuCauDangNhap')).toBe('false');
      return route.fulfill({ json: booking });
    }
    if (url.pathname.endsWith('/so-do-ghe')) return route.fulfill({ json: { ...booking, dangMoBan: true, danhSachGhe: [] } });
    if (url.pathname.endsWith('/dich-vu')) return route.fulfill({ json: { danhSachMon: [] } });
    return route.fulfill({ json: [] });
  });
  await page.goto('/thanh-toan/73');
  await expect(page.locator('#step3-invoice')).toHaveText('HD-75');
  const original = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')));
  expect(original.id).toBe(73);
  await page.locator('#payment-back').click();
  await expect(page.locator('#step2-invoice')).toHaveText('HD-75');
  await page.goBack();
  await expect(page.locator('#step3-invoice')).toHaveText('HD-75');
  await page.goForward();
  await expect(page.locator('#step2-invoice')).toHaveText('HD-75');
  await page.reload();
  await expect(page.locator('#step2-invoice')).toHaveText('HD-75');
  const restored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('cinemax.booking.reference')));
  expect(restored.deadline).toBe(original.deadline);
  expect(reads).toBe(2);
  expect(mutations).toBe(0);
});

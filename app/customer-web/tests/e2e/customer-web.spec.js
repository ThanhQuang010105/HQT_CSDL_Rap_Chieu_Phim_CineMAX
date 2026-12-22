import { expect, test } from '@playwright/test';

async function trang(page, api) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.slice(5);
    const result = await api(path, req);
    return route.fulfill(result ?? (path.endsWith('/me') ? { status: 401 } : { json: [] }));
  });
  await page.goto('/');
  return errors;
}

for (const path of ['/', '/dang-nhap', '/phim/1']) {
  test('đăng nhập từ ' + path + ' không tự mở hồ sơ, vẫn mở hồ sơ được qua menu', async ({ page }) => {
    let loggedIn = false;
    const customer = { maKhachHang: 2, hoTen: 'Khách QA', tenDangNhap: 'khach.qa', dienThoai: '0908111223', email: 'qa@example.com' };
    await trang(page, (apiPath, request) => {
      if (apiPath.endsWith('/me')) return loggedIn ? { json: customer } : { status: 401 };
      if (apiPath.endsWith('/login')) {
        expect(request.postDataJSON()).toEqual({ tenDangNhap: 'khach.qa', matKhau: 'CineMax@123' });
        loggedIn = true;
        return { json: customer };
      }
      if (apiPath === 'datve/phim') return { json: [{ maPhim: 1, tenPhim: 'Phim QA', thoiLuong: 100 }] };
    });
    if (path !== '/') await page.goto(path);
    if (path !== '/dang-nhap') {
      await page.locator('#account-trigger').click();
      await page.getByRole('button', { name: 'Đăng nhập tài khoản' }).click();
    }
    const dialog = page.getByRole('dialog');
    await dialog.locator('[name=username]').fill('khach.qa');
    await dialog.locator('[name=password]').fill('CineMax@123');
    await dialog.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(path === '/phim/1' ? /\/phim\/1$/ : /\/$/);
    await expect(page.getByRole('heading', { name: 'Hồ sơ khách hàng' })).toHaveCount(0);
    await page.locator('#account-trigger').click();
    await page.locator('.account-dropdown').getByRole('link', { name: 'Thông tin cá nhân' }).click();
    await expect(page.getByRole('heading', { name: 'Hồ sơ khách hàng' })).toBeVisible();
  });
}

test('vé của tôi hiển thị thẻ vé, tìm theo mã và không tràn trên desktop/tablet/mobile', async ({ page }, testInfo) => {
  const tickets = [{ maDatVe: 15, maHoaDon: 51, tenPhim: 'Bí Kíp Luyện Cướp: Hành Trình Khám Phá Những Miền Đất Chưa Từng Được Biết Đến', thoiGianBatDau: '2030-12-20T18:30:00' },
    { maDatVe: 16, maHoaDon: 52, tenPhim: 'Thế Giới Phép Thuật', thoiGianBatDau: '2030-12-21T20:00:00' }];
  await trang(page, path => {
    if (path.endsWith('/me')) return { json: { maKhachHang: 2, hoTen: 'Khách QA' } };
    if (path.endsWith('/ve-da-xuat')) return { json: tickets };
  });
  await page.goto('/ve-cua-toi');
  await expect(page.locator('.history-ticket')).toHaveCount(2);
  await expect(page.locator('.history-results-count')).toHaveText('2 phiếu');
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('ticket-history-' + width + '.png'), fullPage: true });
  }
  const search = page.getByRole('searchbox', { name: 'Tìm vé' });
  await search.fill('DV-16');
  await expect(page.locator('.history-ticket')).toHaveCount(1);
  await expect(page.locator('.history-ticket')).toContainText('HD-52');
  await search.fill('HD-51');
  await expect(page.locator('.history-ticket')).toHaveCount(1);
  await expect(page.locator('.history-ticket')).toHaveAttribute('href', '/ve/15');
  await search.fill('Không tồn tại');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy vé phù hợp' })).toBeVisible();
  await page.getByRole('button', { name: 'Xóa tìm kiếm' }).click();
  await expect(page.locator('.history-ticket')).toHaveCount(2);
});

test('vé của tôi phân biệt lỗi tải với giỏ vé trống và cho thử lại', async ({ page }) => {
  let fail = true;
  await trang(page, path => {
    if (path.endsWith('/me')) return { json: { maKhachHang: 2, hoTen: 'Khách QA' } };
    if (path.endsWith('/ve-da-xuat')) return fail ? { status: 503 } : { json: [] };
  });
  await page.goto('/ve-cua-toi');
  await expect(page.getByRole('alert')).toContainText('Không tải được danh sách vé');
  await expect(page.getByRole('heading', { name: 'Bạn chưa có vé nào' })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('heading', { name: 'Bạn chưa có vé nào' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Khám phá phim' })).toHaveAttribute('href', '/');
  await expect(page.locator('#member-late-refunds')).toContainText('Chưa có giao dịch trễ được tiếp nhận hoàn');
});

test('tải lại danh mục, phim trùng tên chỉ mở đúng suất, không phát trailer không an toàn', async ({ page }) => {
  const films = [
    { maPhim: 1, tenPhim: 'Cùng tên', thoiLuong: 93, theLoai: 'Hài', moTa: 'Phim một', linkTrailer: 'javascript:void(0)' },
    { maPhim: 2, tenPhim: 'Cùng tên', thoiLuong: 95, theLoai: 'Tình cảm', moTa: 'Phim hai', objectKey: 'phim/abc.png' },
  ];
  let fail = true;
  await page.route('https://assets.cinemax.test/**', route => route.fulfill({ contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150"></svg>' }));
  const errors = await trang(page, path => {
    if (path === 'datve/phim') return fail ? { status:503 } : { json: films };
    if (path === 'datve/suat-chieu') return { json: [{
      maPhim: 2, tenPhim: 'Cùng tên', maSuatChieu: 3, thoiGianBatDau: '2030-01-01T18:00:00',
      maCumRap: 5, tenCumRap: 'CineMax QA', tenPhong: 'P1', thanhPho: 'HCM', soGheTrong: 10,
    }] };
  });
  await expect(page.locator('#catalog-status')).toContainText('Không tải');
  fail = false;
  await page.locator('#catalog-status button').click();
  const cards = page.locator('.movie-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(1).locator('img')).toHaveAttribute('src', 'https://assets.cinemax.test/phim/abc.png');
  await cards.first().locator('a.movie-art').click();
  await expect(page.locator('#movie-synopsis-text')).toContainText('Phim một');
  await page.getByRole('button', { name:'Xem Trailer' }).click();
  await expect(page.locator('.customer-toast')).toContainText('chưa có trailer');
  await expect(page.locator('iframe,video')).toHaveCount(0);
  await expect(page.locator('.movie-detail-poster.missing-poster')).toBeVisible();
  await expect(page.locator('.movie-hour')).toHaveCount(0);
  await page.goBack();
  await page.locator('#home-movie-search').fill('Không có');
  await page.locator('#home-movie-search').press('Enter');
  await expect(page.getByText('Không tìm thấy phim', { exact:true })).toBeVisible();
  await page.locator('#home-movie-search').fill('Cùng tên');
  await page.locator('#home-movie-search').press('Enter');
  await expect(page.locator('.catalog-filters')).toHaveCount(0);
  await expect(page.locator('.movie-card:visible')).toHaveCount(2);
  await cards.last().locator('a.movie-art').click();
  await expect(page.locator('#movie-synopsis-text')).toContainText('Phim hai');
  await expect(page.locator('.movie-hour')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('xem món theo rạp, chọn số lượng theo tồn kho và cho tiếp tục thanh toán', async ({ page }) => {
  const writes = [];
  const errors = await trang(page, (path, req) => {
    if (req.method() !== 'GET') writes.push(path);
    if (path === 'datve/mon-rieng/rap') return { json: [{ maCumRap: 7, tenCumRap: 'Rạp QA' }] };
    if (path.endsWith('/rap/7')) return { json: { choPhepDat: true, danhSachMon: [
      { maCombo:1, ten:'Combo QA', soLuongCoTheBan:1, donGia: 75000, thanhPhan: [{ maSanPham:3, soLuongTon:2, soLuongCan:2, tenSanPham:'Nước' }] },
      { maSanPham:3, ten:'Nước', soLuongCoTheBan:2, donGia: 20000, thanhPhan:[] },
    ] } };
  });
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Đặt bắp nước' }).click();
  await page.locator('#rap-nhan-mon').click();
  await page.getByRole('option', { name: 'Rạp QA', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm Combo QA' }).click();
  await expect(page.getByRole('button', { name: 'Thêm Combo QA' })).toBeDisabled();
  await expect(page.locator('.standalone-subtotal')).toContainText('75.000');
  await expect(page.getByRole('button', { name: 'Thêm Nước' })).toBeDisabled();
  await page.getByRole('button', { name: 'Bớt Combo QA' }).click();
  await page.getByRole('button', { name: 'Thêm Nước' }).click();
  await expect(page.getByRole('button', { name: 'Thêm Combo QA' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Thanh toán', exact: true })).toBeEnabled();
  await page.locator('#rap-nhan-mon').click();
  await page.getByRole('option', { name: 'Chọn rạp', exact: true }).click();
  await expect(page.locator('.mon-rieng article')).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test('đăng ký, xác nhận mật khẩu và tra hoàn chỉ hiển thị kết quả của yêu cầu hiện tại', async ({ page }) => {
  const writes = [];
  const errors = await trang(page, (path, req) => {
    if (req.method() === 'POST') writes.push(path);
    if (path.endsWith('otp')) return { json: { message: 'Kiểm tra email' } };
    if (path.endsWith('dang-ky')) {
      expect(req.postDataJSON().maDatVe).toBe(7);
      return { status: 204 };
    }
    if (path === 'datve/hoan-tre/13') return { json: [{ maDatVe:13, maGiaoDich:'GD-13', trangThai:'Chờ duyệt', soTienDaThu:150000, phuongThuc:'QR' }] };
  });
  await page.locator('#account-trigger').click();
  await page.locator('.account-signin').click();
  await page.getByRole('link', {name:'Đăng ký', exact:true}).click();
  const form = page.locator('.ho-so-khach');
  const data = { hoTen: 'QA', tenDangNhap:'qa.1', dienThoai:'0912345678', email:'qa@example.test',
    maDatVe:'PD-7', matKhau:'test-input', xacNhan:'test-wrong', otp:'123456' };
  for (const [key, value] of Object.entries(data)) await form.locator('[name="' + key + '"]').fill(value);
  await form.locator('.otp-group button').click();
  await expect(form).toContainText('Kiểm tra email');
  await expect(form.locator('.otp-group button')).toBeDisabled();
  await expect(form.locator('.otp-group button')).toContainText('Gửi lại sau');
  await form.locator('button.btn-primary').click();
  await expect(form).toContainText('chưa trùng khớp');
  await form.locator('[name=xacNhan]').fill(data.matKhau);
  await form.locator('button.btn-primary').click();
  await expect(page.locator('[name=password]')).toHaveValue('');
  await page.getByRole('button', {name:'Đóng hộp thoại'}).click();
  await page.locator('#account-trigger').click();
  await page.locator('#nav-guest-lookup').click();
  const refund = page.locator('form.hoan-tre');
  await refund.locator('[name=phieu]').fill('PD-13');
  await refund.locator('[name=sdt]').fill(data.dienThoai);
  await refund.locator('button').click();
  await expect(refund).toContainText('Chờ duyệt');
  await refund.locator('[name=phieu]').fill('14');
  await expect(refund).not.toContainText('GD-13');
  expect(writes).toEqual(['auth/khach-hang/otp', 'auth/khach-hang/dang-ky', 'datve/hoan-tre/13']);
  expect(errors).toEqual([]);
});

test('hồ sơ đồng bộ giao diện trên desktop/tablet/mobile và vẫn lưu bằng mật khẩu hiện tại', async ({ page }, testInfo) => {
  const me = { maKhachHang: 19, tenDangNhap: 'kh.qa', hoTen: 'Khách hàng thử nghiệm', dienThoai: '0902345678', email: 'qa@example.test' };
  let loggedIn = true;
  const saves = [];
  await trang(page, (path, request) => {
    if (path.endsWith('/me')) return loggedIn ? { json: me } : { status: 401 };
    if (path === 'auth/khach-hang/ho-so') {
      expect(request.method()).toBe('PUT');
      saves.push(request.postDataJSON());
      loggedIn = false;
      return { status: 204 };
    }
  });
  await page.goto('/ho-so');
  const form = page.locator('.ho-so-khach');
  await expect(form.locator('[name=hoTen]')).toHaveValue(me.hoTen);
  await expect(page.locator('.profile-username')).toContainText(me.tenDangNhap);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await expect(page.getByRole('button', { name: 'Lưu thay đổi' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('profile-' + width + '.png'), fullPage: true });
  }
  await form.locator('[name=hoTen]').fill('Khách QA đã cập nhật');
  await form.locator('[name=matKhau]').fill('CineMax@123');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.locator('[name=username]')).toBeVisible();
  expect(saves).toEqual([{ maKhachHang: 19, hoTen: 'Khách QA đã cập nhật', dienThoai: me.dienThoai, email: me.email, matKhau: 'CineMax@123' }]);
});

test('hồ sơ thành viên dùng đúng phiên, đổi email đòi mã và dữ liệu riêng được xóa khi đăng xuất', async ({ page }) => {
  const me = { maKhachHang: 19, tenDangNhap: 'kh.qa', hoTen: 'Khách QA', dienThoai: '0902345678', email:'old@example.test' };
  const calls = [];
  const errors = await trang(page, (path, req) => {
    if (path.endsWith('/me')) return { json: me };
    if (path === 'datve/hoan-tre') return { json: [{ maDatVe:19, maGiaoDich:'GD-member', soTienDaThu:90000, trangThai:'Chờ cổng xác nhận', phuongThuc:'QR' }] };
    if (req.method() !== 'GET') {
      calls.push([path, req.method(), req.postDataJSON().maKhachHang]);
      return { status: 204 };
    }
  });
  await expect(page.locator('#user-logged-view')).toBeVisible();
  await page.locator('#account-trigger').click();
  await page.locator('#nav-mytickets').click();
  await expect(page.locator('#member-late-refunds')).toContainText('Chờ cổng xác nhận');
  await page.locator('#account-trigger').click();
  await page.locator('.account-dropdown').getByRole('link', { name:'Thông tin cá nhân' }).click();
  const form = page.locator('.ho-so-khach');
  await expect(form.locator('[name=hoTen]')).toHaveValue(me.hoTen);
  await expect(form.locator('[name=otp]')).toBeHidden();
  await form.locator('[name=email]').fill('new@example.test');
  await expect(form.locator('[name=otp]')).toBeVisible();
  await form.locator('[name=matKhau]').fill('test-input');
  await page.getByRole('link', { name:'Đổi mật khẩu' }).click();
  await expect(form.locator('[name=matKhau]')).toHaveCount(0);
  await expect(form.locator('[name=matKhauCu]')).toHaveValue('');
  await form.locator('[name=matKhauCu]').fill('test-input');
  await form.locator('[name=matKhauMoi]').fill('test-new');
  await form.locator('[name=xacNhan]').fill('test-new');
  await form.locator('button.btn-primary').click();
  await expect(page.locator('[name=username]')).toBeVisible();
  await expect(page.locator('#member-late-refunds')).toHaveCount(0);
  await expect(page.getByText('GD-member')).toHaveCount(0);
  expect(calls).toEqual([['auth/khach-hang/doi-mat-khau', 'POST', 19]]);
  expect(errors).toEqual([]);
});

test('quên mật khẩu gửi mã, báo lỗi tại chỗ rồi gửi lại được khi sửa mã', async ({ page }) => {
  const errors = await trang(page, (path, req) => {
    if (path.endsWith('/otp')) return { json: { message:'Kiểm tra email' } };
    if (path.endsWith('/quen-mat-khau')) return req.postDataJSON().otp === '012345'
      ? { status:204 } : { status:400, json:{ message:'Mã chưa đúng' } };
  });
  await page.locator('#account-trigger').click();
  await page.locator('.account-signin').click();
  await page.getByRole('link', { name:'Quên mật khẩu?' }).click();
  const form = page.locator('.ho-so-khach');
  await form.locator('[name=email]').fill('test@example.test');
  await form.locator('.otp-group button').click();
  await expect(form).toContainText('Kiểm tra email');
  await form.locator('[name=otp]').fill('123456');
  await form.locator('[name=matKhauMoi]').fill('test-new');
  await form.locator('[name=xacNhan]').fill('test-new');
  await form.locator('button.btn-primary').click();
  await expect(form).toContainText('Mã chưa đúng');
  await form.locator('[name=otp]').fill('012345');
  await form.locator('button.btn-primary').click();
  await expect(page.locator('[name=password]')).toHaveValue('');
  expect(errors).toEqual([]);
});

const hold = {
  maDatVe:7, maHoaDon:17, maKhachHang:2, maSuatChieu:3, trangThaiPhieu:'Đang giữ chỗ', trangThaiHoaDon:'Chờ thanh toán',
  tenPhim:'Phim thử', tenCumRap:'Rạp QA', tenPhong:'P2', loaiPhong:'2D', thoiGianBatDau:'2030-10-01T12:00:00',
  soGiayConLai:230, thoiGianHetHan:'2030-10-01T10:00:00', tongThanhToan:93000,
  danhSachVe:[{ maVe: 20, giaVeApDung:80000, tienThucTra:70000, maGheHienThi:'B5', trangThai:'Chưa xuất' }],
  donDichVu:{ maDonHang:2, tongTien:23000, trangThai:'Chờ thanh toán', danhSachMon:[{ maSanPham:5, soLuong:1, tenMon:'Trà', donGia:23000 }] },
};

test('giỏ hàng hiển thị tiền vàng, thẻ phiếu và thao tác không tràn trên desktop/tablet/mobile', async ({ page }, testInfo) => {
  await trang(page, path => {
    if (path.endsWith('/me')) return { json: { maKhachHang: 2, hoTen: 'Khách QA' } };
    if (path.endsWith('/dang-giu')) return { json: [7] };
    if (path.endsWith('/7')) return { json: { ...hold, tongThanhToan: 443000, tenPhim: 'Bí Kíp Luyện Cướp: Hành Trình Khám Phá Những Miền Đất Chưa Từng Được Biết Đến',
      danhSachVe: Array.from({ length: 6 }, (_, index) => ({ ...hold.danhSachVe[0], maVe: 20 + index, maGheHienThi: 'B' + (index + 1) })),
    } };
  });
  await page.goto('/gio-hang');
  await expect(page.locator('.cart-seat')).toHaveCount(6);
  await expect(page.locator('.cart-food')).toContainText('1 × Trà');
  await expect(page.locator('.cart-ticket-total > strong')).toContainText('443.000');
  const yellow = await page.locator('.main-nav .quick-trigger').evaluate(node => globalThis.getComputedStyle(node).backgroundColor);
  await expect(page.locator('.cart-ticket-total > strong')).toHaveCSS('color', yellow);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
    await expect(page.getByRole('button', { name: 'Tiếp tục thanh toán', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kiểm tra trạng thái', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hủy giữ chỗ', exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('cart-' + width + '.png'), fullPage: true });
  }
});

test('tải lại giỏ nhiều phiếu, tiếp tục đúng hóa đơn và món, không lập lại hay gia hạn', async ({ page }) => {
  const writes = [];
  const errors = await trang(page, (path, req) => {
    if (req.method() !== 'GET') writes.push(path);
    if (path.endsWith('/me')) return { json: { maKhachHang:2, hoTen:'QA' } };
    if (path.endsWith('dang-giu')) return { json:[7, 9] };
    if (path.endsWith('/7')) return { json:hold };
    if (path.endsWith('/9')) return { json:{ ...hold, maDatVe:9, maHoaDon:19, choDoiSoat:true } };
  });
  await page.reload();
  await expect(page.locator('#user-logged-view')).toBeVisible();
  await page.locator('#account-trigger').click();
  await page.locator('#nav-cart').click();
  const cards = page.locator('#other-holds article');
  await expect(cards).toHaveCount(2);
  await expect(cards.last()).toContainText('Không thanh toán thêm');
  await expect(cards.last().getByRole('button')).toHaveCount(1);
  await expect(cards.last().getByRole('button', {name:'Kiểm tra trạng thái'})).toBeVisible();
  await cards.first().getByText('Tiếp tục thanh toán').click();
  await expect(page.locator('#step3-invoice')).toHaveText('HD-17');
  await expect(page.locator('.checkout-seats')).toContainText('B5');
  await expect(page.locator('.checkout-food')).toContainText('Trà');
  await expect(page.locator('.checkout-ticket .total-price')).toContainText('93.000');
  await expect(page.locator('#countdown')).toHaveText(/^03:/);
  await expect(page.locator('#booking-submit')).toBeEnabled();
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test('giỏ mở 9 phút rồi tiếp tục phiếu khác chỉ còn 1 phút theo máy chủ', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-10-01T09:50:00+07:00') });
  let seconds = 600;
  const reads = [];
  const errors = await trang(page, (path, request) => {
    if (path.endsWith('/me')) return { json: { maKhachHang: 2, hoTen: 'QA' } };
    if (path.endsWith('/dang-giu')) return { json: [7, 9] };
    if (path === 'datve/phieu/9') return { json: { ...hold, maDatVe: 9, maHoaDon: 19, soGiayConLai: 600 } };
    if (path === 'datve/phieu/7') {
      reads.push([request.method(), new URL(request.url()).searchParams.get('yeuCauDangNhap')]);
      return { json: { ...hold, soGiayConLai: seconds } };
    }
  });
  await page.evaluate(() => sessionStorage.setItem('cinemax.booking.reference',
    JSON.stringify({ id: 9, owner: 2, deadline: Date.now() + 600000 })));
  await page.goto('/gio-hang');
  const card = page.locator('#other-holds article').filter({ hasText: 'PD-7' });
  await expect(card).toBeVisible();
  await page.clock.fastForward(9 * 60_000);
  seconds = 60;
  await card.getByRole('button', { name: 'Tiếp tục thanh toán' }).click();
  await expect(page.locator('#step3-invoice')).toHaveText('HD-17');
  await expect(page.locator('#countdown')).toHaveText(/^(01:00|00:5[5-9])$/);
  expect(reads).toEqual([['GET', 'true'], ['GET', 'true']]);
  expect(errors).toEqual([]);
});

for (const [label, change, message] of [
  ['hết thời gian giữ ghế', { soGiayConLai: 0 }, 'Giỏ hàng đang trống.'],
  ['đang chờ đối soát', { choDoiSoat: true }, 'Không thanh toán thêm'],
]) {
  test('giỏ chặn tiếp tục và tải lại khi phiếu ' + label, async ({ page }) => {
    let current = hold;
    const errors = await trang(page, path => {
      if (path.endsWith('/me')) return { json: { maKhachHang: 2, hoTen: 'QA' } };
      if (path.endsWith('/dang-giu')) return { json: [7] };
      if (path === 'datve/phieu/7') return { json: current };
    });
    await page.goto('/gio-hang');
    const resume = page.getByRole('button', { name: 'Tiếp tục thanh toán' });
    await expect(resume).toBeVisible();
    current = { ...hold, ...change };
    await resume.click();
    await expect(page.getByText(message)).toBeVisible();
    await expect(resume).toHaveCount(0);
    await expect(page).toHaveURL(/\/gio-hang$/);
    expect(errors).toEqual([]);
  });
}

test('giỏ không dùng phiếu cũ nếu đọc lại lỗi hoặc sai chủ phiếu, cho phép thử lại', async ({ page }) => {
  let response = { json: hold };
  const errors = await trang(page, path => {
    if (path.endsWith('/me')) return { json: { maKhachHang: 2, hoTen: 'QA' } };
    if (path.endsWith('/dang-giu')) return { json: [7] };
    if (path === 'datve/phieu/7') return response;
  });
  await page.goto('/gio-hang');
  const resume = page.getByRole('button', { name: 'Tiếp tục thanh toán' });
  await expect(resume).toBeVisible();
  response = { status: 503, json: { message: 'Không thể tải phiếu.' } };
  await resume.click();
  await expect(page.getByRole('alert')).toContainText('Không thể tải phiếu.');
  response = { json: { ...hold, maKhachHang: 3 } };
  await resume.click();
  await expect(page.getByRole('alert')).toContainText('không khớp');
  await expect(page).toHaveURL(/\/gio-hang$/);
  response = { json: hold };
  await resume.click();
  await expect(page.locator('#step3-invoice')).toHaveText('HD-17');
  expect(errors).toEqual([]);
});

test('tra phiếu trả tại quầy, đối soát và hủy dùng trạng thái mới của đúng phiên', async ({ page }) => {
  let current = hold;
  let cancel = 0;
  const errors = await trang(page, (path, req) => {
    if (path.endsWith('/7/tra-cuu-ve')) {
      expect(req.method()).toBe('POST');
      expect(req.postDataJSON()).toEqual({ dienThoai:'0931234567' });
      return { json:current };
    }
    if (path.endsWith('/7/huy')) {
      expect(req.postDataJSON().yeuCauDangNhap).toBe(false);
      cancel++;
      current = { ...hold, trangThaiPhieu:'Đã hủy' };
      return { json:{ maKetQua:'OK' } };
    }
  });
  await page.locator('#account-trigger').click();
  await page.locator('#nav-guest-lookup').click();
  const form = page.locator('#view-guest-lookup .surface').first();
  await form.locator('[name=booking]').fill('PD-7');
  await form.locator('[name=phone]').fill('0931234567');
  await form.getByText('Xem vé của phiên này').click();
  await expect(form).toContainText('HD-17');
  await expect(form).toContainText('10:00:00');
  await form.locator('[name=phone]').fill('0931111111');
  await expect(form.locator('article')).toHaveCount(0);
  await form.locator('[name=phone]').fill('0931234567');
  await form.getByText('Xem vé của phiên này').click();
  await expect(form).toContainText('HD-17');
  current = { ...hold, choDoiSoat:true };
  await form.getByText('Kiểm tra trạng thái').click();
  await expect(form).toContainText('Cổng đã thu');
  await expect(form.getByText('Hủy giữ chỗ')).toHaveCount(0);
  current = hold;
  await form.getByText('Kiểm tra trạng thái').click();
  await form.getByText('Hủy giữ chỗ').click();
  await page.getByRole('button', {name:'Xác nhận hủy phiếu'}).click();
  await expect(form).toContainText('Đã hủy');
  expect(cancel).toBe(1);
  expect(errors).toEqual([]);
});

test('hai phản hồi 401 đóng phiên thành viên và xóa dữ liệu đã xem', async ({ page }) => {
  const errors = await trang(page, path => {
    if (path.endsWith('/me')) return { json:{ maKhachHang:2, hoTen:'Tên QC' } };
    if (path.endsWith('/ve-da-xuat') || path.endsWith('/hoan-tre')) return { status:401 };
  });
  await expect(page.locator('#user-logged-view')).toBeVisible();
  await page.locator('#account-trigger').click();
  await page.locator('#nav-mytickets').click();
  await expect(page.locator('.customer-toast')).toContainText('Phiên đăng nhập đã hết hạn');
  await expect(page.locator('#user-guest-view')).toBeVisible();
  await expect(page.locator('#user-name-text')).toHaveCount(0);
  await expect(page.locator('#live-issued-bookings')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('tải lại phiếu chờ đối soát không mở sửa ghế, thêm món, hủy hoặc thu lại', async ({ page }) => {
  const writes = [];
  const errors = await trang(page, (path, req) => {
    if (req.method() !== 'GET') writes.push(path);
    if (path.endsWith('/me')) return { json: { maKhachHang:2, hoTen:'QA' } };
    if (path.endsWith('/phieu/7')) return { json: { ...hold, choDoiSoat:true } };
    if (path.endsWith('/so-do-ghe')) return { json: { ...hold, danhSachGhe:[], dangMoBan:true } };
  });
  await page.goto('/bap-nuoc-kem/7');
  await expect(page).toHaveURL(/\/thanh-toan\/7$/);
  await page.reload();
  await expect(page.locator('#payment-status')).toContainText('Không thanh toán thêm');
  await expect(page.locator('#payment-cancel-btn, #booking-submit:visible, #payment-demo-confirm')).toHaveCount(0);
  for (const radio of await page.locator('#booking-payment input').all()) await expect(radio).toBeDisabled();
  await page.locator('#check-receipt').click();
  await expect(page.getByRole('alert')).toContainText('Chưa có vé đã xuất');
  await page.goto('/dat-ve/3');
  await expect(page.getByText(/Không thanh toán thêm/)).toBeVisible();
  await expect(page.locator('#booking-menu, #booking-submit')).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

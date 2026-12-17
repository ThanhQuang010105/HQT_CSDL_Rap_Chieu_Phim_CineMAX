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
  await cards.first().locator('button').click();
  await expect(page.locator('#movie-detail-summary')).toContainText('Phim một');
  await expect(page.locator('#movie-detail-trailer')).toBeHidden();
  await expect(page.locator('#movie-detail-poster')).toBeHidden();
  await expect(page.locator('.movie-hour')).toHaveCount(0);
  await page.locator('.movie-back').click();
  await page.locator('#home-movie-search').fill('Không có');
  await expect(page.locator('#no-movies-alert')).toBeVisible();
  await page.locator('#home-movie-search').fill('Cùng tên');
  await page.locator('.catalog-filters summary').click();
  await page.locator('#home-filter-cinema').selectOption('5');
  await expect(page.locator('.movie-card:visible')).toHaveCount(1);
  await cards.last().locator('button').click();
  await expect(page.locator('#movie-detail-summary')).toContainText('Phim hai');
  await expect(page.locator('.movie-hour')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('xem món theo rạp, chọn số lượng và khóa đặt khi chưa mở', async ({ page }) => {
  const writes = [];
  const errors = await trang(page, (path, req) => {
    if (req.method() !== 'GET') writes.push(path);
    if (path === 'datve/mon-rieng/rap') return { json: [{ maCumRap: 7, tenCumRap: 'Rạp QA' }] };
    if (path.endsWith('/rap/7')) return { json: { choPhepDat: false, danhSachMon: [
      { ten:'Combo QA', soLuongCoTheBan:1, donGia: 75000, thanhPhan: [{ maSanPham:3, soLuongTon:2, soLuongCan:2, tenSanPham:'Nước' }] },
      { maSanPham:3, ten:'Nước', soLuongCoTheBan:2, donGia: 20000, thanhPhan:[] },
    ] } };
  });
  await page.locator('#nav-services').click();
  await page.locator('#rap-nhan-mon').selectOption('7');
  await page.getByRole('button', { name: 'Thêm Combo QA' }).click();
  await expect(page.getByRole('button', { name: 'Thêm Combo QA' })).toBeDisabled();
  await expect(page.locator('.mon-rieng strong')).toContainText('75.000');
  await expect(page.getByRole('button', { name: 'Thêm Nước' })).toBeDisabled();
  await page.getByRole('button', { name: 'Bớt Combo QA' }).click();
  await page.getByRole('button', { name: 'Thêm Nước' }).click();
  await expect(page.getByRole('button', { name: 'Thêm Combo QA' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Đặt món riêng' })).toBeDisabled();
  await page.locator('#rap-nhan-mon').selectOption('');
  await expect(page.locator('.mon-grid article')).toHaveCount(0);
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
  await page.locator('#account-signin').click();
  await page.locator('[data-mode="dang-ky"]').click();
  const form = page.locator('.ho-so-khach');
  const data = { hoTen: 'QA', tenDangNhap:'qa.1', dienThoai:'0912345678', email:'qa@example.test',
    maDatVe:'PD-7', matKhau:'test-input', xacNhan:'test-wrong', otp:'123456' };
  for (const [key, value] of Object.entries(data)) await form.locator('[name="' + key + '"]').fill(value);
  await form.locator('button').click();
  await expect(form).toContainText('Kiểm tra email');
  await expect(form.locator('button')).toBeDisabled();
  await expect(form.locator('button')).toContainText('Gửi lại sau');
  await page.locator('#modal-btn-confirm').click();
  await expect(form).toContainText('chưa trùng khớp');
  await form.locator('[name=xacNhan]').fill(data.matKhau);
  await page.locator('#modal-btn-confirm').click();
  await expect(page.locator('#api-login-password')).toHaveValue('');
  await page.locator('#modal-btn-cancel').click();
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
  await page.getByRole('button', { name:'Cập nhật hồ sơ' }).click();
  const form = page.locator('.ho-so-khach');
  await expect(form.locator('[name=hoTen]')).toHaveValue(me.hoTen);
  await expect(form.locator('[name=otp]')).toBeHidden();
  await form.locator('[name=email]').fill('new@example.test');
  await expect(form.locator('[name=otp]')).toBeVisible();
  await form.locator('[name=matKhau]').fill('test-input');
  await page.locator('#modal-btn-cancel').click();
  await expect(form).toHaveCount(0);
  await page.locator('#account-trigger').click();
  await page.getByRole('button', { name:'Đổi mật khẩu' }).click();
  await form.locator('[name=matKhauCu]').fill('test-input');
  await form.locator('[name=matKhauMoi]').fill('test-new');
  await form.locator('[name=xacNhan]').fill('test-new');
  await page.locator('#modal-btn-confirm').click();
  await expect(page.locator('#api-login-username')).toBeVisible();
  await expect(page.locator('#member-late-refunds')).not.toContainText('GD-member');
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
  await page.locator('#account-signin').click();
  await page.getByRole('button', { name:'Quên mật khẩu' }).click();
  const form = page.locator('.ho-so-khach');
  await form.locator('[name=email]').fill('test@example.test');
  await form.locator('button').click();
  await expect(form).toContainText('Kiểm tra email');
  await form.locator('[name=otp]').fill('123456');
  await form.locator('[name=matKhauMoi]').fill('test-new');
  await form.locator('[name=xacNhan]').fill('test-new');
  await page.locator('#modal-btn-confirm').click();
  await expect(form).toContainText('Mã chưa đúng');
  await form.locator('[name=otp]').fill('012345');
  await page.locator('#modal-btn-confirm').click();
  await expect(page.locator('#api-login-password')).toHaveValue('');
  expect(errors).toEqual([]);
});

const hold = {
  maDatVe:7, maHoaDon:17, maKhachHang:2, maSuatChieu:3, trangThaiPhieu:'Đang giữ chỗ', trangThaiHoaDon:'Chờ thanh toán',
  tenPhim:'Phim thử', tenCumRap:'Rạp QA', tenPhong:'P2', loaiPhong:'2D', thoiGianBatDau:'2030-10-01T12:00:00',
  soGiayConLai:230, thoiGianHetHan:'2030-10-01T10:00:00', tongThanhToan:93000,
  danhSachVe:[{ maVe: 20, giaVeApDung:80000, tienThucTra:70000, maGheHienThi:'B5', trangThai:'Chưa xuất' }],
  donDichVu:{ maDonHang:2, tongTien:23000, trangThai:'Chờ thanh toán', danhSachMon:[{ maSanPham:5, soLuong:1, tenMon:'Trà', donGia:23000 }] },
};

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
  await expect(cards.last().locator('button')).toHaveCount(1);
  await cards.first().getByText('Tiếp tục thanh toán').click();
  await expect(page.locator('#step3-invoice')).toHaveText('HD-17');
  await expect(page.locator('#step3-seats')).toContainText('B5');
  await expect(page.locator('#step3-combo-detail')).toContainText('Trà');
  await expect(page.locator('#step3-total-price')).toContainText('93.000');
  await expect(page.locator('#countdown')).toHaveText(/^03:/);
  await expect(page.locator('#booking-submit')).toBeEnabled();
  expect(writes).toEqual([]);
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
  const form = page.locator('#live-guest-ticket');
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
  await page.locator('#modal-btn-confirm').click();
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
  await expect(page.locator('#toast-text')).toContainText('Phiên đăng nhập đã hết hạn');
  await expect(page.locator('#user-guest-view')).toBeVisible();
  await expect(page.locator('#user-name-text')).toBeEmpty();
  await expect(page.locator('#live-issued-bookings')).toBeEmpty();
  expect(errors).toEqual([]);
});

import { expect, test } from '@playwright/test';

async function setup(page, onCreate) {
  let profile = null;
  let savedCinema = null;
  const creates = [], accounts = [], cinemas = [];
  await page.route('**/api/auth/me', route => route.fulfill({ json: { vaiTro: 'QuanTri', maNhanVien: 900, hoTen: 'Quản trị QA' } }));
  await page.route('**/api/quan-tri/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (path === '/api/auth/me') return route.fulfill({ json: { vaiTro: 'QuanTri', maNhanVien: 900, hoTen: 'Quản trị QA' } });
    if (path.endsWith('/tai-khoan-nhan-vien/ho-so-quan-ly')) {
      const body = route.request().postDataJSON(); creates.push(body);
      if (onCreate && await onCreate(route, creates.length)) return;
      profile = { maNhanVien: 501, hoTen: body.hoTen, loaiNV: 'Quản lý', trangThai: 'Đang làm', trangThaiTaiKhoan: 'Chưa có tài khoản',
        tenDangNhap: null, maCumRapQuanLy: null, tenCumRap: null, phienBan: '0ec66cda-b49f-4fce-a63c-48bf4cbcc0ca' };
      return route.fulfill({ status: 201, json: { maNhanVien: 501 } });
    }
    if (path.endsWith('/tai-khoan-nhan-vien/501') && method === 'POST') {
      accounts.push(route.request().postDataJSON());
      profile = { ...profile, tenDangNhap: accounts.at(-1).tenDangNhap, trangThaiTaiKhoan: 'Hoạt động' };
      return route.fulfill({ status: 201, json: { maNhanVien: 501 } });
    }
    if (path.endsWith('/tai-khoan-nhan-vien')) return route.fulfill({ json: profile ? [profile] : [] });
    if (path.endsWith('/cum-rap/quan-ly')) return route.fulfill({ json: profile ? [profile] : [] });
    if (path.endsWith('/cum-rap') && method === 'POST') {
      const body = route.request().postDataJSON(); cinemas.push(body);
      savedCinema = { ...body, maCumRap: 71, phienBan: 'AAAAAAAAAAE=', trangThai: 'Chuẩn bị vận hành', maQuanLy: 501, tenQuanLy: profile.hoTen,
        soPhong: 0, soGhe: 0, soNhanVien: 1, soPhongSanSang: 0, quanLyHopLe: profile.trangThaiTaiKhoan === 'Hoạt động', phongChieu: [], nhanVien: [], lichSu: [] };
      return route.fulfill({ status: 201, json: { maCumRap: 71 } });
    }
    if (path.endsWith('/cum-rap/71')) return route.fulfill({ json: savedCinema });
    if (path.endsWith('/cum-rap')) return route.fulfill({ json: savedCinema ? [savedCinema] : [] });
    return route.fulfill({ json: [] });
  });
  return { creates, accounts, cinemas };
}

async function fillProfile(page) {
  const modal = page.getByRole('dialog', { name: 'Thêm hồ sơ quản lý', exact: true });
  await modal.getByLabel('Họ và tên *', { exact: true }).fill('Nguyễn Quản Lý Mới');
  await modal.getByLabel('Ngày sinh *', { exact: true }).fill('1990-01-01');
  await modal.getByLabel('Giới tính *', { exact: true }).selectOption('Nữ');
  await modal.getByLabel('CMND / CCCD *', { exact: true }).fill('012345678901');
  await modal.getByLabel('Điện thoại *', { exact: true }).fill('0912345678');
  await modal.getByLabel('Lương cơ bản (đ/tháng) *', { exact: true }).fill('15000000');
  return modal;
}
async function createAccount(page) {
  const modal = page.getByRole('dialog', { name: 'Tạo tài khoản', exact: true });
  await modal.getByLabel('Tên đăng nhập', { exact: true }).fill('ql.new.qa');
  await modal.getByLabel('Mật khẩu khởi tạo', { exact: true }).fill('CineMax@123');
  await modal.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(modal).toBeHidden();
}

test('từ Tài khoản: tạo hồ sơ và cấp tài khoản bằng form dùng chung', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/#quan-tri/tai-khoan');
  await page.getByRole('button', { name: 'Thêm hồ sơ quản lý', exact: true }).click();
  const modal = await fillProfile(page);
  await modal.getByRole('button', { name: 'Tạo hồ sơ và tiếp tục', exact: true }).dblclick();
  await createAccount(page);
  await expect(page.getByRole('table')).toContainText('Nguyễn Quản Lý Mới');
  expect(state.creates).toHaveLength(1); expect(state.accounts).toHaveLength(1);
  expect(state.creates[0]).not.toHaveProperty('maCumRapQuanLy');
  expect(state.creates[0]).not.toHaveProperty('matKhau');
});

test('từ cụm rạp: giữ bản nháp, lưu hồ sơ chưa tài khoản, cấp sau và chọn đúng quản lý khi lưu rạp', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/#quan-tri/cum-rap');
  await page.getByRole('button', { name: 'Thêm cụm rạp', exact: true }).first().click();
  const cinema = page.getByRole('dialog', { name: 'Thêm cụm rạp', exact: true });
  await cinema.getByLabel('Tên cụm rạp *', { exact: true }).fill('CineMax Hồ sơ mới');
  await cinema.getByLabel('Tỉnh / thành phố *', { exact: true }).fill('Huế');
  await cinema.getByLabel('Địa chỉ cụ thể *', { exact: true }).fill('123 Đường mới');
  await cinema.getByRole('button', { name: 'Thêm hồ sơ quản lý', exact: true }).click();
  const profile = await fillProfile(page);
  await profile.getByRole('button', { name: 'Tạo hồ sơ và tiếp tục', exact: true }).click();
  await page.getByRole('dialog', { name: 'Tạo tài khoản', exact: true }).getByRole('button', { name: 'Cấp tài khoản sau', exact: true }).click();
  await expect(cinema.getByLabel('Tên cụm rạp *', { exact: true })).toHaveValue('CineMax Hồ sơ mới');
  await expect(cinema.getByRole('combobox', { name: 'Phân công quản lý', exact: true })).toHaveValue('501');
  expect(state.accounts).toHaveLength(0);
  await cinema.getByRole('button', { name: 'Cấp tài khoản', exact: true }).click();
  await createAccount(page);
  await expect(cinema.getByRole('button', { name: 'Cấp tài khoản', exact: true })).toHaveCount(0);
  await cinema.getByRole('button', { name: 'Lưu cụm rạp', exact: true }).click();
  await expect(cinema).toBeHidden();
  expect(state.creates).toHaveLength(1); expect(state.accounts).toHaveLength(1);
  expect(state.cinemas[0]).toMatchObject({ tenCumRap: 'CineMax Hồ sơ mới', maQuanLy: 501 });
});

test('validation hồ sơ, CCCD trùng và thử lại lỗi API giữ khóa tạo', async ({ page }) => {
  const state = await setup(page, async (route, attempt) => {
    if (attempt > 2) return false;
    await route.fulfill(attempt === 1 ? { status: 409, json: { maKetQua: 'CCCD_DA_TON_TAI', message: 'CMND / CCCD đã được sử dụng.' } }
      : { status: 503, json: { message: 'Máy chủ đang bận, vui lòng thử lại.' } }); return true;
  });
  await page.goto('/#quan-tri/tai-khoan');
  await page.getByRole('button', { name: 'Thêm hồ sơ quản lý', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Thêm hồ sơ quản lý', exact: true });
  await modal.getByRole('button', { name: 'Tạo hồ sơ và tiếp tục', exact: true }).click();
  await expect(modal.locator('[aria-invalid=true]')).toHaveCount(6);
  await fillProfile(page);
  await modal.getByRole('button', { name: 'Tạo hồ sơ và tiếp tục', exact: true }).click();
  await expect(modal.getByLabel('CMND / CCCD *', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await modal.getByLabel('CMND / CCCD *', { exact: true }).fill('012345678902');
  await modal.getByRole('button', { name: 'Tạo hồ sơ và tiếp tục', exact: true }).click();
  await expect(modal.getByRole('alert')).toContainText('Máy chủ đang bận');
  await modal.getByRole('button', { name: 'Tạo hồ sơ và tiếp tục', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Tạo tài khoản', exact: true })).toBeVisible();
  expect(new Set(state.creates.map(body => body.khoaTao)).size).toBe(1);
});

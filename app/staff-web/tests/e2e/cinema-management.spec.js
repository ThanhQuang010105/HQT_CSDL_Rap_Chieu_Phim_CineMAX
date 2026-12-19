import { test, expect } from '@playwright/test';

const statuses = ['Chuẩn bị vận hành', 'Đang hoạt động', 'Tạm ngừng hoạt động', 'Ngừng hoạt động'];
const cinema = (id = 1) => ({ maCumRap: id, tenCumRap: 'CineMax ' + String(id).padStart(3, '0') + ' Tên cụm rạp rất dài để kiểm tra bố cục',
  thanhPho: id % 2 ? 'TP.HCM' : 'Đà Nẵng', diaChi: '123 Đường kiểm thử, phường Bến Thành', trangThai: statuses[id % 4],
  ngayTao: '2026-01-01T00:00:00', phienBan: 'AAAAAAAAAAE=', soPhong: 3, soGhe: 150, soNhanVien: 20, soPhongSanSang: 2,
  maQuanLy: 7, tenQuanLy: 'Nguyễn Quản Lý', quanLyHopLe: true, phongChieu: [{ maPhong: 1, tenPhong: 'P01', loaiPhong: '3D', soGhe: 50, trangThai: 'Sẵn sàng' }],
  nhanVien: [{ maNhanVien: 7, hoTen: 'Nguyễn Quản Lý', loaiNV: 'Quản lý', trangThai: 'Đang làm' }], lichSu: [] });

async function setup(page, count = 50, handler) {
  await page.route('**/api/auth/me', route => route.fulfill({ json: { vaiTro: 'QuanTri', maNhanVien: 900, hoTen: 'Quản trị thử nghiệm' } }));
  await page.route('**/api/quan-tri/cum-rap**', async route => {
    if (handler && await handler(route)) return;
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/quan-ly')) return route.fulfill({ json: [{ maNhanVien: 7, hoTen: 'Quản lý chưa phân công', trangThaiTaiKhoan: 'Hoạt động' }] });
    if (/\/cum-rap\/\d+$/.test(path)) return route.fulfill({ json: cinema(Number(path.split('/').at(-1))) });
    return route.fulfill({ json: Array.from({ length: count }, (_, index) => cinema(index + 1)) });
  });
  await page.goto('/#quan-tri/cum-rap');
  await expect(page.locator('.cinema-workspace').getByRole('heading', { name: 'Quản lý cụm rạp', exact: true })).toBeVisible();
}

for (const empty of [null, undefined, []]) {
  test('tab chi tiết không trắng khi danh sách trống là ' + (empty === undefined ? 'thiếu trường' : JSON.stringify(empty)), async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await setup(page, 1, async route => {
      if (!route.request().url().endsWith('/cum-rap/1')) return false;
      await route.fulfill({ json: { ...cinema(1), lichSu: empty, phongChieu: empty, nhanVien: empty } });
      return true;
    });
    await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
    await page.getByRole('button', { name: 'Lịch sử hoạt động', exact: true }).click();
    await expect(page.getByText('Chưa có thay đổi được ghi nhận từ khi bổ sung chức năng này.')).toBeVisible();
    await page.getByRole('button', { name: 'Cơ sở vật chất', exact: true }).click();
    await expect(page.getByText('Chưa có phòng chiếu.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Nhân sự', exact: true }).click();
    await expect(page.getByText('Chưa phân công nhân sự.')).toBeVisible();
    await page.getByRole('button', { name: 'Tổng quan', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Tiến độ thiết lập' })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('lịch sử có dữ liệu hiển thị nội dung, người thực hiện và thời gian', async ({ page }) => {
  await setup(page, 1, async route => {
    if (!route.request().url().endsWith('/cum-rap/1')) return false;
    await route.fulfill({ json: { ...cinema(1), lichSu: [
      { noiDung: 'Chuyển trạng thái: Đang hoạt động', nguoiThucHien: 'Quản trị QA', thoiGian: '2026-12-19T02:00:00Z' },
      { noiDung: 'Phân công quản lý: Nguyễn Văn A', nguoiThucHien: 'Quản trị QA', thoiGian: '2026-12-19T01:30:00' },
      { noiDung: 'Cập nhật thông tin cụm rạp', nguoiThucHien: 'Quản trị QA', thoiGian: '2026-12-19T01:10:00' },
      { noiDung: 'Tạo cụm rạp', nguoiThucHien: 'Quản trị QA', thoiGian: '2026-12-19T01:00:00' },
    ] } });
    return true;
  });
  await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
  await page.getByRole('button', { name: 'Lịch sử hoạt động', exact: true }).click();
  await expect(page.locator('.cinema-history')).toContainText('Tạo cụm rạp');
  await expect(page.locator('.cinema-history')).toContainText('Quản trị QA');
  await expect(page.locator('.cinema-history')).toContainText('19/12/2026');
  await expect(page.locator('.cinema-history')).not.toContainText('Invalid Date');
  for (const kind of ['created', 'manager', 'status', 'updated']) await expect(page.locator('.cinema-history li[data-kind="' + kind + '"]')).toHaveCount(1);
});

for (const ready of [false, true]) {
  test('nút kích hoạt trực tiếp ' + (ready ? 'giữ xác nhận và kiểm tra backend' : 'nêu rõ điều kiện còn thiếu'), async ({ page }, testInfo) => {
    const item = { ...cinema(1), trangThai: 'Chuẩn bị vận hành', ...(ready ? {} : { maQuanLy: null, tenQuanLy: null, quanLyHopLe: false, soPhong: 0, soPhongSanSang: 0, soGhe: 0, soNhanVien: 0 }) };
    const writes = [];
    await setup(page, 1, async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/trang-thai')) {
        writes.push(route.request().postDataJSON());
        await route.fulfill({ status: 409, json: { message: 'Điều kiện đã thay đổi. Hãy tải lại rạp.' } }); return true;
      }
      if (path.endsWith('/cum-rap')) { await route.fulfill({ json: [item] }); return true; }
      if (path.endsWith('/cum-rap/1')) { await route.fulfill({ json: item }); return true; }
      return false;
    });
    if (!ready) await expect(page.locator('.cinema-card-attention')).toContainText('Chưa phân công quản lý');
    await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
    const activate = page.getByRole('button', { name: 'Kích hoạt cụm rạp', exact: true });
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
      await expect(activate).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`overview-${ready ? 'ready' : 'incomplete'}-${width}.png`), fullPage: true, animations: 'disabled' });
    }
    if (!ready) {
      await expect(activate).toBeDisabled();
      await expect(page.getByRole('list', { name: 'Điều kiện còn thiếu' })).toContainText('Chưa thiết lập phòng chiếu');
      await page.getByRole('button', { name: 'Phân công quản lý', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Chỉnh sửa cụm rạp' })).toBeVisible();
    } else {
      await expect(activate).toBeEnabled();
      await activate.click();
      expect(writes).toEqual([]);
      await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('Điều kiện đã thay đổi');
      expect(writes).toEqual([{ phienBan: item.phienBan, trangThai: 'Đang hoạt động' }]);
    }
  });
}

test('200 cụm rạp: lọc và phân trang giữ thống kê toàn chuỗi, menu nổi không đổi chiều cao card', async ({ page }) => {
  await setup(page, 200);
  await expect(page.locator('.cinema-statistics').getByText('200', { exact: true })).toBeVisible();
  await expect(page.locator('.cinema-card')).toHaveCount(12);
  await page.getByRole('button', { name: 'Sau', exact: true }).click();
  await expect(page.locator('.cinema-pagination')).toContainText('Trang 2/17');
  await page.getByRole('combobox', { name: 'Tỉnh thành' }).selectOption('Đà Nẵng');
  await expect(page.locator('.cinema-pagination')).toContainText('Trang 1/9');
  await expect(page.locator('.cinema-statistics').getByText('200', { exact: true })).toBeVisible();
  const card = page.locator('.cinema-card').first();
  const before = await card.boundingBox();
  await card.getByRole('button', { name: /^Thao tác/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Chỉnh sửa thông tin' })).toBeVisible();
  expect((await card.boundingBox()).height).toBe(before.height);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Dạng bảng' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('textbox', { name: 'Tìm cụm rạp' }).fill('không tồn tại');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy cụm rạp phù hợp' })).toBeVisible();
});

test('card gọn: cảnh báo rạp hoạt động thiếu phòng và dẫn thẳng tới thiết lập', async ({ page }) => {
  await setup(page, 1, async route => {
    if (!route.request().url().endsWith('/cum-rap')) return false;
    await route.fulfill({ json: [{ ...cinema(1), soPhong: 0, soGhe: 0, soPhongSanSang: 0 }] }); return true;
  });
  const card = page.locator('.cinema-card').first();
  expect((await card.locator('.cinema-image').boundingBox()).height).toBe(128);
  await expect(card.locator('.cinema-card-media')).toContainText('Đang hoạt động');
  await expect(card.getByLabel('Quy mô cụm rạp')).toContainText('0 ghế');
  await expect(card.locator('.cinema-card-attention')).toContainText('Thiếu điều kiện vận hành');
  await card.getByRole('button', { name: 'Thiết lập phòng', exact: false }).click();
  await expect(page.getByRole('button', { name: 'Cơ sở vật chất', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'Khởi tạo phòng', exact: true })).toBeVisible();
});

test('card đủ điều kiện không thêm cảnh báo; thiếu quản lý mở đúng Drawer', async ({ page }) => {
  await setup(page, 2, async route => {
    if (route.request().url().endsWith('/cum-rap')) {
      await route.fulfill({ json: [cinema(1), { ...cinema(2), maQuanLy: null, tenQuanLy: null, quanLyHopLe: false }] }); return true;
    }
    return false;
  });
  await expect(page.locator('.cinema-card').first().locator('.cinema-card-attention')).toHaveCount(0);
  const readiness = page.locator('.cinema-card').first().locator('.cinema-card-readiness');
  await expect(readiness).toContainText('2/3');
  await expect(readiness.getByRole('progressbar')).toHaveAttribute('value', '2');
  await expect(readiness.getByRole('progressbar')).toHaveAttribute('max', '3');
  await readiness.getByRole('button', { name: 'Xem phòng chiếu', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cơ sở vật chất', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Danh sách cụm rạp', exact: true }).click();
  await page.locator('.cinema-card').nth(1).getByRole('button', { name: 'Phân công quản lý', exact: false }).click();
  await expect(page.getByRole('dialog', { name: 'Chỉnh sửa cụm rạp', exact: true })).toBeVisible();
});

test('50 rạp trong Light/Dark trên desktop, tablet và mobile không tràn ngang', async ({ page }, testInfo) => {
  await setup(page);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => globalThis.document.documentElement.dataset.theme = value, theme);
    for (const width of [1920, 1440, 1280, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth)).toBe(true);
      if (width === 1440) expect(await page.locator('.cinema-grid').evaluate(el => globalThis.getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(4);
      await expect(page.getByRole('button', { name: 'Thêm cụm rạp', exact: true })).toBeVisible();
      if ([1440, 390].includes(width)) await page.screenshot({ path: testInfo.outputPath(`cinema-${theme}-${width}.png`), fullPage: true });
    }
    await page.getByRole('button', { name: 'Thêm cụm rạp', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'Thêm cụm rạp', exact: true });
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 720 });
      await expect(drawer.getByRole('button', { name: 'Lưu cụm rạp', exact: true })).toBeInViewport({ ratio: 1 });
      expect(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`cinema-form-${theme}-${width}.png`), animations: 'disabled' });
    }
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  }
});

test('form validate inline, tạo không ảnh và chống submit lặp', async ({ page }) => {
  const saves = [];
  await setup(page, 0, async route => {
    if (route.request().url().endsWith('/501')) { await route.fulfill({ json: { ...cinema(501), ...saves.at(-1) } }); return true; }
    if (route.request().method() !== 'POST') return false;
    saves.push(route.request().postDataJSON());
    await new Promise(resolve => setTimeout(resolve, 200));
    await route.fulfill({ status: 201, json: { maCumRap: 501 } }); return true;
  });
  await page.getByRole('button', { name: 'Thêm cụm rạp', exact: true }).first().click();
  const drawer = page.getByRole('dialog', { name: 'Thêm cụm rạp' });
  await drawer.getByRole('button', { name: 'Lưu cụm rạp', exact: true }).click();
  await expect(drawer.getByText('Vui lòng nhập thông tin này.')).toHaveCount(3);
  await drawer.getByLabel('Tên cụm rạp *', { exact: true }).fill('CineMax Kiểm thử');
  await drawer.getByLabel('Tỉnh / thành phố *', { exact: true }).fill('Huế');
  await drawer.getByLabel('Địa chỉ cụ thể *', { exact: true }).fill('123 Đường mới');
  await drawer.getByLabel('Email liên hệ').fill('sai-email');
  await drawer.getByRole('button', { name: 'Lưu cụm rạp', exact: true }).click();
  await expect(drawer.getByText('Email không hợp lệ.')).toBeVisible();
  await drawer.getByLabel('Email liên hệ').fill('rap@example.test');
  await drawer.getByRole('button', { name: 'Lưu cụm rạp', exact: true }).dblclick();
  await expect(drawer).toBeHidden();
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({ thanhPho: 'Huế', maQuanLy: null });
  expect(saves[0]).not.toHaveProperty('trangThai');
});

test('chi tiết phòng/nhân sự, điều kiện kích hoạt và lỗi nghiệp vụ không bị bỏ qua', async ({ page }) => {
  let changes = 0;
  await setup(page, 1, async route => {
    if (!route.request().url().endsWith('/trang-thai')) return false;
    changes++;
    expect(route.request().postDataJSON()).toMatchObject({ phienBan: cinema().phienBan, trangThai: 'Tạm ngừng hoạt động' });
    await route.fulfill({ status: 409, json: { message: 'Còn suất chiếu tương lai, phải xử lý trước.' } }); return true;
  });
  await page.getByRole('button', { name: 'Xem chi tiết', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tiến độ thiết lập' })).toBeVisible();
  await page.getByRole('button', { name: 'Cơ sở vật chất', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'P01', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Nhân sự', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Nguyễn Quản Lý' })).toBeVisible();
  await page.getByRole('button', { name: /^Thao tác/ }).click();
  await page.getByRole('menuitem', { name: 'Tạm ngừng hoạt động', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Còn suất chiếu tương lai');
  expect(changes).toBe(1);
});

test('ảnh sai định dạng/quá dung lượng bị chặn, tải ảnh lỗi giữ đúng rạp để thử lại', async ({ page }) => {
  let creates = 0, updates = 0, uploads = 0;
  let saved;
  await setup(page, 0, async route => {
    if (route.request().method() === 'POST') { creates++; saved = route.request().postDataJSON(); await route.fulfill({ json: { maCumRap: 501 } }); return true; }
    if (route.request().method() === 'PUT') { updates++; saved = route.request().postDataJSON(); await route.fulfill({ json: { maCumRap: 501 } }); return true; }
    if (route.request().url().endsWith('/501')) { await route.fulfill({ json: { ...cinema(501), ...saved, phienBan: cinema(501).phienBan } }); return true; }
    return false;
  });
  await page.route('**/api/tep-anh/cum-rap/501', async route => {
    uploads++;
    await route.fulfill(uploads === 1 ? { status: 502, json: { message: 'Không tải được ảnh lên R2.' } } : { json: { objectKey: 'cinemas/501/test.webp' } });
  });
  await page.getByRole('button', { name: 'Thêm cụm rạp', exact: true }).first().click();
  const drawer = page.getByRole('dialog', { name: 'Thêm cụm rạp' });
  await drawer.locator('input[type=file]').setInputFiles({ name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(drawer.getByText('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.')).toBeVisible();
  await drawer.locator('input[type=file]').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  await expect(drawer.getByText('File ảnh vượt quá 5 MiB.')).toBeVisible();
  await drawer.locator('input[type=file]').setInputFiles({ name: 'cinema.png', mimeType: 'image/png', buffer: Buffer.from('image-fixture') });
  await drawer.getByLabel('Tên cụm rạp *', { exact: true }).fill('CineMax ảnh');
  await drawer.getByLabel('Tỉnh / thành phố *', { exact: true }).fill('Huế');
  await drawer.getByLabel('Địa chỉ cụ thể *', { exact: true }).fill('Địa chỉ kiểm thử');
  await drawer.getByRole('button', { name: 'Lưu cụm rạp', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Chỉnh sửa cụm rạp' });
  await expect(editor.getByRole('alert')).toContainText('Không tải được ảnh lên R2.');
  await editor.getByRole('button', { name: 'Lưu cụm rạp', exact: true }).click();
  await expect(editor).toBeHidden();
  expect(creates).toBe(1); expect(updates).toBe(1); expect(uploads).toBe(2);
});

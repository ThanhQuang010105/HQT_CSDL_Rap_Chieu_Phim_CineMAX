import { expect, test } from '@playwright/test';

const routeName = '/#quan-tri/phim';
const film = {
  maPhim: 501, tenPhim: 'Phim kiểm tra Danh mục', tenGoc: 'Movie Catalog',
  thoiLuong: 108, gioiHanTuoi: 13, dangSuDung: true, trangThaiCongBo: 0,
  phienBan: 'AAAAAAAAAAA=', linkTrailer: 'https://youtu.be/abcdefghijk',
};

async function setup(page, onList) {
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanTri', tenVaiTro: 'Quản trị', maNhanVien: 900, hoTen: 'Quản trị kiểm thử',
  } }));
  await page.route('**/api/quan-tri/phim?*', route => {
    const params = new URL(route.request().url()).searchParams;
    return route.fulfill({ json: onList?.(params) ?? { tong: 1, items: [film] } });
  });
  await page.route('**/api/quan-tri/phim/501', route => route.fulfill({ json: film }));
  await page.route('**/api/quan-tri/phim/de-xuat-luu-tru?*', route => route.fulfill({ json: { tong: 0, items: [] } }));
  await page.goto(routeName);
}

test('dạng lưới và bảng giữ bộ lọc, gửi phân trang lên máy chủ và không tràn ngang', async ({ page }) => {
  await setup(page, params => params.get('tim') === 'không có'
    ? { tong: 0, items: [] } : { tong: 246, items: [film] });
  await page.getByRole('textbox', { name: 'Tìm phim' }).fill('Danh mục');
  await expect(page.getByText('246 phim · Trang 1/11')).toBeVisible();
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByText('246 phim · Trang 2/11')).toBeVisible();
  await page.getByRole('button', { name: 'Dạng bảng' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tìm phim' })).toHaveValue('Danh mục');
  await expect(page.getByText('246 phim · Trang 1/13')).toBeVisible();
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    expect(await page.locator('body').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.getByRole('textbox', { name: 'Tìm phim' }).fill('không có');
  await expect(page.getByText('Không tìm thấy phim phù hợp với bộ lọc hiện tại.')).toBeVisible();
});

test('lọc nhanh kết hợp phân loại tuổi và giữ lựa chọn khi xem chi tiết', async ({ page }) => {
  const queries = [];
  await setup(page, params => {
    queries.push(Object.fromEntries(params));
    return { tong: 1, items: [film] };
  });
  await page.getByRole('button', { name: 'Chưa công bố', exact: true }).click();
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  await page.getByRole('combobox', { name: 'Phân loại độ tuổi' }).selectOption('13');
  await expect.poll(() => queries.at(-1)).toMatchObject({ congBo: '0', tuoi: '13' });
  await page.locator('.movie-film-name').click();
  await expect(page.locator('.movie-detail-columns')).toBeVisible();
  await page.getByRole('button', { name: /Danh mục phim.*Chi tiết phim/ }).click();
  await expect(page.getByRole('button', { name: 'Chưa công bố', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Phân loại độ tuổi' })).toHaveValue('13');
});

test('menu phim lên lịch công bố mở xác nhận và gửi đúng phiên bản', async ({ page }) => {
  let payload;
  await page.route('**/api/quan-tri/phim/501/cong-bo', route => {
    payload = route.request().postDataJSON();
    return route.fulfill({ status: 204 });
  });
  await setup(page, () => ({ tong: 1, items: [{ ...film, trangThaiCongBo: 1 }] }));
  await expect(page.getByText('Đã lên lịch công bố', { exact: true })).toHaveAttribute('data-tone', 'warning');
  await page.getByRole('button', { name: 'Thao tác ' + film.tenPhim }).click();
  await page.getByRole('menuitem', { name: 'Ngừng công bố' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ngừng công bố phim' });
  await expect(dialog).toBeVisible();
  expect(payload).toBeUndefined();
  await dialog.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText('Đã cập nhật trạng thái phim.')).toBeVisible();
  expect(payload).toEqual({ phienBan: film.phienBan, choPhepCongBo: false });
});

test('card cùng hàng có chiều cao bằng nhau khi tên dài, thiếu poster và ngừng sử dụng', async ({ page }) => {
  const longName = 'Bộ phim có tên rất dài để kiểm tra hai dòng và căn đáy card trong danh mục CineMax';
  await setup(page, () => ({ tong: 2, items: [
    { ...film, tenPhim: longName, dangSuDung: false, objectKey: null },
    { ...film, maPhim: 502, tenPhim: 'Phim ngắn', objectKey: null },
  ] }));
  const cards = page.locator('.movie-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.first().getByText('Ngừng sử dụng')).toHaveAttribute('data-tone', 'danger');
  await expect(cards.first().getByText('Chưa công bố')).toBeVisible();
  await expect(cards.last().getByText('Chưa công bố')).toBeVisible();
  const sizes = await cards.evaluateAll(items => items.map(item => ({
    height: item.getBoundingClientRect().height,
    footer: item.querySelector('.movie-card-footer').getBoundingClientRect().bottom,
  })));
  expect(sizes[0].height).toBe(sizes[1].height);
  expect(sizes[0].footer).toBe(sizes[1].footer);
  const trigger = cards.last().getByRole('button', { name: /Thao tác/ });
  await trigger.click();
  const menu = page.getByRole('menu', { name: /Thao tác/ });
  await expect(menu.getByRole('menuitem', { name: 'Xem chi tiết' })).toBeFocused();
  await expect(menu.getByRole('menuitem', { name: 'Lưu trữ phim' })).toBeVisible();
  expect(await cards.evaluateAll(items => items.map(item => item.getBoundingClientRect().height))).toEqual(sizes.map(size => size.height));
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('bản nháp được giữ khi lỗi xung đột và trailer chỉ tải khi mở xem', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: film.tenPhim, exact: true }).click();
  await expect(page.getByRole('heading', { name: film.tenPhim })).toBeVisible();
  await expect(page.locator('iframe[title="Trailer phim"]')).toHaveCount(0);
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ body: '' }));
  await page.getByRole('button', { name: 'Xem trailer' }).click();
  await expect(page.locator('iframe[title="Trailer phim"]')).toHaveAttribute('src', /abcdefghijk$/);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Chỉnh sửa phim', exact: true }).click();
  await page.getByLabel('Tên phim', { exact: true }).fill('Bản nháp đã sửa');
  await page.route('**/api/quan-tri/phim/501', route => route.request().method() === 'PUT'
    ? route.fulfill({ status: 409, json: { message: 'Phim đã được cập nhật.' } })
    : route.fulfill({ json: film }));
  await page.getByRole('button', { name: 'Lưu phim' }).click();
  await expect(page.getByRole('alert')).toContainText('Phim đã được cập nhật.');
  await expect(page.getByLabel('Tên phim', { exact: true })).toHaveValue('Bản nháp đã sửa');
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Phim có thay đổi chưa lưu' })).toBeVisible();
  await page.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(page.getByLabel('Tên phim', { exact: true })).toHaveValue('Bản nháp đã sửa');
});

test('poster lỗi giữ ảnh đã chọn và thử lại mà không tạo phim lần nữa', async ({ page }) => {
  await setup(page);
  let creates = 0;
  let uploads = 0;
  await page.route('**/api/quan-tri/phim', route => {
    creates++;
    return route.fulfill({ json: { maPhim: film.maPhim, phienBan: film.phienBan } });
  });
  await page.route('**/api/tep-anh/phim/501/poster', route => {
    uploads++;
    return uploads === 1
      ? route.fulfill({ status: 502, json: { message: 'Kho ảnh tạm thời không phản hồi.' } })
      : route.fulfill({ json: { objectKey: 'phim/poster/501/test.webp' } });
  });
  await page.getByRole('button', { name: 'Thêm phim' }).click();
  await page.getByLabel('Tên phim', { exact: true }).fill('Phim mới');
  await page.getByLabel('Thời lượng (phút)').fill('105');
  const upload = page.locator('input[type="file"]');
  await upload.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not a poster') });
  await expect(page.getByRole('alert')).toContainText('Chọn một ảnh JPG, PNG hoặc WebP.');
  await upload.setInputFiles({
    name: 'poster.png', mimeType: 'image/png', buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/n0cAAAAASUVORK5CYII=', 'base64'),
  });
  await page.getByRole('button', { name: 'Lưu phim' }).click();
  await expect(page.getByRole('alert')).toContainText('Kho ảnh tạm thời không phản hồi.');
  await expect(page.getByRole('button', { name: 'Bỏ ảnh mới' })).toBeVisible();
  await page.getByRole('button', { name: 'Lưu phim' }).click();
  await expect(page.getByRole('heading', { name: film.tenPhim })).toBeVisible();
  expect(creates).toBe(1);
  expect(uploads).toBe(2);
});

import { expect, test } from '@playwright/test';

const baseFilm = { thoiLuong: 110, gioiHanTuoi: 13, dangSuDung: true, dangKhaiThac: true,
  batDau: '2025-01-01', phienBan: 'AAAAAAAAAAA=', trangThaiCongBo: 2 };
const films = [
  { ...baseFilm, maPhim: 71, tenPhim: 'Tên phim rất dài để xác nhận tối đa hai dòng và menu vẫn nổi phía trên nội dung bên cạnh', tinhTrang: 'Đang chiếu', soSuat: 3 },
  { ...baseFilm, maPhim: 72, tenPhim: 'Chưa lên lịch', tinhTrang: 'Chưa có lịch chiếu', soSuat: 0, deXuatKetThuc: true },
  { ...baseFilm, maPhim: 73, tenPhim: 'Phim tuần sau', tinhTrang: 'Sắp chiếu', ngayKhoiChieu: '2099-01-01', batDau: '2099-01-01', soSuat: 0 },
  { ...baseFilm, maPhim: 74, tenPhim: 'Phim đã kết thúc', tinhTrang: 'Đã ngừng khai thác', dangKhaiThac: false,
    ketThucThucTe: '2025-06-03T12:00:00', chieuGanNhat: '2025-06-02T15:00:00', soSuatCu: 4 },
];

async function open(page, wideList = false) {
  const queries = [];
  const currentFilms = films.slice(0, 3);
  if (wideList) {
    for (let i = 0; i < 8; i++) currentFilms.push({ ...films[2], maPhim: 81 + i, tenPhim: `Phim sắp chiếu ${i + 1}` });
  }
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanLy', hoTen: 'Quản lý kiểm thử', tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/rap/phim?*', route => {
    const query = new URL(route.request().url()).searchParams;
    queries.push(Object.fromEntries(query));
    let items = query.get('lichSu') === 'true' ? films.slice(-1) : currentFilms;
    const search = query.get('tim');
    if (search) items = items.filter(film => film.tenPhim.includes(search));
    const status = query.get('trangThai');
    if (status) items = items.filter(film => status === 'Đề xuất kết thúc' ? film.deXuatKetThuc : film.tinhTrang === status);
    return route.fulfill({ json: { tong: items.length === 3 ? 25 : items.length, items, tongHienHanh: 25, tongChung: 49, tongLichSu: 1 } });
  });
  await page.goto('/#quan-ly/phim');
  await expect(page.locator('.movie-card')).toHaveCount(currentFilms.length);
  return queries;
}

for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
  test(`menu nổi giữ nguyên chiều cao card và cuộn tại ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const theme = width === 1280 || width === 1440 ? 'dark' : 'light';
    await page.addInitScript(mode => localStorage.setItem('cinemax.staff.theme', mode), theme);
    await open(page, true);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    if (width === 1366) await page.getByRole('button', { name: 'Thu gọn sidebar' }).click();
    const cards = page.locator('.movie-card');
    const lastInFirstRow = await cards.evaluateAll(elements => {
      const top = elements[0].offsetTop;
      return elements.filter(element => element.offsetTop === top).length - 1;
    });
    const trigger = cards.nth(lastInFirstRow).getByRole('button', { name: /Thao tác/ });
    await trigger.scrollIntoViewIfNeeded();
    const layout = () => cards.evaluateAll(elements => elements.map(card => {
      const { y, height } = card.getBoundingClientRect();
      return { y, height };
    }));
    const before = await layout();
    expect(new Set(before.slice(0, lastInFirstRow + 1).map(card => card.height)).size).toBe(1);
    await trigger.click();
    const menu = page.getByRole('menu', { name: /Thao tác/ });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Xem chi tiết' })).toBeFocused();
    await expect(menu).toHaveCSS('background-color', theme === 'dark' ? 'rgb(29, 32, 41)' : 'rgb(255, 255, 255)');
    const bounds = await menu.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    expect(await layout()).toEqual(before);
    await expect(menu.getByRole('separator')).toBeVisible();
    await page.keyboard.press('End');
    await expect(menu.getByRole('menuitem', { name: 'Kết thúc khai thác' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.getByRole('heading', { name: 'Phim tại rạp', exact: true }).last().click();
    await expect(menu).toBeHidden();
    expect(await page.locator('body').evaluate(body => body.scrollWidth <= body.clientWidth)).toBe(true);
  });
}

test('lọc, phân trang và thao tác nhanh của Phim tại rạp', async ({ page }) => {
  const queries = await open(page);
  const cards = page.locator('.movie-card');
  await expect(cards.first().getByText('Chưa có poster')).toBeVisible();
  await expect(cards.first().getByText('Đang chiếu', { exact: true })).toHaveAttribute('data-tone', 'success');
  await expect(cards.nth(1).getByText('Chưa có lịch chiếu', { exact: true })).toHaveAttribute('data-tone', 'warning');
  await expect(cards.last().getByText('Sắp chiếu', { exact: true })).toHaveAttribute('data-tone', 'info');
  await expect(cards.first().getByText('3 suất còn hiệu lực')).toBeVisible();
  await expect(cards.first().getByRole('link', { name: 'Xem lịch chiếu' })).toHaveAttribute('href', /lich-chieu\?phim=71/);
  await expect(cards.nth(1).getByRole('link', { name: 'Lập lịch chiếu' })).toHaveAttribute('href', /phim=72.*tao=1/);
  await expect(cards.last().getByRole('link', { name: 'Lập lịch chiếu' })).toHaveCount(0);
  await expect(cards.last().getByText(/Chưa thể khai thác hoặc tạo suất/)).toBeVisible();
  await expect(cards.first().getByText(/Chưa có ngày kết thúc/)).toBeVisible();
  await page.getByRole('button', { name: 'Sau', exact: true }).click();
  await expect.poll(() => queries.at(-1)).toMatchObject({ trang: '2' });
  await page.getByRole('combobox', { name: 'Sắp xếp' }).selectOption('bat-dau');
  await expect.poll(() => queries.at(-1)).toMatchObject({ trang: '1', sapXep: 'bat-dau' });
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Bộ lọc' });
  await filters.getByLabel('Phân loại độ tuổi').selectOption('13');
  await expect.poll(() => queries.at(-1)).toMatchObject({ tuoi: '13' });
  await filters.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect.poll(() => queries.at(-1).tuoi).toBeUndefined();
  await page.getByRole('button', { name: 'Đề xuất kết thúc', exact: true }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByText('Đề xuất kết thúc', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tất cả', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm phim' }).fill('Phim tuần');
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByRole('heading', { name: 'Phim tuần sau' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm phim' }).clear();
  await page.getByRole('button', { name: 'Bảng', exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: /Lịch sử khai thác/ }).click();
  await expect(page.getByRole('table').getByText('Phim đã kết thúc')).toBeVisible();
  await page.getByRole('button', { name: 'Khai thác lại', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Khai thác lại' })).toBeVisible();
});

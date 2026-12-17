import { expect, test } from '@playwright/test';

test('bộ lọc đề xuất kết thúc vẫn hiển thị trang khi danh sách rỗng', async ({ page }) => {
  const film = { maPhim: 51, tenPhim: 'Phim đang khai thác', thoiLuong: 105, gioiHanTuoi: 13,
    dangSuDung: true, tinhTrang: 'Đang chiếu', soSuat: 1 };
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanLy', hoTen: 'Quản lý kiểm thử', tenCumRap: 'CineMax TP.HCM',
  } }));
  await page.route('**/api/rap/phim?*', route => {
    const status = new URL(route.request().url()).searchParams.get('trangThai');
    // Phản hồi cũ từ database chưa nâng cấp có thể thiếu hẳn items.
    return route.fulfill({ json: status === 'Đề xuất kết thúc'
      ? { tong: 0 }
      : { tong: 1, items: [film] } });
  });

  await page.goto('/#quan-ly/phim');
  await expect(page.getByRole('heading', { name: film.tenPhim })).toBeVisible();
  await page.getByRole('button', { name: 'Đề xuất kết thúc', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Hiện chưa có phim nào được đề xuất kết thúc khai thác.' })).toBeVisible();
  await page.getByRole('button', { name: 'Tất cả', exact: true }).click();
  await expect(page.getByRole('heading', { name: film.tenPhim })).toBeVisible();
});

test('quản trị xem đề xuất, kiểm tra ảnh hưởng và khôi phục phim từ kho', async ({ page }) => {
  const film = { maPhim: 901, tenPhim: 'Phim kiểm thử vòng đời', thoiLuong: 105, gioiHanTuoi: 13,
    dangSuDung: true, trangThaiCongBo: 0, phienBan: 'AAAAAAAAAAA=' };
  let archived = false;
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    vaiTro: 'QuanTri', tenVaiTro: 'Quản trị', maNhanVien: 900, hoTen: 'Quản trị kiểm thử',
  } }));
  await page.route('**/api/quan-tri/phim?*', route => {
    const tab = new URL(route.request().url()).searchParams.get('luuTru') === 'true';
    const items = tab !== archived ? [] : [archived
      ? { ...film, daLuuTru: true, ngayLuuTru: '2026-12-12T10:00:00', tenNguoiLuuTru: 'Quản trị kiểm thử' }
      : film];
    return route.fulfill({ json: { tong: items.length, items, tongHienHanh: Number(!archived), tongLuuTru: Number(archived) } });
  });
  await page.route('**/api/quan-tri/phim/de-xuat-luu-tru?*', route => route.fulfill({ json: {
    tong: Number(!archived), nguong: 60, items: archived ? [] : [{ ...film, chieuGanNhat: '2026-09-18', soNgay: 80 }],
  } }));
  await page.route('**/api/quan-tri/phim/901', route => route.fulfill({ json: { ...film, daLuuTru: archived } }));
  await page.route('**/api/quan-tri/phim/luu-tru/*', route => {
    const action = route.request().url().split('/').at(-1);
    const request = route.request().postDataJSON();
    expect(request.items).toEqual([{ ma: film.maPhim, phienBan: film.phienBan }]);
    if (action === 'luu-tru') archived = true;
    if (action === 'khoi-phuc') archived = false;
    return route.fulfill({ json: { thanhCong: 1, thatBai: 0, items: [{ maPhim: film.maPhim, maKetQua: 'OK' }] } });
  });

  await page.goto('/#quan-tri/phim');
  await page.getByRole('button', { name: 'Xem đề xuất lưu trữ' }).click();
  await page.getByRole('checkbox', { name: 'Chọn ' + film.tenPhim }).check();
  await page.getByRole('button', { name: 'Lưu trữ đã chọn' }).click();
  const confirm = page.getByRole('dialog', { name: 'Lưu trữ phim' });
  await expect(confirm.getByText('1 đủ điều kiện · 0 chưa đủ điều kiện')).toBeVisible();
  await confirm.getByRole('button', { name: 'Lưu trữ phim', exact: true }).click();
  await expect(confirm.getByText('1 thành công · 0 thất bại')).toBeVisible();
  await confirm.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await page.getByRole('button', { name: 'Kho lưu trữ 1' }).click();
  const row = page.getByRole('row').filter({ hasText: film.tenPhim });
  await expect(row.getByText('Đã lưu trữ', { exact: true })).toHaveAttribute('data-tone', 'archived');
  await row.getByRole('button', { name: /Thao tác/ }).click();
  await page.getByRole('menuitem', { name: 'Khôi phục phim' }).click();
  const restore = page.getByRole('dialog', { name: 'Khôi phục phim' });
  await restore.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await expect(restore.getByText('1 thành công · 0 thất bại')).toBeVisible();
  await restore.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await expect(page.getByText('Kho lưu trữ chưa có phim.')).toBeVisible();
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { login, request, runSql } from './test-support.mjs';

test('tham số hệ thống: chỉ quản trị sửa được, giá trị sai bị từ chối', async () => {
  // Tài khoản mẫu chỉ đăng nhập được trong ca của mình (giờ Việt Nam).
  const gio = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const quanLy = await login(gio < 12 ? 'ql.nam01' : 'ql.linh02', 'QuanLy');
  assert.equal((await request('/api/dichvu/tham-so', { cookie: quanLy.cookie })).status, 403);

  // Thủ tục tự chặn người không phải quản trị và giá trị ngoài khoảng.
  const ketQua = runSql(`
    SET NOCOUNT ON;
    DECLARE @Admin INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin');
    DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
    DECLARE @Cu DECIMAL(18,4) = (SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutKiemTraPhong');
    EXEC dv.sp_CapNhatThamSo @QuanLy, 'PhutKiemTraPhong', 20;
    EXEC dv.sp_CapNhatThamSo @Admin, 'PhutKiemTraPhong', 10.5;
    EXEC dv.sp_CapNhatThamSo @Admin, 'GioMoCua', 1439.5;
    EXEC dv.sp_CapNhatThamSo @Admin, 'KhongCo', 1;
    EXEC dv.sp_CapNhatThamSo @Admin, 'PhutKiemTraPhong', 20;
    SELECT CONCAT('SAU=', CAST(GiaTri AS INT)) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutKiemTraPhong';
    EXEC dv.sp_CapNhatThamSo @Admin, 'PhutKiemTraPhong', @Cu;
  `);
  assert.deepEqual(ketQua.split(/\r?\n/).filter(Boolean), [
    'KHONG_CO_QUYEN', 'GIA_TRI_KHONG_HOP_LE', 'GIA_TRI_KHONG_HOP_LE', 'KHONG_TIM_THAY_THAM_SO', 'OK', 'SAU=20', 'OK',
  ]);
});

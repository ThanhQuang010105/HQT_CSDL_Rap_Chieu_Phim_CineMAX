import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('quản lý truy cập không cần ca, giới hạn đúng rạp và thu hồi phiên khi đổi phân công hoặc khóa', async t => {
  const suffix = randomUUID().slice(0, 8);
  const managerName = 'ci.manager.' + suffix;
  const staffName = 'ci.cashier.' + suffix;
  const lookup = `DECLARE @Manager INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='${managerName}');`;
  t.after(() => runSql(`SET NOCOUNT ON;
    DELETE dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien IN (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap IN ('${managerName}','${staffName}'));
    DELETE dbo.NHAN_VIEN WHERE TenDangNhap IN ('${managerName}','${staffName}');`));
  const [cinema, other] = runSql(`SET NOCOUNT ON;
    DECLARE @Rap INT=(SELECT MIN(MaCumRap) FROM dbo.CUM_RAP);
    DECLARE @Hash VARCHAR(255)=(SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin');
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
    VALUES(N'Quản lý',N'CI Quản lý ngoài ca','19900101',N'Nam','${String(Date.now()).slice(-12)}','0900000001',15000000,@Rap,'${managerName}',@Hash,N'Hoạt động'),
          (N'Bán vé',N'CI Bán vé ngoài ca','20000101',N'Nữ','${String(Date.now() + 1).slice(-12)}','0900000002',8000000,@Rap,'${staffName}',@Hash,N'Hoạt động');
    SELECT CONCAT(@Rap, '|', (SELECT MAX(MaCumRap) FROM dbo.CUM_RAP WHERE MaCumRap<>@Rap));`).split('|').map(Number);
  assert.ok(cinema && other && cinema !== other);
  const session = await login(managerName, 'QuanLy');
  for (const endpoint of ['/api/rap/lich-chieu/du-lieu', '/api/nhan-su/nhan-vien', '/api/dichvu/kho/kiem-ke']) {
    await readJson(await request(endpoint, session), 200);
  }
  assert.equal((await request('/api/quan-tri/cum-rap', session)).status, 403);
  const scope = runSql(`SET NOCOUNT ON; ${lookup}
    SELECT MaCumRap FROM dv.fn_QuyenNhanVienTrongCa(@Manager, '2040-01-01');
    EXEC rap.sp_DocDuLieuLapLich @MaNhanVien=@Manager, @MaCumRap=${other};`);
  assert.deepEqual(scope.split(/\r?\n/).map(line => line.trim()).filter(Boolean), [String(cinema), 'KHONG_CO_QUYEN']);
  const noShift = await readJson(await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: staffName, matKhau: 'CineMax@123' } }), 403);
  assert.match(noShift.message, /ca trực/);

  // Đổi rạp trực tiếp cũng vô hiệu hóa cookie cũ, dù dấu phiên chưa đổi.
  runSql(`${lookup} UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=${other} WHERE MaNhanVien=@Manager;`);
  assert.equal((await request('/api/auth/me', session)).status, 401);
  const reassigned = await login(managerName, 'QuanLy');
  runSql(`${lookup} UPDATE dbo.NHAN_VIEN SET TrangThaiTaiKhoan=N'Khóa' WHERE MaNhanVien=@Manager;`);
  assert.equal((await request('/api/auth/me', reassigned)).status, 401);
  await readJson(await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: managerName, matKhau: 'CineMax@123' } }), 403);
  runSql(`${lookup} UPDATE dbo.NHAN_VIEN SET TrangThaiTaiKhoan=N'Hoạt động',MaCumRapQuanLy=NULL WHERE MaNhanVien=@Manager;`);
  const unassigned = await readJson(await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: managerName, matKhau: 'CineMax@123' } }), 403);
  assert.match(unassigned.message, /chưa được phân công/);
  runSql(`${lookup} UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=${cinema},TrangThai=N'Nghỉ việc' WHERE MaNhanVien=@Manager;`);
  await readJson(await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: managerName, matKhau: 'CineMax@123' } }), 403);
});

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('quản lý không được tự sửa các trường lương nhưng vẫn sửa thông tin thường và lương nhân viên khác', async t => {
  const suffix = randomUUID().slice(0, 8);
  const username = 'ci.selfsalary.' + suffix;
  const cccd = String(Date.now()).slice(-12);
  const [cinema, manager, staff, peer] = runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
    INSERT dbo.CUM_RAP(TrangThai,TenCumRap,ThanhPho,DiaChi) VALUES(N'Đang hoạt động',N'CI self salary ${suffix}',N'TP.HCM',N'Test');
    DECLARE @Rap INT=SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,
      TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan,LoaiHinhLamViec,HinhThucLuong)
    SELECT N'Quản lý',N'CI Quản lý tự sửa lương','19900101',N'Nam','${cccd}','0900000001',10000000,@Rap,
      '${username}',MatKhauMaHoa,N'Hoạt động','Full-time',N'Theo tháng' FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin';
    DECLARE @Manager INT=SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,LoaiHinhLamViec,HinhThucLuong)
    VALUES(N'Dịch vụ',N'CI Nhân viên','19950101',N'Nữ','${String(Number(cccd) + 1)}','0900000002',5000000,@Rap,'Full-time',N'Theo tháng');
    DECLARE @Staff INT=SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,LoaiHinhLamViec,HinhThucLuong)
    VALUES(N'Quản lý',N'CI Quản lý khác','19900101',N'Nam','${String(Number(cccd) + 2)}','0900000004',12000000,@Rap,'Full-time',N'Theo tháng');
    DECLARE @Peer INT=SCOPE_IDENTITY(); COMMIT; SELECT CONCAT(@Rap,'|',@Manager,'|',@Staff,'|',@Peer);`).split('|').map(Number);
  assert.ok([cinema, manager, staff].every(id => Number.isInteger(id) && id > 0));
  const session = await login(username, 'QuanLy');
  const url = id => '/api/nhan-su/nhan-vien/' + id;
  const original = await readJson(await request(url(manager), session), 200);
  const originalStaff = await readJson(await request(url(staff), session), 200);
  assert.equal(original.coTheSuaLuong, false);
  assert.equal(originalStaff.coTheSuaLuong, true);

  await t.test('quản lý không sửa lương quản lý khác hoặc đổi vai trò để lách quyền', async () => {
    const profile = await readJson(await request(url(peer), session), 200);
    assert.equal(profile.coTheSuaLuong, false);
    for (const change of [{ luongCoBan: 13000000 }, { hinhThucLuong: 'Theo giờ' },
      { loaiHinhLamViec: 'Part-time' }, { loaiNV: 'Dịch vụ' }]) {
      const result = await readJson(await request(url(peer), { ...session, method: 'PUT', body: { ...profile, ...change } }), 403);
      assert.equal(result.maKetQua, 'LUONG_QUAN_LY_CHI_QUAN_TRI');
      assert.deepEqual(await readJson(await request(url(peer), session), 200), profile);
    }
    await readJson(await request(url(peer), { ...session, method: 'PUT', body: { ...profile, dienThoai: '0900000005' } }), 200);
    const denied = runSql(`SET NOCOUNT ON; BEGIN TRAN; DECLARE @ViTri dv.DanhSachViTri;
      EXEC dv.sp_LuuHoSoNhanVien @MaQuanLy=${manager},@MaCumRap=${cinema},@MaNhanVien=${peer},
      @HoTen=N'CI Quản lý khác',@NgaySinh='19900101',@GioiTinh=N'Nam',@CMND_CCCD='${String(Number(cccd) + 2)}',
      @DienThoai='0900000005',@LoaiNV=N'Quản lý',@LuongCoBan=1,@ViTri=@ViTri; ROLLBACK;`);
    assert.match(denied, /LUONG_QUAN_LY_CHI_QUAN_TRI/);
  });

  await t.test('quản trị sửa lương quản lý, chống ghi đè và giới hạn endpoint theo vai trò', async () => {
    const endpoint = '/api/quan-tri/tai-khoan-nhan-vien/' + peer + '/luong';
    await readJson(await request(endpoint, session), 403);
    const admin = await login('admin', 'QuanTri');
    const old = await readJson(await request(endpoint, admin), 200);
    const next = { luongCoBan: 150000, hinhThucLuong: 'Theo giờ', loaiHinhLamViec: 'Part-time' };
    await readJson(await request(endpoint, { ...session, method: 'PUT', body: { moi: next, daXem: old } }), 403);
    assert.deepEqual(await readJson(await request(endpoint, { ...admin, method: 'PUT', body: { moi: next, daXem: old } }), 200), next);
    await readJson(await request(endpoint, { ...admin, method: 'PUT', body: { moi: old, daXem: old } }), 409);
    assert.deepEqual(await readJson(await request(endpoint, admin), 200), next);
    await readJson(await request(endpoint, { ...admin, method: 'PUT', body: { moi: { ...next, luongCoBan: 0 }, daXem: next } }), 400);
    await readJson(await request('/api/quan-tri/tai-khoan-nhan-vien/' + staff + '/luong', admin), 404);
    const denied = runSql(`EXEC dv.sp_LuongQuanLy @MaQuanTri=${manager},@MaNhanVien=${peer},@CapNhat=1,
      @LuongCoBan=1,@LuongDaXem=150000,@HinhThucLuong=N'Theo tháng',@LoaiHinhLamViec='Full-time';`);
    assert.match(denied, /KHONG_CO_QUYEN/);
    runSql(`UPDATE dbo.NHAN_VIEN SET HinhThucLuong=NULL,LoaiHinhLamViec=NULL WHERE MaNhanVien=${peer};`);
    const legacy = await readJson(await request(endpoint, admin), 200);
    assert.equal(legacy.hinhThucLuong, null);
    assert.equal(legacy.loaiHinhLamViec, null);
    await readJson(await request(endpoint, { ...admin, method: 'PUT', body: { moi: old, daXem: legacy } }), 200);
  });

  await t.test('API từ chối tăng, giảm, đổi hình thức lương và loại hình làm việc; không lưu một phần', async () => {
    for (const change of [{ luongCoBan: 20000000 }, { luongCoBan: 9000000 },
      { hinhThucLuong: 'Theo giờ' }, { loaiHinhLamViec: 'Part-time' }]) {
      const result = await readJson(await request(url(manager), { ...session, method: 'PUT',
        body: { ...original, ...change, hoTen: 'Không được ghi', coTheSuaLuong: true, maQuanLy: staff } }), 403);
      assert.equal(result.maKetQua, 'KHONG_DUOC_TU_SUA_LUONG');
      assert.deepEqual(await readJson(await request(url(manager), session), 200), original);
    }
  });

  await t.test('gọi SQL trực tiếp cũng bị chặn và giữ nguyên hồ sơ', () => {
    for (const [salary, basis, employment] of [[20000000, 'Theo tháng', 'Full-time'],
      [10000000, 'theo tháng', 'Full-time'], [10000000, 'Theo tháng ', 'Full-time'], [10000000, 'Theo tháng', 'full-time']]) {
      const output = runSql(`SET NOCOUNT ON; BEGIN TRAN;
      DECLARE @ViTri dv.DanhSachViTri;
      EXEC dv.sp_LuuHoSoNhanVien @MaQuanLy=${manager},@MaCumRap=${cinema},@MaNhanVien=${manager},
        @HoTen=N'Không được ghi',@NgaySinh='19900101',@GioiTinh=N'Nam',@CMND_CCCD='${cccd}',@DienThoai='0900000001',
        @LoaiNV=N'Quản lý',@LuongCoBan=${salary},@ViTri=@ViTri,@HinhThucLuong=N'${basis}',@LoaiHinhLamViec='${employment}';
      IF EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=${manager} AND (LuongCoBan<>10000000 OR HoTen=N'Không được ghi'))
        THROW 51000,N'Đã tự sửa lương qua SQL',1;
      ROLLBACK;`);
      assert.match(output, /KHONG_DUOC_TU_SUA_LUONG/);
    }
  });

  await t.test('cho phép sửa liên hệ và gửi null để giữ nguyên cấu hình lương', async () => {
    await readJson(await request(url(manager), { ...session, method: 'PUT',
      body: { ...original, dienThoai: '0900000003', hinhThucLuong: null, loaiHinhLamViec: null } }), 200);
    const updated = await readJson(await request(url(manager), session), 200);
    assert.equal(updated.dienThoai, '0900000003');
    assert.equal(updated.luongCoBan, original.luongCoBan);
    assert.equal(updated.hinhThucLuong, original.hinhThucLuong);
    assert.equal(updated.loaiHinhLamViec, original.loaiHinhLamViec);
  });

  await t.test('quản lý vẫn cập nhật lương nhân viên khác trong rạp theo quyền hiện có', async () => {
    await readJson(await request(url(staff), { ...session, method: 'PUT', body: { ...originalStaff, luongCoBan: 6000000 } }), 200);
    assert.equal((await readJson(await request(url(staff), session), 200)).luongCoBan, 6000000);
  });

  await t.test('hồ sơ đã mở trước khi lương đổi không được ghi đè mức lương mới', async () => {
    runSql(`UPDATE dbo.NHAN_VIEN SET LuongCoBan=11000000 WHERE MaNhanVien=${manager};`);
    try {
      const result = await readJson(await request(url(manager), { ...session, method: 'PUT', body: original }), 403);
      assert.equal(result.maKetQua, 'KHONG_DUOC_TU_SUA_LUONG');
      assert.equal((await readJson(await request(url(manager), session), 200)).luongCoBan, 11000000);
    } finally {
      runSql(`UPDATE dbo.NHAN_VIEN SET LuongCoBan=10000000 WHERE MaNhanVien=${manager};`);
    }
  });
});

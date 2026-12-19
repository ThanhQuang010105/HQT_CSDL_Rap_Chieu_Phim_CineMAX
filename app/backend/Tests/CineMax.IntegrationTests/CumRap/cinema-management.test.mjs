import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

const root = '/api/quan-tri/cum-rap';
test('cụm rạp: phân quyền, phiên bản, quản lý, kích hoạt, ngừng rạp và chặn mở bán', async () => {
  const { cookie } = await login('admin', 'QuanTri');
  const call = (path, status, options = {}) => request(root + path, { cookie, ...options }).then(res => readJson(res, status));
  await readJson(await request(root), 401);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const manager = await login(hour < 12 ? 'ql.nam01' : 'ql.linh02', 'QuanLy');
  for (const [url, method, body] of [[root, 'GET'], [root, 'POST', {}], [root + '/1', 'PUT', {}],
    [root + '/1/trang-thai', 'PUT', {}], [root + '/1/anh', 'DELETE', {}], ['/api/tep-anh/cum-rap/1', 'PUT', new FormData()]]) {
    await readJson(await request(url, { cookie: manager.cookie, method, body }), 403);
  }
  const data = { tenCumRap: 'CI Cinema ' + randomUUID(), thanhPho: 'Huế', diaChi: '123 Đường kiểm thử',
    dienThoai: '0912345678', email: 'cinema@example.test', ngayKhaiTruong: '2030-01-01', khoaTao: randomUUID() };
  await call('', 400, { body: { ...data, dienThoai: '123' } });
  const created = await call('', 201, { body: data });
  assert.equal((await call('', 201, { body: data })).maCumRap, created.maCumRap);
  const id = created.maCumRap;
  assert.ok(id > 0);
  const path = '/' + id;
  let detail = await call(path, 200);
  assert.equal(detail.trangThai, 'Chuẩn bị vận hành');
  assert.equal(detail.objectKey, null);
  assert.equal(detail.soPhong, 0);
  assert.deepEqual(detail.phongChieu, []);
  assert.deepEqual(detail.nhanVien, []);
  for (const old of (await call('', 200)).slice(0, 3)) {
    const existing = await call('/' + old.maCumRap, 200);
    assert.ok(Array.isArray(existing.lichSu));
  }
  const publicCinemas = await readJson(await request('/api/datve/mon-rieng/rap'), 200);
  assert.ok(!publicCinemas.some(item => item.maCumRap === id));
  const oldVersion = detail.phienBan;
  const concurrent = await Promise.all([1, 2].map(number => request(root + path, {
    cookie, method: 'PUT', body: { ...data, tenCumRap: data.tenCumRap + number, phienBan: oldVersion },
  })));
  assert.deepEqual(concurrent.map(result => result.status).sort(), [200, 409]);
  detail = await call(path, 200);
  const status = (value, expected = 204) => call(path + '/trang-thai', expected, { method: 'PUT', body: { phienBan: detail.phienBan, trangThai: value } });
  await status('Đang hoạt động', 409);
  // A distinct management profile avoids changing any existing employee's cinema.
  const username = 'ci.cinema.' + randomUUID().slice(0, 8);
  const identity = String(randomInt(100000000, 999999999));
  const managerId = Number(runSql(`SET NOCOUNT ON;
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
    SELECT TOP(1) N'Quản lý',N'Quản lý CI Cinema',NgaySinh,GioiTinh,'${identity}','0912345678',LuongCoBan,'${username}',MatKhauMaHoa,N'Hoạt động'
    FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin'; SELECT CONVERT(INT,SCOPE_IDENTITY());`));
  await call(path, 200, { method: 'PUT', body: { ...data, maQuanLy: managerId, phienBan: detail.phienBan } });
  runSql(`SET NOCOUNT ON;
    INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien,MaViTri) VALUES(${managerId},'MANAGER');
    INSERT dbo.PHAN_CONG_CA(MaNhanVien,MaCa,MaCumRap,NgayLam,TrangThai,MaViTri)
    SELECT ${managerId},p.MaCa,${id},p.NgayLam,N'Đã phân công',p.MaViTri FROM dbo.PHAN_CONG_CA p
    JOIN dv.fn_QuyenNhanVienTrongCa(${manager.maNhanVien},DATEADD(HOUR,7,SYSUTCDATETIME())) q ON q.MaPhanCong=p.MaPhanCong;`);
  const assigned = await login(username, 'QuanLy');
  detail = await call(path, 200);
  await call(path, 200, { method: 'PUT', body: { ...data, maQuanLy: null, phienBan: detail.phienBan } });
  await readJson(await request('/api/auth/me', { cookie: assigned.cookie }), 401);
  await readJson(await request('/api/auth/nhan-vien/login', { body: { tenDangNhap: username, matKhau: 'CineMax@123' } }), 403);
  detail = await call(path, 200);
  await call(path, 200, { method: 'PUT', body: { ...data, maQuanLy: managerId, phienBan: detail.phienBan } });
  detail = await call(path, 200);
  await status('Đang hoạt động', 409);
  const room = Number(runSql(`SET NOCOUNT ON;
    INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai) VALUES(${id},N'CI Cinema 01',N'2D Standard',N'Sẵn sàng');
    DECLARE @Room INT=CONVERT(INT,SCOPE_IDENTITY());
    INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe) VALUES(@Room,'A',1,N'Thường'); SELECT @Room;`));
  detail = await call(path, 200);
  assert.equal(detail.soPhongSanSang, 1);
  assert.equal(detail.soGhe, 1);
  await status('Đang hoạt động');
  detail = await call(path, 200);
  assert.ok((await readJson(await request('/api/datve/mon-rieng/rap'), 200)).some(item => item.maCumRap === id));
  const show = Number(runSql(`SET NOCOUNT ON;
    INSERT dbo.SUAT_CHIEU(MaPhim,MaPhong,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy,TrangThai)
    SELECT TOP(1) MaPhim,${room},MaGia,${managerId},DATEADD(DAY,5,ThoiGianBatDau),DATEADD(DAY,5,ThoiGianKetThuc),DATEADD(DAY,5,ThoiGianHetHanDangKy),N'Mở bán'
    FROM dbo.SUAT_CHIEU WHERE ThoiGianKetThuc>DATEADD(HOUR,7,SYSUTCDATETIME()) ORDER BY MaSuatChieu;
    DECLARE @Show INT=CONVERT(INT,SCOPE_IDENTITY());
    INSERT dbo.TRANG_THAI_GHE(MaSuatChieu,MaGhe,TrangThaiGhe) SELECT @Show,MaGhe,0 FROM dbo.GHE WHERE MaPhong=${room};
    SELECT @Show;`));
  assert.ok(show > 0);
  await status('Tạm ngừng hoạt động', 409);
  runSql(`UPDATE dbo.SUAT_CHIEU SET TrangThai=N'Đã hủy' WHERE MaSuatChieu=${show};`);
  await status('Tạm ngừng hoạt động');
  detail = await call(path, 200);
  assert.equal(detail.trangThai, 'Tạm ngừng hoạt động');
  assert.equal(runSql(`SET NOCOUNT ON; BEGIN TRY UPDATE dbo.SUAT_CHIEU SET TrangThai=N'Mở bán' WHERE MaSuatChieu=${show};
    SELECT 'UNEXPECTED'; END TRY BEGIN CATCH SELECT ERROR_NUMBER(); END CATCH;`), '51207');
  assert.equal(runSql(`SET NOCOUNT ON;
    BEGIN TRY BEGIN TRANSACTION;
      INSERT dbo.HOA_DON DEFAULT VALUES; DECLARE @HD INT=CONVERT(INT,SCOPE_IDENTITY());
      INSERT dbo.DAT_VE(MaHoaDon,KenhDat,ThoiGianHetHan) VALUES(@HD,N'Online',DATEADD(MINUTE,10,DATEADD(HOUR,7,SYSUTCDATETIME())));
      DECLARE @DV INT=CONVERT(INT,SCOPE_IDENTITY());
      INSERT dbo.VE(MaDatVe,MaSuatChieu,MaGhe,GiaVeApDung,TienThucTra)
        SELECT TOP(1) @DV,${show},MaGhe,80000,80000 FROM dbo.GHE WHERE MaPhong=${room};
      ROLLBACK; SELECT 'UNEXPECTED';
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; SELECT ERROR_NUMBER(); END CATCH;`), '51207');
  assert.ok(detail.lichSu.some(entry => entry.noiDung.includes('Tạm ngừng')));
  assert.ok(detail.lichSu.some(entry => entry.noiDung.startsWith('Phân công quản lý:')));
  await call(path, 409, { method: 'PUT', body: { ...data, phienBan: oldVersion } });
  const invalid = new FormData(); invalid.set('phienBan', detail.phienBan);
  invalid.set('file', new Blob(['not an image'], { type: 'image/png' }), 'cinema.png');
  await readJson(await request('/api/tep-anh/cum-rap/' + id, { cookie, method: 'PUT', body: invalid }), 415);
  const tooLarge = new FormData(); tooLarge.set('phienBan', detail.phienBan);
  tooLarge.set('file', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' }), 'cinema.png');
  await readJson(await request('/api/tep-anh/cum-rap/' + id, { cookie, method: 'PUT', body: tooLarge }), 413);
});

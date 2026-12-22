import assert from 'node:assert/strict';
import { test } from 'node:test';
import { login, request, runSql } from '../DichVu/test-support.mjs';

const username = 'nv.test.chuyenquay';
const lookup = `
DECLARE @NhanVien int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = '${username}');
DECLARE @Rap int = (SELECT MaCumRapQuanLy FROM dbo.NHAN_VIEN WHERE MaNhanVien = @NhanVien);
`;

test('cùng tài khoản nhận quyền theo ca, phiên cũ mất hiệu lực khi đổi vị trí hoặc đổi mã ca', async t => {
  t.after(() => runSql(`
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    ${lookup}
    DELETE dbo.PHAN_CONG_CA WHERE MaNhanVien = @NhanVien;
    DELETE dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien = @NhanVien;
    DELETE dbo.NHAN_VIEN WHERE MaNhanVien = @NhanVien;
    DELETE dbo.CA_LAM WHERE TenCa IN (N'TEST_AUTH_SHIFT_1', N'TEST_AUTH_SHIFT_2');
    COMMIT;
  `));
  runSql(`
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @Rap int = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP);
    DECLARE @QuanLy int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
    DECLARE @HomNay date = CONVERT(date, SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
    INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, MaCumRapQuanLy,
                         TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
    SELECT N'Bán vé', N'TEST_AUTH_EMPLOYEE', '20000101', N'Nam', '099800000081', '0900898081', 8000000, @Rap,
           '${username}', MatKhauMaHoa, N'Hoạt động'
    FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01';
    DECLARE @NhanVien int = CONVERT(int, SCOPE_IDENTITY());
    INSERT dbo.NHAN_VIEN_VI_TRI VALUES (@NhanVien, 'BOX_OFFICE'), (@NhanVien, 'CONCESSION'), (@NhanVien, 'FLOOR');
    INSERT dbo.CA_LAM(TenCa, GioBatDau, GioKetThuc, LoaiCa) VALUES (N'TEST_AUTH_SHIFT_1', '00:00', '23:59:59', N'Sáng');
    DECLARE @Ca int = CONVERT(int, SCOPE_IDENTITY());
    INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    VALUES (@NhanVien, @QuanLy, @Rap, @Ca, @HomNay, 'BOX_OFFICE');
    COMMIT;
  `);

  const ticket = await login(username, 'BanVe');
  assert.equal((await request('/api/quay/suat-chieu', ticket)).status, 200);
  assert.equal((await request('/api/dichvu/danh-muc', ticket)).status, 403);
  const cancelAtTicketCounter = `SET NOCOUNT ON; ${lookup} EXEC quay.sp_HuyPhieuChuaThanhToan 0, @NhanVien, @Rap;`;
  assert.match(runSql(cancelAtTicketCounter), /^KHONG_TIM_THAY_PHIEU\b/);

  runSql(`${lookup} UPDATE dbo.PHAN_CONG_CA SET MaViTri='CONCESSION' WHERE MaNhanVien=@NhanVien;`);
  assert.equal((await request('/api/auth/me', ticket)).status, 401);
  const concessions = await login(username, 'DichVu');
  assert.equal(concessions.maNhanVien, ticket.maNhanVien);
  assert.equal((await request('/api/quay/suat-chieu', concessions)).status, 403);
  assert.equal((await request('/api/dichvu/danh-muc', concessions)).status, 200);
  assert.match(runSql(cancelAtTicketCounter), /^KHONG_CO_QUYEN\b/);

  runSql(`
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    ${lookup}
    INSERT dbo.CA_LAM(TenCa, GioBatDau, GioKetThuc, LoaiCa) VALUES (N'TEST_AUTH_SHIFT_2', '00:00', '23:59:59', N'Sáng');
    DECLARE @CaMoi int = CONVERT(int, SCOPE_IDENTITY());
    INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    SELECT MaNhanVien, NguoiPhanCa, MaCumRap, @CaMoi, NgayLam, MaViTri
    FROM dbo.PHAN_CONG_CA WHERE MaNhanVien=@NhanVien AND TrangThai=N'Đã phân công';
    UPDATE dbo.PHAN_CONG_CA SET TrangThai=N'Hủy' WHERE MaNhanVien=@NhanVien AND MaCa<>@CaMoi;
    COMMIT;
  `);
  assert.equal((await request('/api/auth/me', concessions)).status, 401);
  const next = await login(username, 'DichVu');
  runSql(`${lookup} UPDATE dbo.PHAN_CONG_CA SET MaViTri='FLOOR' WHERE MaNhanVien=@NhanVien AND TrangThai=N'Đã phân công';`);
  assert.equal((await request('/api/auth/me', next)).status, 401);
  const floor = await login(username, 'SoatVe');
  assert.equal((await request('/api/quay/suat-chieu', floor)).status, 403);
  assert.equal((await request('/api/dichvu/danh-muc', floor)).status, 403);
  const readRooms = `SET NOCOUNT ON; ${lookup} EXEC rap.sp_DocPhongChieu @NhanVien, @Rap;`;
  assert.equal(runSql(readRooms), 'KHONG_CO_QUYEN');

  runSql(`
    ${lookup}
    UPDATE dbo.NHAN_VIEN SET LoaiNV=N'Kỹ thuật' WHERE MaNhanVien=@NhanVien;
    INSERT dbo.NHAN_VIEN_VI_TRI VALUES (@NhanVien, 'TECHNICAL');
    UPDATE dbo.PHAN_CONG_CA SET MaViTri='TECHNICAL' WHERE MaNhanVien=@NhanVien AND TrangThai=N'Đã phân công';
  `);
  const technical = await login(username, 'KyThuat');
  assert.equal((await request('/api/rap/phong-chieu', technical)).status, 200);
  assert.match(runSql(readRooms), /^OK\b/);
});

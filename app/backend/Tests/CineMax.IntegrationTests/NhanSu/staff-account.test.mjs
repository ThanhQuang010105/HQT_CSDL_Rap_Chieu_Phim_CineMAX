import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('quản trị tạo tài khoản từ hồ sơ, chặn trùng tên, tạo lại, nghỉ việc và sai quyền', () => {
  const output = runSql(`
    SET NOCOUNT ON;
    SET QUOTED_IDENTIFIER ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @Admin INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin');
    DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
    DECLARE @Hash VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE MaNhanVien = @Admin);
    INSERT dbo.NHAN_VIEN(LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan)
    VALUES (N'Bán vé', N'TEST ACCOUNT ONE', '20000101', N'Nam', '099800000091', '0900898091', 8000000);
    DECLARE @NV INT = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.NHAN_VIEN(LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan)
    VALUES (N'Dịch vụ', N'TEST ACCOUNT TWO', '20000101', N'Nữ', '099800000092', '0900898092', 8000000);
    DECLARE @Khac INT = CONVERT(INT, SCOPE_IDENTITY());
    DECLARE @KetQua TABLE (MaKetQua VARCHAR(32), MaNhanVien INT);

    INSERT @KetQua EXEC dv.sp_TaoTaiKhoanNhanVien @QuanLy, @NV, 'test.account01', @Hash;
    IF NOT EXISTS (SELECT 1 FROM @KetQua WHERE MaKetQua = 'KHONG_CO_QUYEN')
        THROW 51000, 'A manager created an account', 1;
    DELETE @KetQua;
    INSERT @KetQua EXEC dv.sp_TaoTaiKhoanNhanVien @Admin, @NV, 'test.account01', @Hash;
    IF NOT EXISTS (SELECT 1 FROM @KetQua WHERE MaKetQua = 'OK' AND MaNhanVien = @NV)
       OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @NV
                      AND TenDangNhap = 'test.account01' AND MatKhauMaHoa = @Hash AND TrangThaiTaiKhoan = N'Hoạt động')
        THROW 51000, 'Account was not created', 1;

    DELETE @KetQua;
    INSERT @KetQua EXEC dv.sp_TaoTaiKhoanNhanVien @Admin, @NV, 'test.replacement', @Hash;
    IF NOT EXISTS (SELECT 1 FROM @KetQua WHERE MaKetQua = 'NHAN_VIEN_DA_CO_TAI_KHOAN')
        THROW 51000, 'Existing account was overwritten', 1;
    DELETE @KetQua;
    INSERT @KetQua EXEC dv.sp_TaoTaiKhoanNhanVien @Admin, @Khac, 'test.account01', @Hash;
    IF NOT EXISTS (SELECT 1 FROM @KetQua WHERE MaKetQua = 'TEN_DANG_NHAP_DA_TON_TAI')
       OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @Khac AND TenDangNhap IS NULL)
        THROW 51000, 'Duplicate username was accepted', 1;

    UPDATE dbo.NHAN_VIEN SET TrangThai = N'Nghỉ việc' WHERE MaNhanVien = @Khac;
    DELETE @KetQua;
    INSERT @KetQua EXEC dv.sp_TaoTaiKhoanNhanVien @Admin, @Khac, 'test.account02', @Hash;
    IF NOT EXISTS (SELECT 1 FROM @KetQua WHERE MaKetQua = 'NHAN_VIEN_DA_NGHI_VIEC')
        THROW 51000, 'Resigned employee received an account', 1;
    DECLARE @Stamp UNIQUEIDENTIFIER = (SELECT DauPhienTaiKhoan FROM dbo.NHAN_VIEN WHERE MaNhanVien = @NV);
    DECLARE @ThayDoi TABLE (MaKetQua VARCHAR(32));
    INSERT @ThayDoi EXEC dv.sp_CapNhatTaiKhoanNhanVien @QuanLy, @NV, N'Hoạt động', N'Khóa';
    IF NOT EXISTS (SELECT 1 FROM @ThayDoi WHERE MaKetQua = 'KHONG_CO_QUYEN')
        THROW 51000, 'Manager locked an account', 1;
    DELETE @ThayDoi;
    INSERT @ThayDoi EXEC dv.sp_CapNhatTaiKhoanNhanVien @Admin, @NV, N'Hoạt động', N'Khóa';
    IF NOT EXISTS (SELECT 1 FROM @ThayDoi WHERE MaKetQua = 'OK')
       OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@NV AND TrangThaiTaiKhoan=N'Khóa' AND DauPhienTaiKhoan<>@Stamp)
        THROW 51000, 'Lock did not revoke old sessions', 1;
    DELETE @ThayDoi;
    INSERT @ThayDoi EXEC dv.sp_CapNhatTaiKhoanNhanVien @Admin, @NV, N'Hoạt động', NULL, @Hash;
    IF NOT EXISTS (SELECT 1 FROM @ThayDoi WHERE MaKetQua = 'TAI_KHOAN_DA_THAY_DOI')
        THROW 51000, 'Stale state was accepted', 1;
    DELETE @ThayDoi;
    SET @Stamp=(SELECT DauPhienTaiKhoan FROM dbo.NHAN_VIEN WHERE MaNhanVien=@NV);
    INSERT @ThayDoi EXEC dv.sp_CapNhatTaiKhoanNhanVien @Admin, @NV, N'Khóa', NULL, 'test-new-hash';
    IF NOT EXISTS (SELECT 1 FROM @ThayDoi WHERE MaKetQua='OK')
       OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@NV AND MatKhauMaHoa='test-new-hash'
                       AND TrangThaiTaiKhoan=N'Khóa' AND DauPhienTaiKhoan<>@Stamp)
        THROW 51000, 'Reset unlocked account or preserved old sessions', 1;
    DELETE @ThayDoi;
    INSERT @ThayDoi EXEC dv.sp_CapNhatTaiKhoanNhanVien @Admin, @NV, N'Khóa', N'Hoạt động';
    IF NOT EXISTS (SELECT 1 FROM @ThayDoi WHERE MaKetQua='OK')
        THROW 51000, 'Unlock failed', 1;
    -- Kiểm tra cookie cũ không thể sống lại sau khi mở khóa.
    -- Dùng vai trò quản trị tạm trong giao tác để tách kiểm tra phiên khỏi điều kiện ca.
    UPDATE dbo.NHAN_VIEN SET LoaiNV=N'Quản trị hệ thống' WHERE MaNhanVien=@NV;
    DECLARE @Phien TABLE (HopLe BIT, LoaiNV NVARCHAR(50));
    INSERT @Phien EXEC dv.sp_KiemTraPhienNhanVien @MaNhanVien=@NV, @DauPhienTaiKhoan=@Stamp;
    IF EXISTS (SELECT 1 FROM @Phien) THROW 51000, 'Revoked cookie became valid after unlock', 1;
    SET @Stamp=(SELECT DauPhienTaiKhoan FROM dbo.NHAN_VIEN WHERE MaNhanVien=@NV);
    INSERT @Phien EXEC dv.sp_KiemTraPhienNhanVien @MaNhanVien=@NV, @DauPhienTaiKhoan=@Stamp;
    IF NOT EXISTS (SELECT 1 FROM @Phien WHERE HopLe=1) THROW 51000, 'Fresh session is invalid', 1;
    EXEC dv.sp_DocHoSoTaoTaiKhoan @Admin, N'TEST ACCOUNT';
    IF @@TRANCOUNT <> 1 THROW 51000, 'Transaction count changed', 1;
    ROLLBACK TRANSACTION;
    SELECT 'STAFF_ACCOUNT_OK';
  `);
  assert.match(output, /STAFF_ACCOUNT_OK/);
  assert.doesNotMatch(output, /AQAAAA/);
});

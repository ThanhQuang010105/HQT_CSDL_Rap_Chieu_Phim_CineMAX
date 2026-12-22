import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

const fixture = `
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @Rap int = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP);
DECLARE @QuanLy int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
DECLARE @HomNay date = CONVERT(date, SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
DECLARE @Ngay date = DATEADD(day, 21, dv.fn_ThuHai(@HomNay));
DECLARE @CaMo int = (SELECT MaCa FROM dv.v_CaPhanCongCoDinh WHERE ThuTu = 1);
DECLARE @CaDong int = (SELECT MaCa FROM dv.v_CaPhanCongCoDinh WHERE ThuTu = 3);
DECLARE @CaCaoDiem int = (SELECT MaCa FROM dv.v_CaPhanCongCoDinh WHERE ThuTu = 4);
DECLARE @DaTai dv.DanhSachNhanVienPhanCa, @ToanBo dv.DanhSachNhanVienPhanCa, @ViTri dv.ViTriPhanCa;

INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'TEST_OTHER_CINEMA', N'TP.HCM', N'Địa chỉ kiểm thử');
DECLARE @RapKhac int = CONVERT(int, SCOPE_IDENTITY());
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, MaCumRapQuanLy)
VALUES (N'Bán vé', N'TEST_SAME_CINEMA', '20000101', N'Nam', '099800000001', '0900898001', 8000000, @Rap);
DECLARE @NV int = CONVERT(int, SCOPE_IDENTITY());
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, MaCumRapQuanLy)
VALUES (N'Bán vé', N'TEST_OTHER_CINEMA', '20000101', N'Nữ', '099800000002', '0900898002', 8000000, @RapKhac);
DECLARE @NVKhac int = CONVERT(int, SCOPE_IDENTITY());
INSERT dbo.NHAN_VIEN_VI_TRI (MaNhanVien, MaViTri) VALUES (@NV, 'BOX_OFFICE'), (@NVKhac, 'BOX_OFFICE');

INSERT dbo.CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa)
VALUES (N'Ca trực đồ gá kiểm thử', '00:00', '23:59:59', N'Sáng');
DECLARE @CaTruc int = CONVERT(int, SCOPE_IDENTITY());
INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
VALUES (@QuanLy, @QuanLy, @Rap, @CaTruc, @HomNay);
`;

function check(sql, expected) {
  const output = runSql(`${fixture}\n${sql}\n
    IF @@TRANCOUNT <> 1 THROW 51000, 'Unexpected transaction count', 1;
    ROLLBACK TRANSACTION;`);
  assert.match(output, expected);
  return output;
}

test('danh sách ứng viên chỉ có nhân viên của cụm đang trực và lưu theo cụm', () => {
  const output = check(`
    EXEC dv.sp_DocNhanVienCoThePhanCa @QuanLy, @Rap, @Ngay, @CaMo, N'TEST_';

    INSERT @ToanBo VALUES (@NV), (@NVKhac);
    INSERT @ViTri VALUES (@NV, 'BOX_OFFICE', NULL), (@NVKhac, 'BOX_OFFICE', NULL);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien IN (@NV, @NVKhac) AND NgayLam = @Ngay)
        THROW 51000, 'Mixed roster modified assignments', 1;

    DELETE @ToanBo WHERE MaNhanVien = @NVKhac;
    DELETE @ViTri WHERE MaNhanVien = @NVKhac;
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien = @NV AND NgayLam = @Ngay
        AND MaCa = @CaMo AND MaCumRap = @Rap AND MaViTri = 'BOX_OFFICE')
        THROW 51000, 'Local employee was not assigned', 1;
  `, /TEST_SAME_CINEMA[\s\S]*XUNG_DOT_PHAN_CA\s+0[\s\S]*NHAN_VIEN_KHAC_CUM[\s\S]*OK\s+1/);
  assert.doesNotMatch(output, /TEST_OTHER_CINEMA/);
});

test('trùng ca và nghỉ giữa hai ca dưới 8 giờ đều bị chặn', () => {
  check(`
    INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    VALUES (@NV, @QuanLy, @Rap, @CaDong, @Ngay, 'BOX_OFFICE');
    INSERT @ToanBo VALUES (@NV);
    INSERT @ViTri VALUES (@NV, 'BOX_OFFICE', NULL);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaCaoDiem, @DaTai, @ToanBo, @ViTri;
    DECLARE @NgayMai date = DATEADD(day, 1, @Ngay);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @NgayMai, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaNhanVien = @NV AND NgayLam >= @Ngay) <> 1
        THROW 51000, 'Conflicting assignment was saved', 1;
  `, /TRUNG_CA[\s\S]*NGHI_GIUA_CA_DUOI_8_GIO/);
});

test('cho làm đủ 48 tiếng và chặn ca khiến tổng giờ vượt 48', () => {
  check(`
    INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    SELECT @NV, @QuanLy, @Rap, @CaMo, DATEADD(day, d.SoNgay, @Ngay), 'BOX_OFFICE'
    FROM (VALUES(0),(1),(2),(3),(4)) d(SoNgay);
    INSERT @ToanBo VALUES (@NV);
    INSERT @ViTri VALUES (@NV, 'BOX_OFFICE', NULL);
    DECLARE @ThuBay date = DATEADD(day, 5, @Ngay), @ChuNhat date = DATEADD(day, 6, @Ngay);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @ThuBay, @CaMo, @DaTai, @ToanBo, @ViTri;
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @ChuNhat, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaNhanVien = @NV AND NgayLam BETWEEN @Ngay AND @ChuNhat) <> 6
        THROW 51000, 'Invalid weekly total', 1;
  `, /OK\s+1[\s\S]*VUOT_48_GIO_TUAN/);
});

test('duyệt nghỉ chặn ca hiện có và đơn đã duyệt chặn xếp ca mới', () => {
  check(`
    INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    VALUES (@NV, @QuanLy, @Rap, @CaMo, @Ngay, 'BOX_OFFICE');
    INSERT dbo.DON_NGHI_PHEP (MaNhanVien, NgayBatDau, NgayKetThuc)
    VALUES (@NV, @Ngay, @Ngay);
    DECLARE @Don int = CONVERT(int, SCOPE_IDENTITY());
    EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don, 1;
    UPDATE dbo.PHAN_CONG_CA SET TrangThai = N'Hủy' WHERE MaNhanVien = @NV AND NgayLam = @Ngay AND MaCa = @CaMo;
    EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don, 1;
    INSERT @ToanBo VALUES (@NV);
    INSERT @ViTri VALUES (@NV, 'BOX_OFFICE', NULL);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien = @NV AND NgayLam = @Ngay AND TrangThai = N'Đã phân công')
        THROW 51000, 'Employee on leave was assigned', 1;
  `, /CON_CA_TRONG_KY_NGHI[\s\S]*OK[\s\S]*DA_DUYET_NGHI_PHEP/);
});

test('nghỉ việc hủy ca đang trực và ca sắp tới, giữ lịch sử và chặn bảng phân ca đã cũ', () => {
  check(`
    DECLARE @NgayCu date = DATEADD(day, -2, @HomNay);
    DECLARE @NgaySau date = DATEADD(day, 1, @Ngay);
    DECLARE @CaQuaDem int = (SELECT MaCa FROM dv.v_CaPhanCongCoDinh WHERE ThuTu = 3);
    INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, TrangThai, MaViTri)
    VALUES (@NV, @QuanLy, @Rap, @CaTruc, @HomNay, N'Đã phân công', 'BOX_OFFICE'),
           (@NV, @QuanLy, @Rap, @CaMo, @Ngay, N'Đã phân công', 'BOX_OFFICE'),
           (@NV, @QuanLy, @Rap, @CaQuaDem, @NgayCu, N'Đã phân công', 'BOX_OFFICE'),
           (@NV, @QuanLy, @Rap, @CaMo, @NgayCu, N'Hoàn thành', 'BOX_OFFICE'),
           (@NVKhac, @QuanLy, @RapKhac, @CaMo, @Ngay, N'Đã phân công', 'BOX_OFFICE');

    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, @NV, N'TEST_SAME_CINEMA', '20000101', N'Nam',
        '099800000001', '0900898001', N'Bán vé', 8000000, @TrangThai=N'Nghỉ việc';
    IF NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@NV AND TrangThai=N'Nghỉ việc')
        THROW 51000, 'Employee status was not saved', 1;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaNhanVien=@NV AND TrangThai=N'Hủy' AND NgayLam IN (@HomNay,@Ngay)) <> 2
        THROW 51000, 'Current and future assignments must be cancelled', 1;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaNhanVien=@NV AND NgayLam=@NgayCu AND TrangThai<>N'Hủy') <> 2
        THROW 51000, 'Past assignments must be preserved', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien=@NVKhac AND NgayLam=@Ngay AND TrangThai=N'Đã phân công')
        THROW 51000, 'Another employee was affected', 1;

    INSERT @DaTai VALUES (@NV);
    INSERT @ToanBo VALUES (@NV);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaMo, @DaTai, @ToanBo, @ViTri;
    DELETE @DaTai;
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @NgaySau, @CaMo, @DaTai, @ToanBo, @ViTri;

    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, @NV, N'TEST_SAME_CINEMA', '20000101', N'Nam',
        '099800000001', '0900898001', N'Bán vé', 8000000, @TrangThai=N'Đang làm';
    IF EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien=@NV AND NgayLam>=@HomNay AND TrangThai=N'Đã phân công')
        THROW 51000, 'Old assignments must stay cancelled after rehire', 1;
  `, /LICH_CA_DA_THAY_DOI[\s\S]*NHAN_VIEN_KHONG_HOP_LE/);
});

test('tạo nhân viên bán vé hoặc dịch vụ kiêm soát vé và lưu vị trí cùng hồ sơ', () => {
  check(`
    DECLARE @Chon dv.DanhSachViTri;
    INSERT @Chon VALUES ('BOX_OFFICE'), ('FLOOR');
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_TICKET_AND_FLOOR', '20000101', N'Nam',
        '099800000003', '0900898003', N'Bán vé', 8000000, @ViTri=@Chon, @TuChonViTri=1;
    UPDATE @Chon SET MaViTri='CONCESSION' WHERE MaViTri='BOX_OFFICE';
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_CONCESSION_AND_FLOOR', '20000101', N'Nữ',
        '099800000004', '0900898004', N'Dịch vụ', 8000000, @ViTri=@Chon, @TuChonViTri=1;

    IF (SELECT COUNT(*) FROM dbo.NHAN_VIEN n JOIN dbo.NHAN_VIEN_VI_TRI v ON v.MaNhanVien=n.MaNhanVien
        WHERE n.MaCumRapQuanLy=@Rap AND
          ((n.CMND_CCCD='099800000003' AND n.LoaiNV=N'Bán vé' AND v.MaViTri IN ('BOX_OFFICE','FLOOR')) OR
           (n.CMND_CCCD='099800000004' AND n.LoaiNV=N'Dịch vụ' AND v.MaViTri IN ('CONCESSION','FLOOR')))) <> 4
        THROW 51000, 'Staff roles and selected positions were not saved', 1;

    INSERT @Chon VALUES ('UNKNOWN_POSITION');
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_INVALID_POSITION', '20000101', N'Nam',
        '099800000005', '0900898005', N'Bán vé', 8000000, @ViTri=@Chon, @TuChonViTri=1;
    IF EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE CMND_CCCD='099800000005')
        THROW 51000, 'Invalid position left a partial employee record', 1;
  `, /OK[\s\S]*OK[\s\S]*DU_LIEU_KHONG_HOP_LE/);
});

test('soát vé được xếp cả ba quầy, quản lý và kỹ thuật chỉ có vị trí chuyên môn', () => {
  check(`
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_FLOOR_TEAM', '20000101', N'Nam',
        '099800000006', '0900898006', N'Soát vé', 8000000;
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_TECHNICIAN', '20000101', N'Nữ',
        '099800000007', '0900898007', N'Kỹ thuật', 8000000;
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_MANAGER', '20000101', N'Nam',
        '099800000008', '0900898008', N'Quản lý', 8000000;
    IF EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE CMND_CCCD='099800000008')
        THROW 51000, 'Manager created a managerial salary through the staff endpoint', 1;

    -- Hồ sơ quản lý được tạo bởi quản trị; gán rạp cho đồ gá kiểm thử phân ca.
    DECLARE @QuanTri int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin');
    DECLARE @KhoaTao uniqueidentifier = NEWID();
    EXEC dv.sp_TaoHoSoQuanLy @MaQuanTri=@QuanTri, @KhoaTao=@KhoaTao,
        @HoTen=N'TEST_MANAGER', @NgaySinh='20000101', @GioiTinh=N'Nam',
        @CmndCccd='099800000008', @DienThoai='0900898008', @LuongCoBan=8000000;
    UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=@Rap WHERE CMND_CCCD='099800000008';
    DECLARE @Floor int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE CMND_CCCD='099800000006');
    DECLARE @KyThuat int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE CMND_CCCD='099800000007');
    DECLARE @QuanLyMoi int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE CMND_CCCD='099800000008');
    IF (SELECT COUNT(*) FROM dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien=@Floor AND MaViTri IN ('FLOOR','BOX_OFFICE','CONCESSION')) <> 3
       OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien=@KyThuat AND MaViTri='TECHNICAL')
       OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien=@QuanLyMoi AND MaViTri='MANAGER')
        THROW 51000, 'Invalid default positions', 1;

    DECLARE @Chon dv.DanhSachViTri;
    INSERT @Chon VALUES ('CONCESSION');
    EXEC dv.sp_LuuViTriNhanVien @QuanLy, @Rap, @KyThuat, @Chon;
    EXEC dv.sp_LuuHoSoNhanVien @QuanLy, @Rap, NULL, N'TEST_MANAGER_INVALID', '20000101', N'Nam',
        '099800000009', '0900898009', N'Quản lý', 8000000, @ViTri=@Chon, @TuChonViTri=1;
    IF EXISTS (SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien=@KyThuat AND MaViTri<>'TECHNICAL')
       OR EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE CMND_CCCD='099800000009')
        THROW 51000, 'Restricted roles were saved', 1;

    INSERT @ToanBo VALUES (@Floor), (@KyThuat), (@QuanLyMoi);
    INSERT @ViTri VALUES (@Floor, 'CONCESSION', NULL), (@KyThuat, 'CONCESSION', NULL), (@QuanLyMoi, 'BOX_OFFICE', NULL);
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien IN (@Floor,@KyThuat,@QuanLyMoi) AND NgayLam=@Ngay)
        THROW 51000, 'A mixed invalid roster was saved', 1;
    UPDATE @ViTri SET MaViTri='TECHNICAL' WHERE MaNhanVien=@KyThuat;
    UPDATE @ViTri SET MaViTri='MANAGER' WHERE MaNhanVien=@QuanLyMoi;
    EXEC dv.sp_LuuPhanCongCa @QuanLy, @Rap, @Ngay, @CaMo, @DaTai, @ToanBo, @ViTri;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaNhanVien IN (@Floor,@KyThuat,@QuanLyMoi) AND NgayLam=@Ngay) <> 3
        THROW 51000, 'Valid positions were not assigned', 1;
  `, /LUONG_QUAN_LY_CHI_QUAN_TRI[\s\S]*DU_LIEU_KHONG_HOP_LE\s+DU_LIEU_KHONG_HOP_LE[\s\S]*VI_TRI_KHONG_HOP_LE[\s\S]*VI_TRI_KHONG_HOP_LE[\s\S]*OK\s+3/);
});

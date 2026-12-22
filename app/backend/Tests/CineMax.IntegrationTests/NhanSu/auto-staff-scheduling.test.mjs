import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runSql } from '../DichVu/test-support.mjs';

test('tự xếp lịch theo điều kiện nhân sự, giữ ô đã phân và chỉ chạy một lần cho mỗi tuần', () => {
  const output = runSql(`
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;

    DECLARE @DauTuan date = DATEADD(day, 21, dv.fn_ThuHai(CONVERT(date, SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time')));
    DECLARE @TuanTruoc date = DATEADD(day, -1, @DauTuan);
    DECLARE @CaMo int = (SELECT MaCa FROM dv.v_CaPhanCongCoDinh WHERE ThuTu = 1);
    DECLARE @CaDong int = (SELECT MaCa FROM dv.v_CaPhanCongCoDinh WHERE ThuTu = 3);
    DECLARE @QuanLy int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
    INSERT dbo.CUM_RAP(TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'TEST_LICH_TU_DONG', N'TP.HCM', N'Dữ liệu kiểm thử');
    DECLARE @Rap int = CONVERT(int, SCOPE_IDENTITY());

    INSERT dbo.NHAN_VIEN(LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, MaCumRapQuanLy)
    VALUES (N'Bán vé', N'TEST AUTO BOX', '20000101', N'Nam', '099800000051', '0900800051', 8000000, @Rap),
           (N'Dịch vụ', N'TEST AUTO LEAVE', '20000101', N'Nữ', '099800000052', '0900800052', 8000000, @Rap),
           (N'Kỹ thuật', N'TEST AUTO TECH', '20000101', N'Nam', '099800000053', '0900800053', 8000000, @Rap),
           (N'Soát vé', N'TEST AUTO FLOOR', '20000101', N'Nữ', '099800000054', '0900800054', 8000000, @Rap),
           (N'Quản lý', N'TEST AUTO MANAGER', '20000101', N'Nam', '099800000055', '0900800055', 8000000, @Rap);
    INSERT dbo.NHAN_VIEN_VI_TRI
    SELECT n.MaNhanVien, v.MaViTri FROM dbo.NHAN_VIEN n
    CROSS APPLY dv.fn_ViTriTheoLoaiNhanVien(n.LoaiNV) v WHERE n.MaCumRapQuanLy = @Rap;

    DECLARE @Nghi int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE CMND_CCCD = '099800000052');
    DECLARE @TaiQuay int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE CMND_CCCD = '099800000051');
    DECLARE @KyThuat int = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE CMND_CCCD = '099800000053');
    DECLARE @CaMoThuBa date = DATEADD(day, 1, @DauTuan);
    INSERT dbo.DON_NGHI_PHEP(MaNhanVien, MaNguoiDuyet, NgayBatDau, NgayKetThuc, TrangThaiDuyet, NgayDuyet)
    VALUES (@Nghi, @QuanLy, @DauTuan, DATEADD(day, 7, @DauTuan), N'Đã duyệt', SYSDATETIME());
    INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    VALUES (@TaiQuay, @QuanLy, @Rap, @CaDong, @TuanTruoc, 'BOX_OFFICE'),
           (@KyThuat, @QuanLy, @Rap, @CaMo, @CaMoThuBa, 'TECHNICAL');
    DECLARE @PhanCongTay int = CONVERT(int, SCOPE_IDENTITY());

    EXEC dv.sp_TuLapLichTuan @Rap, @DauTuan;
    IF NOT EXISTS (SELECT 1 FROM dbo.LICH_TUAN_TU_DONG WHERE MaCumRap = @Rap AND DauTuan = @DauTuan)
        THROW 51000, 'Automatic week was not recorded', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaCumRap = @Rap AND NgayLam >= @DauTuan AND NguoiPhanCa IS NULL)
        THROW 51000, 'No automatic shift was generated', 1;
    IF EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien = @Nghi AND NgayLam >= @DauTuan)
       OR EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaNhanVien = @TaiQuay AND NgayLam = @DauTuan AND MaCa = @CaMo)
        THROW 51000, 'Scheduled during leave or before eight hours of rest', 1;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaCumRap = @Rap AND MaCa = @CaMo AND NgayLam = @CaMoThuBa) <> 1
       OR NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaPhanCong = @PhanCongTay AND NguoiPhanCa = @QuanLy)
        THROW 51000, 'Manual roster modified', 1;
    IF EXISTS (
        SELECT 1 FROM dbo.PHAN_CONG_CA p JOIN dbo.NHAN_VIEN n ON n.MaNhanVien = p.MaNhanVien
        JOIN dv.v_CaPhanCongCoDinh ca ON ca.MaCa = p.MaCa
        CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        CROSS APPLY dv.fn_KiemTraQuyTacCa(p.MaNhanVien, p.NgayLam, p.MaCa, p.MaCumRap, gio.BatDau, gio.KetThuc, ca.NghiTuPhut, ca.SoPhutNghi) q
        OUTER APPLY dv.fn_XungDotPhanCa(p.MaNhanVien, p.NgayLam, p.MaCa, p.MaCumRap, gio.BatDau, gio.KetThuc) x
        WHERE p.MaCumRap = @Rap AND p.NguoiPhanCa IS NULL
          AND (n.MaCumRapQuanLy <> @Rap OR q.MaLyDo IS NOT NULL OR x.MaLyDo IS NOT NULL
               OR NOT EXISTS (SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(n.LoaiNV) v WHERE v.MaViTri = p.MaViTri))
    ) THROW 51000, 'Generated roster violates employee rules', 1;

    DECLARE @DaLap int = (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaCumRap = @Rap);
    DECLARE @DaHuy int = (SELECT MIN(MaPhanCong) FROM dbo.PHAN_CONG_CA WHERE MaCumRap = @Rap AND NguoiPhanCa IS NULL);
    UPDATE dbo.PHAN_CONG_CA SET TrangThai = N'Hủy' WHERE MaPhanCong = @DaHuy;
    EXEC dv.sp_TuLapLichTuan @Rap, @DauTuan;
    IF (SELECT COUNT(*) FROM dbo.PHAN_CONG_CA WHERE MaCumRap = @Rap) <> @DaLap
       OR NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA WHERE MaPhanCong = @DaHuy AND TrangThai = N'Hủy')
        THROW 51000, 'Recurring job overwrote a manual edit', 1;
    IF @@TRANCOUNT <> 1 THROW 51000, 'Invalid transaction count', 1;
    ROLLBACK TRANSACTION;
    SELECT 'AUTO_ROSTER_OK';
  `);
  assert.match(output, /AUTO_ROSTER_OK/);
});

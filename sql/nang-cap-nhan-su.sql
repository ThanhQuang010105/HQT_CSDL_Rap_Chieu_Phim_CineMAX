:ON ERROR EXIT
-- Chạy bằng sqlcmd trong container hoặc SSMS ở chế độ SQLCMD với các đường dẫn :r tương ứng.
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO
:r /sql/00_contracts/05_cum_rap_quan_ly_nhan_vien.sql
:r /sql/00_contracts/06_phan_ca_linh_hoat.sql
:r /sql/00_contracts/07_phien_tai_khoan.sql
:r /sql/dv/16_quyen_theo_ca.sql
:r /sql/00_contracts/13_thong_tin_luong_nhan_vien.sql
:r /sql/dv/11_ho_so_nhan_vien.sql

-- Dọn các ca còn hiệu lực của hồ sơ đã nghỉ trước khi có quy tắc này.
DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
UPDATE p SET TrangThai = N'Hủy'
FROM dbo.PHAN_CONG_CA p
JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien
JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
WHERE nv.TrangThai = N'Nghỉ việc' AND p.TrangThai = N'Đã phân công'
  AND p.NgayLam >= DATEADD(DAY, -1, CONVERT(DATE, @LucNay))
  AND gio.KetThuc > @LucNay;
GO

:r /sql/dv/14_quy_tac_phan_ca.sql
:r /sql/dv/12_phan_cong_ca.sql
:r /sql/dv/13_duyet_nghi_phep.sql
:r /sql/dv/15_de_xuat_nhan_su.sql
:r /sql/dv/17_tu_phan_ca.sql
:r /sql/dv/19_quan_tri_tai_khoan_nhan_vien.sql
:r /sql/quay/02_lap_phieu_tai_quay.sql
:r /sql/quay/03_thanh_toan_va_huy_phieu.sql
:r /sql/quay/04_huy_ve_tai_quay.sql
:r /sql/quay/05_uu_dai_ql10.sql
:r /sql/quay/06_thanh_vien_tai_quay.sql
:r /sql/rap/08_phong_chieu.sql
GO
DROP FUNCTION IF EXISTS quay.fn_PhienNhanVien;
DROP FUNCTION IF EXISTS rap.fn_LaKyThuatTrongCa;
GO
COMMIT TRANSACTION;
GO

-- Giữ lịch sử và thời gian làm đã công bố. Báo những phân công đang/sắp có hiệu lực cần đối chiếu.
DECLARE @LucNay datetime2(0) = CONVERT(datetime2(0), SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
SELECT p.MaPhanCong, p.NgayLam, ca.TenCa, g.BatDau, g.KetThuc,
       nv.MaNhanVien, nv.HoTen, p.MaCumRap, nv.MaCumRapQuanLy,
       CASE WHEN coDinh.MaCa IS NULL THEN N'Ca cũ' ELSE N'Sai cụm hoặc chưa gán cụm' END AS LyDo
FROM dbo.PHAN_CONG_CA p
JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien
LEFT JOIN dv.v_CaPhanCongCoDinh coDinh ON coDinh.MaCa = p.MaCa
CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) g
WHERE p.TrangThai = N'Đã phân công' AND g.KetThuc > @LucNay
  AND (coDinh.MaCa IS NULL OR nv.MaCumRapQuanLy IS NULL OR nv.MaCumRapQuanLy <> p.MaCumRap)
ORDER BY p.NgayLam, p.MaCumRap, p.MaPhanCong;

SELECT MaNhanVien, HoTen, LoaiNV
FROM dbo.NHAN_VIEN
WHERE MaCumRapQuanLy IS NULL AND LoaiNV <> N'Quản trị hệ thống' AND TrangThai = N'Đang làm'
ORDER BY MaNhanVien;
GO

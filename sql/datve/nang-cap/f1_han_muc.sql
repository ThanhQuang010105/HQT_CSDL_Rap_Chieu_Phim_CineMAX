:ON ERROR EXIT
-- Chạy bằng sqlcmd trong db-init với volume F1 đã có dữ liệu.
-- Database mới đã nạp đủ 05b, 03 và 04 theo đúng thứ tự trong docker-init.sql.
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 5000;

IF OBJECT_ID(N'datve.PHIEN_PHIEU_VANG_LAI', N'U') IS NULL
   OR TYPE_ID(N'datve.DanhSachGheDat') IS NULL
   OR TYPE_ID(N'rap.DanhSachGheGiu') IS NULL
   OR OBJECT_ID(N'datve.sp_TaoPhieuDat', N'P') IS NULL
    THROW 51061, N'Cần cài đầy đủ F1 trước khi nâng cấp hạn mức.', 1;

-- Đảm bảo fn_CoQuyenPhieuOnline (thêm từ F3) tồn tại cả trên volume F1 cũ trước khi nạp 03 và 04.
BEGIN TRANSACTION;
GO
:r /sql/datve/05b_quyen_phieu_online.sql
:r /sql/datve/03_khach_vang_lai_va_han_muc.sql
:r /sql/datve/04_lap_phieu_giu_ghe.sql
COMMIT TRANSACTION;
GO

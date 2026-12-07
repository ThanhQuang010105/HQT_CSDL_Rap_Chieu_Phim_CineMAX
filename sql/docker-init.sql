SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO

:r /sql/00_contracts/01_taoCSDL.sql
:r /sql/00_contracts/02_tep_anh.sql
:r /sql/00_contracts/03_thu_tuc_tep_anh.sql
:r /sql/dv/01_nhan_vien_mau_va_dang_nhap.sql
:r /sql/dv/05_nhap_ton_dau_ky.sql
:r /sql/dv/06_quan_ly_danh_muc.sql
:r /sql/dv/07_quan_ly_combo.sql
:r /sql/dv/08_nguong_ton_kho.sql
:r /sql/dv/09_kiem_ke.sql

COMMIT TRANSACTION;
GO

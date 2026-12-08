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
:r /sql/datve/01_huy_ve_theo_suat_tam.sql
:r /sql/rap/01_giu_ghe.sql
:r /sql/rap/02_tra_ghe.sql
:r /sql/rap/03_ban_ghe.sql
:r /sql/rap/04_so_do_ghe_va_gia_ve.sql
:r /sql/rap/05_lich_chieu.sql
:r /sql/rap/06_du_lieu_mau.sql
:r /sql/rap/07_su_co_suat_chieu.sql
:r /sql/rap/08_phong_chieu.sql
:r /sql/rap/09_bang_gia.sql
:r /sql/rap/10_index_ghe.sql

COMMIT TRANSACTION;
GO

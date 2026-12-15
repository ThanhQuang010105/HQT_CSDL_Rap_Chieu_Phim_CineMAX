:ON ERROR EXIT
USE CineMaxDB;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO
:r /sql/datve/01_huy_ve_theo_suat_online.sql
:r /sql/datve/01_huy_ve_theo_suat_tam.sql
:r /sql/datve/02b_chi_tiet_phieu_dat.sql
:r /sql/datve/11_ve_da_xuat.sql
:r /sql/datve/12_huy_ve_online.sql
:r /sql/datve/13_doi_soat_hoan_ve.sql
COMMIT TRANSACTION;
GO

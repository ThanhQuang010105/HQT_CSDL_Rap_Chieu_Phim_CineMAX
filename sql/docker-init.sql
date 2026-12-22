SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO

:r /sql/00_contracts/01_taoCSDL.sql
:r /sql/00_contracts/04_cap_nhat_csdl_da_chot.sql
:r /sql/dv/01_nhan_vien_mau_va_dang_nhap.sql
-- Suy ra cụm quản lý cho hồ sơ mẫu sau khi đã có dữ liệu phân ca.
:r /sql/00_contracts/05_cum_rap_quan_ly_nhan_vien.sql
:r /sql/00_contracts/06_phan_ca_linh_hoat.sql
:r /sql/00_contracts/07_phien_tai_khoan.sql
:r /sql/dv/16_quyen_theo_ca.sql
:r /sql/rap/01_giu_ghe.sql
:r /sql/rap/09_bang_gia.sql
:r /sql/docker-upgrade.sql
:r /sql/dv/05_nhap_ton_dau_ky.sql
:r /sql/dv/06_quan_ly_danh_muc.sql
:r /sql/dv/07_quan_ly_combo.sql
:r /sql/dv/08_nguong_ton_kho.sql
:r /sql/dv/09_kiem_ke.sql
:r /sql/dv/10_bao_cao_doanh_thu.sql
:r /sql/dv/14_quy_tac_phan_ca.sql
:r /sql/dv/12_phan_cong_ca.sql
:r /sql/dv/13_duyet_nghi_phep.sql
:r /sql/dv/15_de_xuat_nhan_su.sql
:r /sql/dv/17_tu_phan_ca.sql
:r /sql/dv/19_quan_tri_tai_khoan_nhan_vien.sql
:r /sql/datve/01_huy_ve_theo_suat_online.sql
:r /sql/datve/01_huy_ve_theo_suat_tam.sql
:r /sql/rap/02_tra_ghe.sql
:r /sql/rap/03_ban_ghe.sql
:r /sql/rap/04_so_do_ghe_va_gia_ve.sql
:r /sql/rap/06_du_lieu_mau.sql
:r /sql/rap/10_index_ghe.sql
:r /sql/rap/11_bao_tri_ghe.sql
:r /sql/datve/01_khach_hang_va_suat_mau.sql
:r /sql/quay/08_hop_dong_hoa_don_online.sql
:r /sql/datve/05a_phien_va_huy_mon_online.sql
:r /sql/datve/05b_quyen_phieu_online.sql
:r /sql/datve/05_don_dep_giu_cho_het_han.sql
:r /sql/datve/02_tra_cuu_dat_ve.sql
:r /sql/datve/02b_chi_tiet_phieu_dat.sql
:r /sql/datve/03_khach_vang_lai_va_han_muc.sql
:r /sql/datve/04_lap_phieu_giu_ghe.sql
:r /sql/dv/02_phieu_dich_vu.sql
:r /sql/dv/03_danh_muc_tai_quay.sql
:r /sql/dv/04_thanh_toan_va_giao_mon.sql
:r /sql/datve/06_danh_muc_mon_online.sql
:r /sql/datve/07_them_mon_kem_ve_online.sql
:r /sql/datve/08_huy_phieu_online.sql
:r /sql/datve/09_cap_nhat_trang_thai_online.sql
:r /sql/datve/09b_chot_thanh_toan_online.sql
:r /sql/datve/10_thanh_toan_online.sql
:r /sql/datve/11_ve_da_xuat.sql
-- TV3: quay ban ve (goi lai cac thu tuc rap.* cua TV1 o tren)
:r /sql/quay/00_khoi_tao_quay.sql
:r /sql/quay/01_tra_cuu_ban_ve.sql
:r /sql/quay/02_lap_phieu_tai_quay.sql
:r /sql/quay/03_thanh_toan_va_huy_phieu.sql
:r /sql/quay/04_huy_ve_tai_quay.sql
:r /sql/quay/05_uu_dai_ql10.sql
:r /sql/quay/06_thanh_vien_tai_quay.sql
:r /sql/quay/07_xin_nghi_phep.sql
:r /sql/quay/09_ghi_nhan_thanh_toan_cong.sql
:r /sql/datve/19_dat_mon_rieng_online.sql
:r /sql/datve/12_huy_ve_online.sql
:r /sql/datve/13_doi_soat_hoan_ve.sql
:r /sql/datve/14_cap_nhat_ghe_giu_online.sql
:r /sql/quay/mau/02_du_lieu_mau_ban_ve.sql
:r /sql/rap/12_phim_cum_rap.sql

:r /sql/00_contracts/16_phim_sap_chieu_cong_khai.sql
:r /sql/rap/14_trang_thai_cum_rap.sql

COMMIT TRANSACTION;
GO

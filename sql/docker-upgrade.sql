:ON ERROR EXIT
USE CineMaxDB;
GO

SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.PHIM', N'U') IS NULL
   OR OBJECT_ID(N'dbo.SAN_PHAM', N'U') IS NULL
   OR OBJECT_ID(N'dbo.COMBO', N'U') IS NULL
    THROW 51000, N'CineMaxDB thiếu bảng nền cần thiết để nâng cấp thông tin phim, ảnh và banner.', 1;

BEGIN TRANSACTION;

DECLARE @KetQuaKhoa INT;
EXEC @KetQuaKhoa = sys.sp_getapplock
    @Resource = N'CineMaxDB:docker-upgrade',
    @LockMode = 'Exclusive',
    @LockOwner = 'Transaction',
    @LockTimeout = 30000;
IF @KetQuaKhoa < 0
    THROW 51001, N'Không lấy được khóa nâng cấp schema CineMaxDB.', 1;
GO

-- Chỉ đưa vào các script nâng cấp chạy lại được. Dữ liệu demo nằm trong docker-init.sql.
:r /sql/00_contracts/08_thong_tin_phim.sql
:r /sql/00_contracts/02_tep_anh.sql
:r /sql/00_contracts/09_banner.sql
:r /sql/00_contracts/10_thong_tin_banner.sql
:r /sql/00_contracts/15_danh_muc_phim.sql
:r /sql/00_contracts/17_quan_ly_cum_rap.sql
:r /sql/dv/16_quyen_theo_ca.sql
:r /sql/dv/05_nhap_ton_dau_ky.sql
:r /sql/dv/08_nguong_ton_kho.sql
:r /sql/dv/09_kiem_ke.sql
:r /sql/dv/10_bao_cao_doanh_thu.sql
:r /sql/00_contracts/03_thu_tuc_tep_anh.sql
:r /sql/dv/20_chot_mon_kem_ve_online.sql
:r /sql/00_contracts/11_quan_ly_banner.sql
:r /sql/00_contracts/12_cham_cong.sql
:r /sql/00_contracts/13_thong_tin_luong_nhan_vien.sql
:r /sql/00_contracts/14_ky_luong.sql
:r /sql/dv/11_ho_so_nhan_vien.sql
:r /sql/dv/21_cham_cong.sql
:r /sql/dv/22_hoa_hong.sql
:r /sql/dv/18_tham_so_he_thong.sql
:r /sql/dv/27_lich_su_muc_luong.sql
:r /sql/dv/23_tinh_luong.sql
:r /sql/rap/12_phim_cum_rap.sql
:r /sql/rap/13_vong_doi_phim.sql
:r /sql/datve/02_tra_cuu_dat_ve.sql
:r /sql/rap/05_lich_chieu.sql
:r /sql/rap/07_su_co_suat_chieu.sql
:r /sql/rap/08_phong_chieu.sql

:r /sql/datve/14_cap_nhat_ghe_giu_online.sql

:r /sql/00_contracts/16_phim_sap_chieu_cong_khai.sql

:r /sql/datve/15_tai_khoan_online.sql
:r /sql/datve/16_tra_cuu_hoan_tre.sql
:r /sql/datve/17_phieu_dang_giu.sql
:r /sql/datve/18_danh_muc_khach.sql
:r /sql/rap/14_trang_thai_cum_rap.sql
:r /sql/dv/24_ho_so_quan_ly_quan_tri.sql
:r /sql/dv/25_luong_quan_ly.sql
:r /sql/00_contracts/18_khoi_tao_phong_quan_tri.sql
:r /sql/00_contracts/19_chi_tiet_rap_cong_khai.sql
:r /sql/quay/00_khoi_tao_quay.sql
:r /sql/dv/02_phieu_dich_vu.sql
:r /sql/dv/04_thanh_toan_va_giao_mon.sql
:r /sql/dv/26_phieu_quay_qua_han.sql
:r /sql/datve/19_dat_mon_rieng_online.sql

:r /sql/quay/10_hoan_giao_dich_tre.sql

:r /sql/datve/20_email_ve_dien_tu.sql
:r /sql/datve/21_email_don_mon_online.sql

COMMIT TRANSACTION;
GO

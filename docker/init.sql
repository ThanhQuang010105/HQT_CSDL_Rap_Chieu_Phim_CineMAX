:ON ERROR EXIT
USE CineMaxDB;
GO
SET XACT_ABORT ON;
IF EXISTS (SELECT 1 FROM sys.tables WHERE is_ms_shipped=0)
    THROW 51000,N'Bản demo chỉ khởi tạo trên database trống.',1;
BEGIN TRANSACTION;
GO
:r /sql/docker-init.sql

-- Only the starter fixtures from docker-init exist in this uncommitted database.
-- Replace their sample catalog before publishing the demo for the first time.
DELETE dbo.TRANG_THAI_GHE;
DELETE dbo.SUAT_CHIEU;
DELETE dbo.PHIM_CUM_RAP;
DELETE dbo.PHIM;
DELETE dbo.BIEN_DONG_KHO;
DELETE dbo.TON_KHO;
DELETE dbo.CHI_TIET_COMBO;
DELETE dbo.COMBO;
DELETE dbo.SAN_PHAM;
GO
:r /demo/catalog.sql
:r /demo/operations.sql
CREATE TABLE dbo.DEMO_CINEMAX (NgayKhoiTao date NOT NULL, DaLapDen date NULL, PhongCuoi int NOT NULL, PhimCuoi int NOT NULL);
INSERT dbo.DEMO_CINEMAX(NgayKhoiTao,PhongCuoi,PhimCuoi)
SELECT CONVERT(date,quay.fn_BayGio()),MAX(MaPhong),(SELECT MAX(MaPhim) FROM dbo.PHIM) FROM dbo.PHONG_CHIEU;
COMMIT;
GO

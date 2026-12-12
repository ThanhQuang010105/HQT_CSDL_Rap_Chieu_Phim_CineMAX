/* =====================================================================
   CineMaxDB - Doc danh muc bap nuoc & combo theo cum rap cua suat chieu (TV2)
   Phu trach: TV2 (schema datve), goi hop dong dv.sp_LayDanhMucBanTaiQuay (TV4).
   Chay SAU 01_taoCSDL.sql va dv/03_danh_muc_tai_quay.sql.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_DocDanhMucMonTheoSuat
    @MaSuatChieu INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @MaSuatChieu IS NULL OR @MaSuatChieu <= 0
    BEGIN
        SELECT 'KHONG_TIM_THAY_SUAT' AS MaKetQua,
               CAST(NULL AS INT) AS MaCumRap,
               CAST(NULL AS NVARCHAR(100)) AS TenCumRap;
        RETURN;
    END;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);

    DECLARE @MaCumRap INT = NULL,
            @TenCumRap NVARCHAR(100) = NULL,
            @TrangThaiSuat NVARCHAR(20) = NULL,
            @TrangThaiPhong NVARCHAR(20) = NULL,
            @MocDongBan DATETIME2(0) = NULL;

    SELECT @MaCumRap = cr.MaCumRap,
           @TenCumRap = cr.TenCumRap,
           @TrangThaiSuat = sc.TrangThai,
           @TrangThaiPhong = pc.TrangThai,
           @MocDongBan = CASE
               WHEN sc.ThoiGianHetHanDangKy < DATEADD(MINUTE, -@PhutDongBan, sc.ThoiGianBatDau)
                   THEN sc.ThoiGianHetHanDangKy
               ELSE DATEADD(MINUTE, -@PhutDongBan, sc.ThoiGianBatDau)
           END
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
    WHERE sc.MaSuatChieu = @MaSuatChieu;

    IF @MaCumRap IS NULL
    BEGIN
        SELECT 'KHONG_TIM_THAY_SUAT' AS MaKetQua,
               CAST(NULL AS INT) AS MaCumRap,
               CAST(NULL AS NVARCHAR(100)) AS TenCumRap;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = CASE
        WHEN @TrangThaiSuat <> N'Mở bán' THEN 'SUAT_DA_HUY'
        WHEN @TrangThaiPhong = N'Bảo trì' THEN 'PHONG_BAO_TRI'
        WHEN @LucNay >= @MocDongBan THEN 'SUAT_DA_DONG_BAN'
        ELSE 'OK'
    END;

    -- Tap ket qua 1: Trang thai suat & cum rap nhan mon
    SELECT @MaKetQua AS MaKetQua,
           @MaCumRap AS MaCumRap,
           @TenCumRap AS TenCumRap;

    IF @MaKetQua <> 'OK'
        RETURN;

    -- Tap ket qua 2 & 3: Danh muc mon + combo (kem ObjectKey anh) va thanh phan combo tu TV4
    EXEC dv.sp_LayDanhMucBanTaiQuay @MaCumRap = @MaCumRap;
END;
GO

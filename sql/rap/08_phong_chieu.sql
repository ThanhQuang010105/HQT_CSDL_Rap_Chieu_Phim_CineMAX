/* =====================================================================
   CineMaxDB - Phong chieu va thiet bi (schema rap - TV1). Nghiep vu KT1, KT2.
     rap.sp_DocPhongChieu         : phong, suat ke tiep, phieu bao tri dang mo.
     rap.sp_CapNhatTrangThaiPhong : San sang / Dang don dep / Bao tri.
     rap.sp_GhiBaoTriPhong        : mo phieu bao tri thiet bi, phong -> Bao tri.
     rap.sp_HoanTatBaoTriPhong    : dong phieu; het phieu mo thi phong San sang.
   Quyen: nhan vien Ky thuat dang trong ca tai cum rap (chay sau dv/01).
   Thu tu khoa: PHONG_CHIEU truoc, BAO_TRI_PHONG sau.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'rap') IS NULL
    EXEC(N'CREATE SCHEMA rap AUTHORIZATION dbo');
GO

CREATE OR ALTER FUNCTION rap.fn_LaKyThuatTrongCa (@MaNhanVien INT, @MaCumRap INT, @LucNay DATETIME2(7))
RETURNS BIT
AS
BEGIN
    RETURN IIF(EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_CaHienTaiHoacSapToi(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Kỹ thuật'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.BatDau <= @LucNay
    ), 1, 0);
END;
GO

/* ---------- 1. Du lieu man hinh ----------
   Tap 1: MaKetQua. Tap 2: phong cua cum rap. Tap 3: phieu bao tri dang mo. */
CREATE OR ALTER PROCEDURE rap.sp_DocPhongChieu
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF rap.fn_LaKyThuatTrongCa(@MaNhanVien, @MaCumRap, @LucNay) = 0
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;

    SELECT pc.MaPhong, pc.TenPhong, pc.LoaiPhong, pc.TrangThai,
           (SELECT COUNT(*) FROM dbo.GHE g WHERE g.MaPhong = pc.MaPhong) AS SoGhe,
           ke.ThoiGianBatDau AS SuatKeTiep, ke.TenPhim AS PhimKeTiep,
           (SELECT COUNT(*) FROM dbo.SUAT_CHIEU sc
            WHERE sc.MaPhong = pc.MaPhong AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianKetThuc > @LucNay) AS SoSuatSapChieu
    FROM dbo.PHONG_CHIEU pc
    OUTER APPLY (
        SELECT TOP (1) sc.ThoiGianBatDau, p.TenPhim
        FROM dbo.SUAT_CHIEU sc
        JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
        WHERE sc.MaPhong = pc.MaPhong AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianBatDau > @LucNay
        ORDER BY sc.ThoiGianBatDau
    ) AS ke
    WHERE pc.MaCumRap = @MaCumRap
    ORDER BY pc.TenPhong;

    SELECT bt.MaBaoTriPhong, bt.MaPhong, pc.TenPhong, bt.LoaiThietBi, bt.ThoiGianBatDau, bt.MoTa
    FROM dbo.BAO_TRI_PHONG bt
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = bt.MaPhong
    WHERE pc.MaCumRap = @MaCumRap AND bt.TrangThai = N'Đang bảo trì'
    ORDER BY bt.ThoiGianBatDau, bt.MaBaoTriPhong;
END;
GO

/* ---------- 2. Cap nhat trang thai phong (KT1) ----------
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, KHONG_TIM_THAY_PHONG,
     CON_PHIEU_BAO_TRI, THU_LAI.
   SoSuatSapChieu: so suat chua ket thuc cua phong, de canh bao khi Bao tri. */
CREATE OR ALTER PROCEDURE rap.sp_CapNhatTrangThaiPhong
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaPhong INT,
    @TrangThai NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoSuat INT = 0;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaKyThuatTrongCa(@MaNhanVien, @MaCumRap, @LucNay) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThai IS NULL OR @TrangThai NOT IN (N'Sẵn sàng', N'Đang dọn dẹp', N'Bảo trì')
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        ELSE IF NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU WITH (UPDLOCK, HOLDLOCK)
                            WHERE MaPhong = @MaPhong AND MaCumRap = @MaCumRap)
            SET @MaKetQua = 'KHONG_TIM_THAY_PHONG';
        ELSE IF @TrangThai <> N'Bảo trì' AND EXISTS (
            SELECT 1 FROM dbo.BAO_TRI_PHONG WHERE MaPhong = @MaPhong AND TrangThai = N'Đang bảo trì')
            SET @MaKetQua = 'CON_PHIEU_BAO_TRI';

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE dbo.PHONG_CHIEU SET TrangThai = @TrangThai WHERE MaPhong = @MaPhong;

            SELECT @SoSuat = COUNT(*) FROM dbo.SUAT_CHIEU
            WHERE MaPhong = @MaPhong AND TrangThai = N'Mở bán' AND ThoiGianKetThuc > @LucNay;

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @SoSuat = 0;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @SoSuat AS SoSuatSapChieu;
END;
GO

/* ---------- 3. Mo phieu bao tri thiet bi (KT2) ----------
   @ThoiGianBatDau NULL = bay gio; khong duoc o tuong lai.
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, THOI_GIAN_KHONG_HOP_LE,
     KHONG_TIM_THAY_PHONG, DA_CO_PHIEU (thiet bi nay dang co phieu mo), THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_GhiBaoTriPhong
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaPhong INT,
    @LoaiThietBi NVARCHAR(MAX),
    @MoTa NVARCHAR(MAX) = NULL,
    @ThoiGianBatDau DATETIME2(0) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoSuat INT = 0;
    SET @LoaiThietBi = TRIM(@LoaiThietBi);
    SET @MoTa = NULLIF(TRIM(@MoTa), N'');
    SET @ThoiGianBatDau = COALESCE(@ThoiGianBatDau, @LucNay);

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaKyThuatTrongCa(@MaNhanVien, @MaCumRap, @LucNay) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @LoaiThietBi IS NULL OR @LoaiThietBi = N'' OR LEN(@LoaiThietBi) > 50 OR LEN(@MoTa) > 300
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        ELSE IF @ThoiGianBatDau > DATEADD(MINUTE, 1, @LucNay)
            SET @MaKetQua = 'THOI_GIAN_KHONG_HOP_LE';
        ELSE IF NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU WITH (UPDLOCK, HOLDLOCK)
                            WHERE MaPhong = @MaPhong AND MaCumRap = @MaCumRap)
            SET @MaKetQua = 'KHONG_TIM_THAY_PHONG';
        ELSE IF EXISTS (SELECT 1 FROM dbo.BAO_TRI_PHONG
                        WHERE MaPhong = @MaPhong AND LoaiThietBi = @LoaiThietBi AND TrangThai = N'Đang bảo trì')
            SET @MaKetQua = 'DA_CO_PHIEU';

        IF @MaKetQua = 'OK'
        BEGIN
            INSERT INTO dbo.BAO_TRI_PHONG (MaPhong, MaNhanVien, LoaiThietBi, ThoiGianBatDau, MoTa)
            VALUES (@MaPhong, @MaNhanVien, @LoaiThietBi, @ThoiGianBatDau, @MoTa);

            UPDATE dbo.PHONG_CHIEU SET TrangThai = N'Bảo trì' WHERE MaPhong = @MaPhong;

            SELECT @SoSuat = COUNT(*) FROM dbo.SUAT_CHIEU
            WHERE MaPhong = @MaPhong AND TrangThai = N'Mở bán' AND ThoiGianKetThuc > @LucNay;

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @SoSuat = 0;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @SoSuat AS SoSuatSapChieu;
END;
GO

/* ---------- 4. Hoan tat phieu bao tri (KT2) ----------
   Ma ket qua: OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_PHIEU, PHIEU_DA_HOAN_TAT, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_HoanTatBaoTriPhong
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaBaoTriPhong INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaPhong INT, @TrangThai NVARCHAR(20);

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaKyThuatTrongCa(@MaNhanVien, @MaCumRap, @LucNay) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            SELECT @MaPhong = pc.MaPhong
            FROM dbo.BAO_TRI_PHONG bt
            JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = bt.MaPhong
            WHERE bt.MaBaoTriPhong = @MaBaoTriPhong AND pc.MaCumRap = @MaCumRap;

            IF @MaPhong IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
            ELSE
            BEGIN
                -- Khoa phong truoc de hai nguoi dong hai phieu cuoi khong bo sot viec mo phong.
                SELECT @MaPhong = MaPhong FROM dbo.PHONG_CHIEU WITH (UPDLOCK, HOLDLOCK) WHERE MaPhong = @MaPhong;
                SELECT @TrangThai = TrangThai FROM dbo.BAO_TRI_PHONG WITH (UPDLOCK) WHERE MaBaoTriPhong = @MaBaoTriPhong;

                IF @TrangThai <> N'Đang bảo trì'
                    SET @MaKetQua = 'PHIEU_DA_HOAN_TAT';
            END;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE dbo.BAO_TRI_PHONG
            SET TrangThai = N'Hoàn tất',
                ThoiGianKetThuc = IIF(ThoiGianBatDau > @LucNay, ThoiGianBatDau, @LucNay)
            WHERE MaBaoTriPhong = @MaBaoTriPhong;

            IF NOT EXISTS (SELECT 1 FROM dbo.BAO_TRI_PHONG WHERE MaPhong = @MaPhong AND TrangThai = N'Đang bảo trì')
                UPDATE dbo.PHONG_CHIEU SET TrangThai = N'Sẵn sàng' WHERE MaPhong = @MaPhong;

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SET @MaKetQua = 'THU_LAI';
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, 0 AS SoSuatSapChieu;
END;
GO

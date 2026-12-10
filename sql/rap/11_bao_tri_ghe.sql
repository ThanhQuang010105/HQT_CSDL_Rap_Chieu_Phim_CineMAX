/* =====================================================================
   CineMaxDB - Bao tri ghe (schema rap - TV1), KT3 va KT4.
     rap.sp_DocBaoTriGhe      : phong, ghe va phieu dang mo cua cum rap.
     rap.sp_BaoTriGhe         : bao hong ghe. Khoa ghe tren cac suat chua
                                chieu con Trong; ghe Dang giu cho/Da ban giu
                                nguyen va tra danh sach ve bi anh huong.
     rap.sp_HoanTatBaoTriGhe  : dong phieu, mo lai ghe.
   Thu tu khoa: TRANG_THAI_GHE truoc, GHE sau (giong rap.sp_GiuGhe) de
   khong deadlock voi giao tac giu ghe.
   Chay sau rap/08 (dung rap.fn_LaKyThuatTrongCa).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ---------- 1. Du lieu man hinh ----------
   Tap 1: MaKetQua. Tap 2: phong. Tap 3: ghe. Tap 4: phieu dang mo. */
CREATE OR ALTER PROCEDURE rap.sp_DocBaoTriGhe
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

    SELECT MaPhong, TenPhong, LoaiPhong
    FROM dbo.PHONG_CHIEU
    WHERE MaCumRap = @MaCumRap
    ORDER BY TenPhong;

    SELECT g.MaGhe, g.MaPhong, CAST(g.Hang AS NVARCHAR(2)) AS Hang, CAST(g.Cot AS INT) AS Cot,
           g.LoaiGhe, g.TrangThai
    FROM dbo.GHE g
    JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
    WHERE p.MaCumRap = @MaCumRap
    ORDER BY g.MaPhong, g.Hang, g.Cot;

    SELECT bt.MaBaoTriGhe, bt.MaGhe, g.MaPhong, bt.ThoiGianBaoHong, bt.MoTa
    FROM dbo.BAO_TRI_GHE bt
    JOIN dbo.GHE g ON g.MaGhe = bt.MaGhe
    JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
    WHERE p.MaCumRap = @MaCumRap AND bt.TrangThai = N'Đang bảo trì'
    ORDER BY bt.ThoiGianBaoHong DESC;
END;
GO

/* ---------- 2. Bao hong ghe (KT3) ----------
   Tap 1: MaKetQua, SoSuatDaKhoa.
   Tap 2 (khi OK): ghe da co nguoi o cac suat chua chieu.
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, KHONG_TIM_THAY_GHE,
     DA_BAO_TRI, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_BaoTriGhe
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaGhe INT,
    @MoTa NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoSuatDaKhoa INT = 0;
    SET @MoTa = NULLIF(TRIM(@MoTa), N'');

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaKyThuatTrongCa(@MaNhanVien, @MaCumRap, @LucNay) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @MoTa IS NULL OR LEN(@MoTa) > 300
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        ELSE IF NOT EXISTS (SELECT 1 FROM dbo.GHE g JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
                            WHERE g.MaGhe = @MaGhe AND p.MaCumRap = @MaCumRap)
            SET @MaKetQua = 'KHONG_TIM_THAY_GHE';
        -- UPDLOCK, HOLDLOCK: hai ky thuat vien khong cung mo hai phieu cho mot ghe.
        ELSE IF EXISTS (SELECT 1 FROM dbo.BAO_TRI_GHE WITH (UPDLOCK, HOLDLOCK)
                        WHERE MaGhe = @MaGhe AND TrangThai = N'Đang bảo trì')
            SET @MaKetQua = 'DA_BAO_TRI';

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE ttg
            SET TrangThaiGhe = 3
            FROM dbo.TRANG_THAI_GHE ttg
            JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = ttg.MaSuatChieu
            WHERE ttg.MaGhe = @MaGhe AND ttg.TrangThaiGhe = 0
              AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianBatDau > @LucNay;
            SET @SoSuatDaKhoa = @@ROWCOUNT;

            UPDATE dbo.GHE SET TrangThai = N'Bảo trì' WHERE MaGhe = @MaGhe;

            INSERT INTO dbo.BAO_TRI_GHE (MaGhe, MaNhanVien, ThoiGianBaoHong, MoTa)
            VALUES (@MaGhe, @MaNhanVien, @LucNay, @MoTa);

            SELECT @MaKetQua AS MaKetQua, @SoSuatDaKhoa AS SoSuatDaKhoa;

            SELECT v.MaVe, sc.MaSuatChieu, ph.TenPhim, sc.ThoiGianBatDau,
                   CASE ttg.TrangThaiGhe WHEN 1 THEN N'Đang giữ chỗ' ELSE N'Đã bán' END AS TrangThaiGhe
            FROM dbo.TRANG_THAI_GHE ttg
            JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = ttg.MaSuatChieu
            JOIN dbo.PHIM ph ON ph.MaPhim = sc.MaPhim
            LEFT JOIN dbo.VE v ON v.MaSuatChieu = ttg.MaSuatChieu AND v.MaGhe = ttg.MaGhe
                              AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')
            WHERE ttg.MaGhe = @MaGhe AND ttg.TrangThaiGhe IN (1, 2)
              AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianBatDau > @LucNay
            ORDER BY sc.ThoiGianBatDau;

            COMMIT TRANSACTION;
            RETURN;
        END;

        ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SET @MaKetQua = 'THU_LAI';
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, 0 AS SoSuatDaKhoa;
END;
GO

/* ---------- 3. Hoan tat bao tri ghe (KT4) ----------
   Ma ket qua: OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_PHIEU, PHIEU_DA_HOAN_TAT, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_HoanTatBaoTriGhe
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaBaoTriGhe INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaGhe INT, @TrangThai NVARCHAR(20), @SoSuatDaMo INT = 0;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaKyThuatTrongCa(@MaNhanVien, @MaCumRap, @LucNay) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            SELECT @MaGhe = bt.MaGhe, @TrangThai = bt.TrangThai
            FROM dbo.BAO_TRI_GHE bt WITH (UPDLOCK, HOLDLOCK)
            JOIN dbo.GHE g ON g.MaGhe = bt.MaGhe
            JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
            WHERE bt.MaBaoTriGhe = @MaBaoTriGhe AND p.MaCumRap = @MaCumRap;

            IF @MaGhe IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
            ELSE IF @TrangThai <> N'Đang bảo trì'
                SET @MaKetQua = 'PHIEU_DA_HOAN_TAT';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE ttg
            SET TrangThaiGhe = 0
            FROM dbo.TRANG_THAI_GHE ttg
            JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = ttg.MaSuatChieu
            WHERE ttg.MaGhe = @MaGhe AND ttg.TrangThaiGhe = 3
              AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianKetThuc > @LucNay;
            SET @SoSuatDaMo = @@ROWCOUNT;

            UPDATE dbo.GHE SET TrangThai = N'Hoạt động' WHERE MaGhe = @MaGhe;

            UPDATE dbo.BAO_TRI_GHE
            SET TrangThai = N'Hoàn tất', ThoiGianHoanTat = @LucNay
            WHERE MaBaoTriGhe = @MaBaoTriGhe;

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @SoSuatDaMo = 0;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @SoSuatDaMo AS SoSuatDaMo;
END;
GO

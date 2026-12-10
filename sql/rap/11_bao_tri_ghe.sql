/* =====================================================================
   CineMaxDB - Bao tri ghe (schema rap - TV1), KT3 va KT4.
     rap.sp_DocBaoTriGhe      : phong, ghe va phieu dang mo cua cum rap.
     rap.sp_ChiTietGhe        : mot ghe, phieu dang mo va cac suat sap chieu.
     rap.sp_BaoTriGhe         : bao hong ghe. Khoa ghe tren cac suat chua
                                chieu con Trong; ghe Dang giu cho/Da ban giu
                                nguyen va tra danh sach ve bi anh huong.
     rap.sp_CapNhatMoTaBaoTriGhe : sua mo ta phieu dang mo (tao phieu neu chua co).
     rap.sp_HoanTatBaoTriGhe  : mo lai ghe theo MaGhe, dong phieu dang mo neu co.
   Thu tu khoa: TRANG_THAI_GHE truoc, GHE sau (giong rap.sp_GiuGhe) de
   khong deadlock voi giao tac giu ghe.
   Chay sau dv/16 (dung dv.fn_QuyenNhanVienTrongCa: ky thuat dang trong ca tai cum rap).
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
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
                   WHERE LoaiNghiepVu = N'Kỹ thuật' AND MaCumRap = @MaCumRap)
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

    -- Doc theo GHE: ghe du lieu mau dat san 'Bảo trì' khong co phieu van
    -- hien de hoan tat (MaBaoTriGhe, ThoiGianBaoHong NULL).
    SELECT bt.MaBaoTriGhe, g.MaGhe, g.MaPhong, bt.ThoiGianBaoHong, bt.MoTa
    FROM dbo.GHE g
    JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
    LEFT JOIN dbo.BAO_TRI_GHE bt ON bt.MaGhe = g.MaGhe AND bt.TrangThai = N'Đang bảo trì'
    WHERE p.MaCumRap = @MaCumRap AND g.TrangThai = N'Bảo trì'
    ORDER BY CASE WHEN bt.ThoiGianBaoHong IS NULL THEN 1 ELSE 0 END, bt.ThoiGianBaoHong DESC, g.MaGhe;
END;
GO

/* ---------- 1b. Chi tiet mot ghe ----------
   Tap 1: MaKetQua (OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_GHE).
   Tap 2: thong tin ghe, phong va phieu bao tri dang mo (neu co).
   Tap 3: cac suat Mo ban chua ket thuc cua phong, kem trang thai ghe o tung
          suat va ve dang giu/da ban (neu co). Chi doc, khong khoa. */
CREATE OR ALTER PROCEDURE rap.sp_ChiTietGhe
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaGhe INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
                   WHERE LoaiNghiepVu = N'Kỹ thuật' AND MaCumRap = @MaCumRap)
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;
    IF NOT EXISTS (SELECT 1 FROM dbo.GHE g JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
                   WHERE g.MaGhe = @MaGhe AND p.MaCumRap = @MaCumRap)
    BEGIN
        SELECT 'KHONG_TIM_THAY_GHE' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;

    SELECT g.MaGhe, CAST(g.Hang AS NVARCHAR(2)) AS Hang, CAST(g.Cot AS INT) AS Cot, g.LoaiGhe, g.TrangThai,
           p.TenPhong, p.LoaiPhong, bt.ThoiGianBaoHong, bt.MoTa, nv.HoTen AS NguoiBaoHong
    FROM dbo.GHE g
    JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
    LEFT JOIN dbo.BAO_TRI_GHE bt ON bt.MaGhe = g.MaGhe AND bt.TrangThai = N'Đang bảo trì'
    LEFT JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = bt.MaNhanVien
    WHERE g.MaGhe = @MaGhe;

    SELECT TOP (30) sc.MaSuatChieu, ph.TenPhim, sc.ThoiGianBatDau,
           -- Giong so do ban ve (rap/04): ghe goc Bao tri thi o Trong van hien Bao tri.
           CASE WHEN ttg.TrangThaiGhe = 0 AND g.TrangThai = N'Bảo trì' THEN N'Bảo trì'
                ELSE CASE ttg.TrangThaiGhe WHEN 0 THEN N'Trống' WHEN 1 THEN N'Đang giữ chỗ'
                                      WHEN 2 THEN N'Đã bán' WHEN 3 THEN N'Bảo trì' ELSE N'Chưa tạo' END
           END AS TrangThaiGhe,
           v.MaVe
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.GHE g ON g.MaPhong = sc.MaPhong AND g.MaGhe = @MaGhe
    JOIN dbo.PHIM ph ON ph.MaPhim = sc.MaPhim
    LEFT JOIN dbo.TRANG_THAI_GHE ttg ON ttg.MaSuatChieu = sc.MaSuatChieu AND ttg.MaGhe = @MaGhe
    LEFT JOIN dbo.VE v ON v.MaSuatChieu = sc.MaSuatChieu AND v.MaGhe = @MaGhe
                      AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')
    WHERE sc.TrangThai = N'Mở bán' AND sc.ThoiGianKetThuc > @LucNay
    ORDER BY sc.ThoiGianBatDau;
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

        IF NOT EXISTS (SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
                   WHERE LoaiNghiepVu = N'Kỹ thuật' AND MaCumRap = @MaCumRap)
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
        ELSE IF EXISTS (SELECT 1 FROM dbo.GHE WHERE MaGhe = @MaGhe AND TrangThai = N'Bảo trì')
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

/* ---------- 2b. Cap nhat mo ta khi ghe dang bao tri ----------
   Chi sua MoTa cua phieu dang mo, khong dong/mo lai ghe nen khong co khoang
   ghe bi mo ban giua chung. Ghe du lieu mau dat san Bao tri chua co phieu thi
   tao phieu moi (nguoi bao = nhan vien dang thao tac).
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, KHONG_TIM_THAY_GHE,
     GHE_DANG_HOAT_DONG, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_CapNhatMoTaBaoTriGhe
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
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @TrangThaiGhe NVARCHAR(20);
    SET @MoTa = NULLIF(TRIM(@MoTa), N'');

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @TrangThaiGhe = g.TrangThai
        FROM dbo.GHE g
        JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
        WHERE g.MaGhe = @MaGhe AND p.MaCumRap = @MaCumRap;

        IF NOT EXISTS (SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
                   WHERE LoaiNghiepVu = N'Kỹ thuật' AND MaCumRap = @MaCumRap)
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @MoTa IS NULL OR LEN(@MoTa) > 300
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        ELSE IF @TrangThaiGhe IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_GHE';
        ELSE IF @TrangThaiGhe <> N'Bảo trì'
            SET @MaKetQua = 'GHE_DANG_HOAT_DONG';

        IF @MaKetQua = 'OK'
        BEGIN
            -- UPDLOCK, HOLDLOCK: hai nguoi cung luu khong tao hai phieu cho ghe chua co phieu.
            UPDATE dbo.BAO_TRI_GHE WITH (UPDLOCK, HOLDLOCK)
            SET MoTa = @MoTa
            WHERE MaGhe = @MaGhe AND TrangThai = N'Đang bảo trì';

            IF @@ROWCOUNT = 0
                INSERT INTO dbo.BAO_TRI_GHE (MaGhe, MaNhanVien, ThoiGianBaoHong, MoTa)
                VALUES (@MaGhe, @MaNhanVien, @LucNay, @MoTa);

            -- Ghe dang Bao tri thi khong de suat sap chieu nao con Trong (du lieu mau).
            UPDATE ttg
            SET TrangThaiGhe = 3
            FROM dbo.TRANG_THAI_GHE ttg
            JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = ttg.MaSuatChieu
            WHERE ttg.MaGhe = @MaGhe AND ttg.TrangThaiGhe = 0
              AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianBatDau > @LucNay;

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

    SELECT @MaKetQua AS MaKetQua;
END;
GO

/* ---------- 3. Hoan tat bao tri ghe (KT4) ----------
   Ma ket qua: OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_GHE, GHE_DANG_HOAT_DONG, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_HoanTatBaoTriGhe
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaGhe INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @TrangThaiGhe NVARCHAR(20), @SoSuatDaMo INT = 0;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
                   WHERE LoaiNghiepVu = N'Kỹ thuật' AND MaCumRap = @MaCumRap)
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            -- Khoa phieu dang mo cua ghe (giong sp_BaoTriGhe) de hai ky thuat
            -- vien khong cung hoan tat; ghe co the khong co phieu (du lieu mau).
            IF EXISTS (SELECT 1 FROM dbo.BAO_TRI_GHE WITH (UPDLOCK, HOLDLOCK)
                       WHERE MaGhe = @MaGhe AND TrangThai = N'Đang bảo trì')
                SET @TrangThaiGhe = N'Bảo trì';
            ELSE
                SELECT @TrangThaiGhe = g.TrangThai
                FROM dbo.GHE g
                JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
                WHERE g.MaGhe = @MaGhe AND p.MaCumRap = @MaCumRap;

            IF @TrangThaiGhe IS NULL
               OR NOT EXISTS (SELECT 1 FROM dbo.GHE g JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
                              WHERE g.MaGhe = @MaGhe AND p.MaCumRap = @MaCumRap)
                SET @MaKetQua = 'KHONG_TIM_THAY_GHE';
            ELSE IF @TrangThaiGhe <> N'Bảo trì'
                SET @MaKetQua = 'GHE_DANG_HOAT_DONG';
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
            WHERE MaGhe = @MaGhe AND TrangThai = N'Đang bảo trì';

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

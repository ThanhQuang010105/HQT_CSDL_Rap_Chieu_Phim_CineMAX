/* =====================================================================
   CineMaxDB - rap.sp_GiuGhe: giu ghe (schema rap - TV1)
   Nguoi goi: datve.sp_TaoPhieuDat (dung chung kenh Online va Quay).
   Giu tat ca ghe trong danh sach hoac khong giu ghe nao.
   Khong kiem tra gio dong ban: nguoi goi phai kiem tra truoc.
   Doi tham so hoac ma ket qua phai bao TV2, TV3 (KeHoach muc 5).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'rap') IS NULL
    EXEC(N'CREATE SCHEMA rap AUTHORIZATION dbo');
GO

IF TYPE_ID(N'rap.DanhSachGheGiu') IS NULL
    EXEC(N'CREATE TYPE rap.DanhSachGheGiu AS TABLE (
        MaGhe INT NOT NULL PRIMARY KEY
    );');
GO

CREATE OR ALTER PROCEDURE rap.sp_GiuGhe
    @MaSuatChieu INT,
    @DanhSachGhe rap.DanhSachGheGiu READONLY,
    @MaKetQua VARCHAR(32) = NULL OUTPUT,
    @DanhSachGheTrung NVARCHAR(500) = NULL OUTPUT,
    @TraVeResultSet BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'OK';
    SET @DanhSachGheTrung = NULL;

    DECLARE @SoGheCanGiu INT = (SELECT COUNT(*) FROM @DanhSachGhe);
    IF @MaSuatChieu IS NULL OR @MaSuatChieu <= 0 OR @SoGheCanGiu = 0
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        IF @TraVeResultSet = 1
            SELECT @MaKetQua AS MaKetQua, @DanhSachGheTrung AS DanhSachGheTrung;
        RETURN;
    END;

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    DECLARE @MaPhong INT, @TrangThaiSuat NVARCHAR(20), @TrangThaiPhong NVARCHAR(20);

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION rap_GiuGhe_Save;

        SELECT @MaPhong = sc.MaPhong,
               @TrangThaiSuat = sc.TrangThai,
               @TrangThaiPhong = pc.TrangThai
        FROM dbo.SUAT_CHIEU sc WITH (HOLDLOCK)
        JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
        WHERE sc.MaSuatChieu = @MaSuatChieu;

        IF @MaPhong IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
        ELSE IF @TrangThaiSuat <> N'Mở bán'
            SET @MaKetQua = 'SUAT_DA_HUY';
        ELSE IF @TrangThaiPhong = N'Bảo trì'
            SET @MaKetQua = 'PHONG_BAO_TRI';
        ELSE
        BEGIN
            -- Khoa tung dong ghe theo thu tu MaGhe tang dan (UPDLOCK, ROWLOCK)
            -- de chong Lost Update va triet tieu Deadlock giua cac giao dich giu nhieu ghe.
            DECLARE @TrangThaiKhoa TABLE (
                MaGhe INT NOT NULL PRIMARY KEY,
                MaGheHienThi NVARCHAR(10) NULL,
                ThuocPhong BIT NOT NULL,
                TrangThaiGheGoc NVARCHAR(20) NULL,
                TrangThaiSuat TINYINT NULL
            );

            DECLARE @MaGhe INT;
            SELECT @MaGhe = MIN(MaGhe) FROM @DanhSachGhe;

            WHILE @MaGhe IS NOT NULL
            BEGIN
                DECLARE @MaGheHienThi NVARCHAR(10) = NULL,
                        @ThuocPhong BIT = 0,
                        @TrangThaiGheGoc NVARCHAR(20) = NULL,
                        @TrangThaiSuatGhe TINYINT = NULL;

                SELECT @TrangThaiSuatGhe = ttg.TrangThaiGhe
                FROM dbo.TRANG_THAI_GHE ttg WITH (UPDLOCK, ROWLOCK)
                WHERE ttg.MaSuatChieu = @MaSuatChieu AND ttg.MaGhe = @MaGhe;

                SELECT @MaGheHienThi = CONCAT(CAST(g.Hang AS NVARCHAR(2)), g.Cot),
                       @ThuocPhong = CASE WHEN g.MaPhong = @MaPhong THEN 1 ELSE 0 END,
                       @TrangThaiGheGoc = g.TrangThai
                FROM dbo.GHE g WITH (HOLDLOCK)
                WHERE g.MaGhe = @MaGhe;

                INSERT INTO @TrangThaiKhoa (MaGhe, MaGheHienThi, ThuocPhong, TrangThaiGheGoc, TrangThaiSuat)
                VALUES (@MaGhe, @MaGheHienThi, @ThuocPhong, @TrangThaiGheGoc, @TrangThaiSuatGhe);

                SELECT @MaGhe = MIN(MaGhe) FROM @DanhSachGhe WHERE MaGhe > @MaGhe;
            END;

            IF EXISTS (SELECT 1 FROM @TrangThaiKhoa WHERE ThuocPhong = 0 OR TrangThaiSuat IS NULL)
            BEGIN
                SET @MaKetQua = 'GHE_KHONG_HOP_LE';
                SELECT @DanhSachGheTrung = STRING_AGG(COALESCE(MaGheHienThi, CAST(MaGhe AS NVARCHAR(10))), N', ')
                    WITHIN GROUP (ORDER BY MaGhe)
                FROM @TrangThaiKhoa
                WHERE ThuocPhong = 0 OR TrangThaiSuat IS NULL;
            END
            ELSE IF EXISTS (SELECT 1 FROM @TrangThaiKhoa WHERE TrangThaiGheGoc <> N'Hoạt động' OR TrangThaiSuat = 3)
            BEGIN
                SET @MaKetQua = 'GHE_BAO_TRI';
                SELECT @DanhSachGheTrung = STRING_AGG(MaGheHienThi, N', ')
                    WITHIN GROUP (ORDER BY MaGhe)
                FROM @TrangThaiKhoa
                WHERE TrangThaiGheGoc <> N'Hoạt động' OR TrangThaiSuat = 3;
            END
            ELSE IF EXISTS (SELECT 1 FROM @TrangThaiKhoa WHERE TrangThaiSuat <> 0)
            BEGIN
                SET @MaKetQua = 'GHE_DA_CO_NGUOI';
                SELECT @DanhSachGheTrung = STRING_AGG(MaGheHienThi, N', ')
                    WITHIN GROUP (ORDER BY MaGhe)
                FROM @TrangThaiKhoa
                WHERE TrangThaiSuat <> 0;
            END
            ELSE
            BEGIN
                UPDATE ttg
                SET TrangThaiGhe = 1
                FROM dbo.TRANG_THAI_GHE ttg
                JOIN @DanhSachGhe d ON d.MaGhe = ttg.MaGhe
                WHERE ttg.MaSuatChieu = @MaSuatChieu
                  AND ttg.TrangThaiGhe = 0;

                IF @@ROWCOUNT <> @SoGheCanGiu
                    SET @MaKetQua = 'GHE_DA_CO_NGUOI';
            END;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        END
        ELSE
        BEGIN
            IF @TuMoGiaoTac = 1
                ROLLBACK TRANSACTION;
            ELSE
                ROLLBACK TRANSACTION rap_GiuGhe_Save;
        END;

        IF @TraVeResultSet = 1
            SELECT @MaKetQua AS MaKetQua, @DanhSachGheTrung AS DanhSachGheTrung;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SET @MaKetQua = 'THU_LAI';
                SET @DanhSachGheTrung = NULL;
                IF @TraVeResultSet = 1
                    SELECT @MaKetQua AS MaKetQua, @DanhSachGheTrung AS DanhSachGheTrung;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION rap_GiuGhe_Save;
        END;

        THROW;
    END CATCH;
END;
GO

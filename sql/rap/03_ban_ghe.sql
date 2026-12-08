/* =====================================================================
   CineMaxDB - rap.sp_BanGhe: ban ghe dang giu (schema rap - TV1)
   Nguoi goi: datve (thanh toan online) va quay (thu tien tai quay).
   Chuyen Dang giu cho (1) -> Da ban (2). Ban tat ca ghe trong danh sach
   hoac khong ban ghe nao.
   Khong kiem tra han giu cho: nguoi goi phai kiem tra phieu con han va
   xac nhan ghe thuoc phieu do truoc khi goi.
   Ghe bi danh dau bao tri sau khi da giu van ban duoc (KeHoach muc 4.2:
   ghe da co ve thi giu nguyen).
   Phong dang bao tri thi KHONG chot ban, ke ca ghe da giu truoc do.
   Ma ket qua: OK, DU_LIEU_KHONG_HOP_LE, KHONG_TIM_THAY_SUAT, SUAT_DA_HUY,
               PHONG_BAO_TRI, GHE_KHONG_HOP_LE, GHE_CHUA_GIU, THU_LAI.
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

CREATE OR ALTER PROCEDURE rap.sp_BanGhe
    @MaSuatChieu INT,
    @DanhSachGhe rap.DanhSachGheGiu READONLY,
    @MaKetQua VARCHAR(32) = NULL OUTPUT,
    @DanhSachGheLoi NVARCHAR(500) = NULL OUTPUT,
    @TraVeResultSet BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'OK';
    SET @DanhSachGheLoi = NULL;

    DECLARE @SoGheCanBan INT = (SELECT COUNT(*) FROM @DanhSachGhe);
    IF @MaSuatChieu IS NULL OR @MaSuatChieu <= 0 OR @SoGheCanBan = 0
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        IF @TraVeResultSet = 1
            SELECT @MaKetQua AS MaKetQua, @DanhSachGheLoi AS DanhSachGheLoi;
        RETURN;
    END;

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    DECLARE @TrangThaiSuat NVARCHAR(20), @TrangThaiPhong NVARCHAR(20);

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION rap_BanGhe_Save;

        -- Khoa SUAT_CHIEU truoc, TRANG_THAI_GHE sau (cung thu tu voi rap.sp_GiuGhe).
        -- HOLDLOCK: khong cho huy suat hoac mo phieu bao tri phong chen vao giua luc dang ban.
        SELECT @TrangThaiSuat = sc.TrangThai,
               @TrangThaiPhong = pc.TrangThai
        FROM dbo.SUAT_CHIEU sc WITH (HOLDLOCK)
        JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
        WHERE sc.MaSuatChieu = @MaSuatChieu;

        IF @TrangThaiSuat IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
        ELSE IF @TrangThaiSuat <> N'Mở bán'
            SET @MaKetQua = 'SUAT_DA_HUY';
        ELSE IF @TrangThaiPhong = N'Bảo trì'
            SET @MaKetQua = 'PHONG_BAO_TRI';
        ELSE
        BEGIN
            DECLARE @TrangThaiKhoa TABLE (
                MaGhe INT NOT NULL PRIMARY KEY,
                TrangThaiGhe TINYINT NULL      -- NULL = ghe khong co trong suat
            );

            -- Khoa tung dong ghe theo MaGhe tang dan de khong deadlock voi giu/tra ghe.
            DECLARE @MaGhe INT;
            SELECT @MaGhe = MIN(MaGhe) FROM @DanhSachGhe;

            WHILE @MaGhe IS NOT NULL
            BEGIN
                DECLARE @TrangThai TINYINT = NULL;

                SELECT @TrangThai = TrangThaiGhe
                FROM dbo.TRANG_THAI_GHE WITH (UPDLOCK, ROWLOCK)
                WHERE MaSuatChieu = @MaSuatChieu AND MaGhe = @MaGhe;

                INSERT INTO @TrangThaiKhoa (MaGhe, TrangThaiGhe) VALUES (@MaGhe, @TrangThai);

                SELECT @MaGhe = MIN(MaGhe) FROM @DanhSachGhe WHERE MaGhe > @MaGhe;
            END;

            IF EXISTS (SELECT 1 FROM @TrangThaiKhoa WHERE TrangThaiGhe IS NULL)
                SET @MaKetQua = 'GHE_KHONG_HOP_LE';
            ELSE IF EXISTS (SELECT 1 FROM @TrangThaiKhoa WHERE TrangThaiGhe <> 1)
                SET @MaKetQua = 'GHE_CHUA_GIU';

            IF @MaKetQua <> 'OK'
            BEGIN
                SELECT @DanhSachGheLoi = STRING_AGG(
                           COALESCE(CONCAT(g.Hang, g.Cot), CAST(k.MaGhe AS NVARCHAR(10))), N', ')
                           WITHIN GROUP (ORDER BY k.MaGhe)
                FROM @TrangThaiKhoa k
                LEFT JOIN dbo.GHE g ON g.MaGhe = k.MaGhe
                WHERE k.TrangThaiGhe IS NULL OR k.TrangThaiGhe <> 1;
            END
            ELSE
            BEGIN
                UPDATE ttg
                SET TrangThaiGhe = 2
                FROM dbo.TRANG_THAI_GHE ttg
                JOIN @DanhSachGhe d ON d.MaGhe = ttg.MaGhe
                WHERE ttg.MaSuatChieu = @MaSuatChieu
                  AND ttg.TrangThaiGhe = 1;

                IF @@ROWCOUNT <> @SoGheCanBan
                    SET @MaKetQua = 'GHE_CHUA_GIU';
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
                ROLLBACK TRANSACTION rap_BanGhe_Save;
        END;

        IF @TraVeResultSet = 1
            SELECT @MaKetQua AS MaKetQua, @DanhSachGheLoi AS DanhSachGheLoi;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SET @MaKetQua = 'THU_LAI';
                SET @DanhSachGheLoi = NULL;
                IF @TraVeResultSet = 1
                    SELECT @MaKetQua AS MaKetQua, @DanhSachGheLoi AS DanhSachGheLoi;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION rap_BanGhe_Save;
        END;

        THROW;
    END CATCH;
END;
GO

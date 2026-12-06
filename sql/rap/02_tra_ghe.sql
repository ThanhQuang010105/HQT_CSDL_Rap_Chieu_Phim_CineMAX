/* =====================================================================
   CineMaxDB - Stub hop dong tra ghe (schema rap - TV1 so huu)
   Muc dich: cho phep schema datve (het han giu cho, huy giu cho, huy ve)
             va schema quay tra ghe ve trang thai Trong (0) dung kien truc
             trong docs/kien-truc.md va KeHoach muc 5 (Quy tac stub).
   Khi TV1 hoan thien ban chinh thuc: giu nguyen chu ky SP nay.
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

CREATE OR ALTER PROCEDURE rap.sp_TraGhe
    @MaSuatChieu INT,
    @DanhSachGhe rap.DanhSachGheGiu READONLY,
    @TrangThaiHopLe TINYINT = 1, -- 1 = Dang giu cho (het han/huy giu), 2 = Da ban (huy ve)
    @MaKetQua VARCHAR(32) = NULL OUTPUT,
    @SoGheDaTra INT = 0 OUTPUT,
    @TraVeResultSet BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'OK';
    SET @SoGheDaTra = 0;

    DECLARE @SoGheCanTra INT = (SELECT COUNT(*) FROM @DanhSachGhe);
    IF @MaSuatChieu IS NULL OR @MaSuatChieu <= 0
       OR @TrangThaiHopLe NOT IN (1, 2)
       OR @SoGheCanTra = 0
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        IF @TraVeResultSet = 1
            SELECT @MaKetQua AS MaKetQua, @SoGheDaTra AS SoGheDaTra;
        RETURN;
    END;

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION rap_TraGhe_Save;

        -- Khoa tung dong ghe theo cung thu tu MaGhe tang dan (UPDLOCK, ROWLOCK)
        -- voi rap.sp_GiuGhe de tranh Deadlock giua luong giu ghe va luong tra ghe.
        DECLARE @MaGhe INT;
        SELECT @MaGhe = MIN(MaGhe) FROM @DanhSachGhe;

        WHILE @MaGhe IS NOT NULL
        BEGIN
            DECLARE @TrangThaiHienTai TINYINT = NULL;
            SELECT @TrangThaiHienTai = ttg.TrangThaiGhe
            FROM dbo.TRANG_THAI_GHE ttg WITH (UPDLOCK, ROWLOCK)
            WHERE ttg.MaSuatChieu = @MaSuatChieu AND ttg.MaGhe = @MaGhe;

            SELECT @MaGhe = MIN(MaGhe) FROM @DanhSachGhe WHERE MaGhe > @MaGhe;
        END;

        -- Chi tra ve Trong (0) cac ghe dang o dung trang thai cho phep va ghe goc dang Hoat dong
        -- (tuyet doi khong ghi de ghe dang Bao tri = 3 hoac ghe da duoc ban khi dang don giu cho).
        UPDATE ttg
        SET TrangThaiGhe = 0
        FROM dbo.TRANG_THAI_GHE ttg
        JOIN @DanhSachGhe d ON d.MaGhe = ttg.MaGhe
        JOIN dbo.GHE g ON g.MaGhe = ttg.MaGhe
        WHERE ttg.MaSuatChieu = @MaSuatChieu
          AND ttg.TrangThaiGhe = @TrangThaiHopLe
          AND g.TrangThai = N'Hoạt động';

        SET @SoGheDaTra = @@ROWCOUNT;

        IF @TuMoGiaoTac = 1
            COMMIT TRANSACTION;

        IF @TraVeResultSet = 1
            SELECT @MaKetQua AS MaKetQua, @SoGheDaTra AS SoGheDaTra;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SET @MaKetQua = 'THU_LAI';
                SET @SoGheDaTra = 0;
                IF @TraVeResultSet = 1
                    SELECT @MaKetQua AS MaKetQua, @SoGheDaTra AS SoGheDaTra;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION rap_TraGhe_Save;
        END;

        THROW;
    END CATCH;
END;
GO

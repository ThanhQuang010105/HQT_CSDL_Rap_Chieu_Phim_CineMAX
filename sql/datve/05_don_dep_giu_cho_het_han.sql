/* =====================================================================
   CineMaxDB - Thu tuc don dep phieu giu cho het han 10 phut (TV2)
   Phu trach: TV2 (schema datve), goi hop dong rap.sp_TraGhe (TV1).
   Chay SAU 01_taoCSDL.sql va rap/02_tra_ghe.sql.

   Cap nhat nhat quan trong cung giao tac khi phieu qua ThoiGianHetHan:
     - dbo.VE:             Chua xuat -> Da huy (giai phong UX_VE_Suat_Ghe_ConHieuLuc)
     - dbo.HOA_DON:        Cho thanh toan -> Da huy
     - dbo.DAT_VE:         Dang giu cho -> Het han
     - dbo.TRANG_THAI_GHE: 1 (Dang giu cho) -> 0 (Trong) qua rap.sp_TraGhe
   Thu tu khoa nhat quan: DAT_VE (MaDatVe ASC) -> HOA_DON -> TRANG_THAI_GHE (MaGhe ASC).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_DonDepGiuChoHetHan
    @MaSuatChieu INT = NULL,
    @MaDatVe INT = NULL,
    @SoPhieuDaXuLy INT = 0 OUTPUT,
    @SoGheDaTra INT = 0 OUTPUT,
    @TraVeResultSet BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @SoPhieuDaXuLy = 0;
    SET @SoGheDaTra = 0;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    -- Doc nhanh danh sach MaDatVe ung vien da qua han (dung IX_DAT_VE_DangGiuCho_HetHan)
    -- de khong mo giao tac ghi khi khong co phieu nao het han.
    DECLARE @UngVien TABLE (
        MaDatVe INT NOT NULL PRIMARY KEY
    );

    INSERT INTO @UngVien (MaDatVe)
    SELECT DISTINCT dv.MaDatVe
    FROM dbo.DAT_VE dv
    WHERE dv.TrangThai = N'Đang giữ chỗ'
      AND dv.ThoiGianHetHan <= @LucNay
      AND (@MaDatVe IS NULL OR dv.MaDatVe = @MaDatVe)
      AND (
            @MaSuatChieu IS NULL
         OR EXISTS (
                SELECT 1
                FROM dbo.VE v
                WHERE v.MaDatVe = dv.MaDatVe
                  AND v.MaSuatChieu = @MaSuatChieu
            )
      );

    IF NOT EXISTS (SELECT 1 FROM @UngVien)
    BEGIN
        IF @TraVeResultSet = 1
            SELECT @SoPhieuDaXuLy AS SoPhieuDaXuLy, @SoGheDaTra AS SoGheDaTra;
        RETURN;
    END;

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION sp_DonDepGiuCho_Save;

        DECLARE @GhePhieu TABLE (
            MaSuatChieu INT NOT NULL,
            MaGhe INT NOT NULL,
            PRIMARY KEY (MaSuatChieu, MaGhe)
        );
        DECLARE @GheCanTra rap.DanhSachGheGiu;

        DECLARE @CurMaDatVe INT;
        SELECT @CurMaDatVe = MIN(MaDatVe) FROM @UngVien;

        WHILE @CurMaDatVe IS NOT NULL
        BEGIN
            DECLARE @CurMaHoaDon INT = NULL,
                    @CurTrangThaiPhieu NVARCHAR(30) = NULL,
                    @CurHetHan DATETIME2(0) = NULL;

            -- 1. Khoa dong DAT_VE (UPDLOCK, ROWLOCK) va kiem tra lai trang thai thuc te
            SELECT @CurMaHoaDon = dv.MaHoaDon,
                   @CurTrangThaiPhieu = dv.TrangThai,
                   @CurHetHan = dv.ThoiGianHetHan
            FROM dbo.DAT_VE dv WITH (UPDLOCK, ROWLOCK)
            WHERE dv.MaDatVe = @CurMaDatVe;

            IF @CurTrangThaiPhieu = N'Đang giữ chỗ' AND @CurHetHan <= @LucNay
            BEGIN
                -- 2. Khoa dong HOA_DON (UPDLOCK, ROWLOCK) theo thu tu nhat quan DAT_VE -> HOA_DON
                DECLARE @CurTrangThaiHoaDon NVARCHAR(20) = NULL;
                SELECT @CurTrangThaiHoaDon = hd.TrangThai
                FROM dbo.HOA_DON hd WITH (UPDLOCK, ROWLOCK)
                WHERE hd.MaHoaDon = @CurMaHoaDon;

                IF @CurTrangThaiHoaDon = N'Chờ thanh toán'
                BEGIN
                    -- 3. Thu thap danh sach (MaSuatChieu, MaGhe) dang giu cua phieu
                    DELETE FROM @GhePhieu;

                    INSERT INTO @GhePhieu (MaSuatChieu, MaGhe)
                    SELECT v.MaSuatChieu, v.MaGhe
                    FROM dbo.VE v WITH (UPDLOCK, ROWLOCK)
                    WHERE v.MaDatVe = @CurMaDatVe
                      AND v.TrangThai = N'Chưa xuất';

                    -- 4. Cap nhat nhat quan VE -> HOA_DON -> DAT_VE
                    UPDATE dbo.VE
                    SET TrangThai = N'Đã hủy'
                    WHERE MaDatVe = @CurMaDatVe
                      AND TrangThai = N'Chưa xuất';

                    UPDATE dbo.HOA_DON
                    SET TrangThai = N'Đã hủy'
                    WHERE MaHoaDon = @CurMaHoaDon
                      AND TrangThai = N'Chờ thanh toán';

                    UPDATE dbo.DAT_VE
                    SET TrangThai = N'Hết hạn'
                    WHERE MaDatVe = @CurMaDatVe
                      AND TrangThai = N'Đang giữ chỗ';

                    -- 5. Goi hop dong rap.sp_TraGhe tra ghe 1 -> 0 theo tung suat chieu
                    DECLARE @CurSuat INT;
                    SELECT @CurSuat = MIN(MaSuatChieu) FROM @GhePhieu;

                    WHILE @CurSuat IS NOT NULL
                    BEGIN
                        DELETE FROM @GheCanTra;

                        INSERT INTO @GheCanTra (MaGhe)
                        SELECT gp.MaGhe
                        FROM @GhePhieu gp
                        WHERE gp.MaSuatChieu = @CurSuat
                          AND NOT EXISTS (
                              SELECT 1
                              FROM dbo.VE vOther
                              WHERE vOther.MaSuatChieu = gp.MaSuatChieu
                                AND vOther.MaGhe = gp.MaGhe
                                AND vOther.TrangThai IN (N'Chưa xuất', N'Đã xuất')
                          );

                        IF EXISTS (SELECT 1 FROM @GheCanTra)
                        BEGIN
                            DECLARE @KetQuaTra VARCHAR(32) = NULL,
                                    @DemGhe INT = 0;

                            EXEC rap.sp_TraGhe
                                @MaSuatChieu = @CurSuat,
                                @DanhSachGhe = @GheCanTra,
                                @TrangThaiHopLe = 1,
                                @MaKetQua = @KetQuaTra OUTPUT,
                                @SoGheDaTra = @DemGhe OUTPUT,
                                @TraVeResultSet = 0;

                            SET @SoGheDaTra += ISNULL(@DemGhe, 0);
                        END;

                        SELECT @CurSuat = MIN(MaSuatChieu) FROM @GhePhieu WHERE MaSuatChieu > @CurSuat;
                    END;

                    SET @SoPhieuDaXuLy += 1;
                END;
            END;

            SELECT @CurMaDatVe = MIN(MaDatVe) FROM @UngVien WHERE MaDatVe > @CurMaDatVe;
        END;

        IF @TuMoGiaoTac = 1
            COMMIT TRANSACTION;

        IF @TraVeResultSet = 1
            SELECT @SoPhieuDaXuLy AS SoPhieuDaXuLy, @SoGheDaTra AS SoGheDaTra;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_DonDepGiuCho_Save;
        END;

        THROW;
    END CATCH;
END;
GO

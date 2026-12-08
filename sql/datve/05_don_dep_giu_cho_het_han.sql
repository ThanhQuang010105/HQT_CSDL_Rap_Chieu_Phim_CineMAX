/* =====================================================================
   CineMaxDB - Bang phien khach vang lai & don dep giu cho het han (TV2)
   Phu trach: TV2 (schema datve), goi hop dong rap.sp_TraGhe (TV1).
   Chay SAU 01_taoCSDL.sql va rap/02_tra_ghe.sql.

   Chi xu ly phieu kenh Online (KenhDat = N'Online') thuoc pham vi TV2,
   khong cham vao phieu kenh Quay (TV3) hay hoa don co don dich vu dang hoat dong:
     - dbo.VE:                      Chua xuat -> Da huy (giai phong UX_VE_Suat_Ghe_ConHieuLuc)
     - dbo.HOA_DON:                 Cho thanh toan -> Da huy
     - dbo.DAT_VE:                  Dang giu cho -> Het han
     - datve.PHIEN_PHIEU_VANG_LAI:  Xoa token phien giu cho het han
     - dbo.TRANG_THAI_GHE:          1 (Dang giu cho) -> 0 (Trong) hoac 3 (Bao tri) qua rap.sp_TraGhe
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

IF OBJECT_ID(N'datve.PHIEN_PHIEU_VANG_LAI', N'U') IS NULL
BEGIN
    CREATE TABLE datve.PHIEN_PHIEU_VANG_LAI (
        MaDatVe      INT NOT NULL,
        MaBiMatHash  VARBINARY(32) NOT NULL,
        CONSTRAINT PK_DATVE_PHIEN_PHIEU_VANG_LAI PRIMARY KEY (MaDatVe),
        CONSTRAINT FK_DATVE_PPVL_DAT_VE FOREIGN KEY (MaDatVe) REFERENCES dbo.DAT_VE(MaDatVe)
    );
END;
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

    -- Doc nhanh danh sach MaDatVe ung vien da qua han cua kenh Online (dung IX_DAT_VE_DangGiuCho_HetHan)
    -- de khong cham vao phieu kenh Quay (TV3) va khong mo giao tac ghi khi khong co phieu het han.
    DECLARE @UngVien TABLE (
        MaDatVe INT NOT NULL PRIMARY KEY
    );

    INSERT INTO @UngVien (MaDatVe)
    SELECT DISTINCT dv.MaDatVe
    FROM dbo.DAT_VE dv
    WHERE dv.KenhDat = N'Online'
      AND dv.TrangThai = N'Đang giữ chỗ'
      AND dv.ThoiGianHetHan <= @LucNay
      AND (@MaDatVe IS NULL OR dv.MaDatVe = @MaDatVe)
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.DON_HANG_DICH_VU dhdv
          WHERE dhdv.MaHoaDon = dv.MaHoaDon
            AND dhdv.TrangThai <> N'Đã hủy'
      )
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
                    @CurKenhDat NVARCHAR(10) = NULL,
                    @CurTrangThaiPhieu NVARCHAR(30) = NULL,
                    @CurHetHan DATETIME2(0) = NULL;

            -- 1. Khoa dong DAT_VE (UPDLOCK, ROWLOCK) va kiem tra lai trang thai thuc te
            SELECT @CurMaHoaDon = dv.MaHoaDon,
                   @CurKenhDat = dv.KenhDat,
                   @CurTrangThaiPhieu = dv.TrangThai,
                   @CurHetHan = dv.ThoiGianHetHan
            FROM dbo.DAT_VE dv WITH (UPDLOCK, ROWLOCK)
            WHERE dv.MaDatVe = @CurMaDatVe;

            IF @CurKenhDat = N'Online' AND @CurTrangThaiPhieu = N'Đang giữ chỗ' AND @CurHetHan <= @LucNay
            BEGIN
                -- 2. Khoa dong HOA_DON (UPDLOCK, ROWLOCK) theo thu tu nhat quan DAT_VE -> HOA_DON
                DECLARE @CurTrangThaiHoaDon NVARCHAR(20) = NULL;
                SELECT @CurTrangThaiHoaDon = hd.TrangThai
                FROM dbo.HOA_DON hd WITH (UPDLOCK, ROWLOCK)
                WHERE hd.MaHoaDon = @CurMaHoaDon;

                IF @CurTrangThaiHoaDon = N'Chờ thanh toán'
                   AND NOT EXISTS (
                       SELECT 1
                       FROM dbo.DON_HANG_DICH_VU dhdv WITH (UPDLOCK, ROWLOCK)
                       WHERE dhdv.MaHoaDon = @CurMaHoaDon
                         AND dhdv.TrangThai <> N'Đã hủy'
                   )
                BEGIN
                    -- 3. Thu thap danh sach (MaSuatChieu, MaGhe) dang giu cua phieu
                    DELETE FROM @GhePhieu;

                    INSERT INTO @GhePhieu (MaSuatChieu, MaGhe)
                    SELECT v.MaSuatChieu, v.MaGhe
                    FROM dbo.VE v WITH (UPDLOCK, ROWLOCK)
                    WHERE v.MaDatVe = @CurMaDatVe
                      AND v.TrangThai = N'Chưa xuất';

                    -- 4. Cap nhat nhat quan VE -> HOA_DON -> DAT_VE -> xoa token phien vang lai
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

                    DELETE FROM datve.PHIEN_PHIEU_VANG_LAI
                    WHERE MaDatVe = @CurMaDatVe;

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

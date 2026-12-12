/* =====================================================================
   CineMaxDB - Don dep giu cho het han kenh Online (TV2)
   Phu trach: TV2 (schema datve), goi rap.sp_TraGhe (TV1) va datve.sp_HuyDonMonKemVeOnline.
   Chay SAU 01_taoCSDL.sql, rap/02_tra_ghe.sql va datve/05a_phien_va_huy_mon_online.sql.

   Chi xu ly phieu kenh Online (KenhDat = N'Online') thuoc pham vi TV2,
   khong cham vao phieu kenh Quay (TV3):
     - dbo.VE:                      Chua xuat -> Da huy (giai phong UX_VE_Suat_Ghe_ConHieuLuc)
     - dbo.TRANG_THAI_GHE:          1 (Dang giu cho) -> 0 (Trong) hoac 3 (Bao tri) qua rap.sp_TraGhe
     - dbo.DON_HANG_DICH_VU:        Cho thanh toan -> Da huy + hoan dbo.TON_KHO & ghi dbo.BIEN_DONG_KHO dung 1 lan
     - dbo.DAT_VE:                  Dang giu cho -> Het han
     - dbo.HOA_DON:                 Cho thanh toan -> Da huy
     - datve.PHIEN_PHIEU_VANG_LAI:  Xoa token phien giu cho het han
   Thu tu khoa nhat quan toan nhom:
     HOA_DON (MaHoaDon ASC) -> DAT_VE -> VE -> TRANG_THAI_GHE (MaGhe ASC) -> DON_HANG_DICH_VU -> TON_KHO (MaSanPham ASC).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE datve.sp_DonDepGiuChoHetHan
    @MaSuatChieu INT = NULL,
    @MaDatVe INT = NULL,
    @SoPhieuDaXuLy INT = 0 OUTPUT,
    @SoGheDaTra INT = 0 OUTPUT,
    @TraVeResultSet BIT = 0,
    @HuyChuDong BIT = 0,
    @MaKetQua VARCHAR(32) = NULL OUTPUT,
    @MoPhongHetHan BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'OK';
    IF (@HuyChuDong = 1 OR @MoPhongHetHan = 1) AND ISNULL(@MaDatVe, 0) <= 0
        THROW 50001, N'Huy chu dong bat buoc chi dinh mot phieu.', 1;

    SET @SoPhieuDaXuLy = 0;
    SET @SoGheDaTra = 0;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    -- Doc nhanh danh sach ung vien da qua han cua kenh Online (dung IX_DAT_VE_DangGiuCho_HetHan)
    -- de khong cham vao phieu kenh Quay (TV3) va khong mo giao tac ghi khi khong co phieu het han.
    DECLARE @UngVien TABLE (
        MaHoaDon INT NOT NULL PRIMARY KEY,
        MaDatVe INT NOT NULL
    );

    INSERT INTO @UngVien (MaHoaDon, MaDatVe)
    SELECT DISTINCT dv.MaHoaDon, dv.MaDatVe
    FROM dbo.DAT_VE dv
    WHERE dv.KenhDat = N'Online'
      AND dv.TrangThai = N'Đang giữ chỗ'
      AND (@HuyChuDong = 1 OR dv.ThoiGianHetHan <= @LucNay)
      AND (@MaDatVe IS NULL OR dv.MaDatVe = @MaDatVe)
      AND (@HuyChuDong = 1 OR NOT EXISTS (
          SELECT 1
          FROM dbo.DON_HANG_DICH_VU dhdv
          WHERE dhdv.MaHoaDon = dv.MaHoaDon
            AND dhdv.TrangThai IN (N'Đã thanh toán', N'Đã giao')
      ))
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

        DECLARE @CurMaHoaDon INT;
        SELECT @CurMaHoaDon = MIN(MaHoaDon) FROM @UngVien;

        WHILE @CurMaHoaDon IS NOT NULL
        BEGIN
            DECLARE @CurMaDatVe INT = NULL,
                    @CurKenhDat NVARCHAR(10) = NULL,
                    @CurTrangThaiPhieu NVARCHAR(30) = NULL,
                    @CurHetHan DATETIME2(0) = NULL,
                    @CurTrangThaiHoaDon NVARCHAR(20) = NULL,
                    @PhieuHopLe BIT = 1,
                    @SoGhePhieu INT = 0,
                    @KetQuaMon VARCHAR(32) = NULL;

            SELECT @CurMaDatVe = MaDatVe FROM @UngVien WHERE MaHoaDon = @CurMaHoaDon;

            SAVE TRANSACTION sp_DonDep_One;

            -- 1. Khoa theo thu tu nhat quan toan nhom: HOA_DON truoc, DAT_VE sau.
            SELECT @CurTrangThaiHoaDon = hd.TrangThai
            FROM dbo.HOA_DON hd WITH (UPDLOCK, HOLDLOCK)
            WHERE hd.MaHoaDon = @CurMaHoaDon
              AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaHoaDon = hd.MaHoaDon AND d.KenhDat = N'Online');

            SELECT @CurKenhDat = dv.KenhDat,
                   @CurTrangThaiPhieu = dv.TrangThai,
                   @CurHetHan = dv.ThoiGianHetHan
            FROM dbo.DAT_VE dv WITH (UPDLOCK, HOLDLOCK)
            WHERE dv.MaDatVe = @CurMaDatVe
              AND dv.MaHoaDon = @CurMaHoaDon AND dv.KenhDat = N'Online';

            -- Lay lai gio may chu SAU khi giu du khoa HOA_DON + DAT_VE.
            SET @LucNay = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

            IF @CurKenhDat = N'Online'
               AND @CurTrangThaiPhieu = N'Đang giữ chỗ'
               AND @CurTrangThaiHoaDon = N'Chờ thanh toán'
               AND (@HuyChuDong = 1 OR @CurHetHan <= @LucNay)
            BEGIN
                -- 2. Thu thap va huy cac ve dang giu cua phieu
                DELETE FROM @GhePhieu;

                INSERT INTO @GhePhieu (MaSuatChieu, MaGhe)
                SELECT v.MaSuatChieu, v.MaGhe
                FROM dbo.VE v WITH (UPDLOCK, ROWLOCK)
                WHERE v.MaDatVe = @CurMaDatVe
                  AND v.TrangThai = N'Chưa xuất'
                  AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = v.MaDatVe AND d.KenhDat = N'Online');

                UPDATE dbo.VE
                SET TrangThai = N'Đã hủy'
                WHERE MaDatVe = @CurMaDatVe
                  AND TrangThai = N'Chưa xuất'
                  AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @CurMaDatVe AND d.KenhDat = N'Online');

                -- 3. Goi hop dong rap.sp_TraGhe tra ghe 1 -> 0 (hoac 3 neu bao tri) theo tung suat chieu.
                -- Phai tra OK va DU so ghe can tra; neu khong -> hoan tac phieu nay, khong hoan kho/khong huy hoa don.
                DECLARE @CurSuat INT = (SELECT MIN(MaSuatChieu) FROM @GhePhieu);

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

                    DECLARE @SoGheCanTra INT = (SELECT COUNT(*) FROM @GheCanTra);
                    IF @SoGheCanTra > 0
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

                        IF ISNULL(@KetQuaTra, '') <> 'OK' OR ISNULL(@DemGhe, 0) <> @SoGheCanTra
                        BEGIN
                            SET @MaKetQua = 'TRA_GHE_THAT_BAI';
                            SET @PhieuHopLe = 0;
                            BREAK;
                        END;

                        SET @SoGhePhieu += @DemGhe;
                    END;

                    SELECT @CurSuat = MIN(MaSuatChieu) FROM @GhePhieu WHERE MaSuatChieu > @CurSuat;
                END;

                -- 4. Huy don mon mua kem (neu co) + hoan kho dung 1 lan trong cung giao tac
                IF @PhieuHopLe = 1
                BEGIN
                    EXEC datve.sp_HuyDonMonKemVeOnline
                        @MaHoaDon = @CurMaHoaDon,
                        @LucNay = @LucNay,
                        @MaKetQua = @KetQuaMon OUTPUT;

                    IF ISNULL(@KetQuaMon, '') <> 'OK'
                    BEGIN
                        SET @MaKetQua = @KetQuaMon;
                        SET @PhieuHopLe = 0;
                    END;
                END;

                -- 5. Chot trang thai DAT_VE -> Het han, HOA_DON -> Da huy, xoa token phien vang lai
                IF @PhieuHopLe = 1
                BEGIN
                    UPDATE dbo.DAT_VE
                    SET TrangThai = CASE WHEN @MoPhongHetHan = 1 OR @CurHetHan <= @LucNay THEN N'Hết hạn' ELSE N'Đã hủy' END
                    WHERE MaDatVe = @CurMaDatVe
                      AND TrangThai = N'Đang giữ chỗ' AND KenhDat = N'Online';

                    EXEC quay.sp_HuyHoaDonOnline @MaDatVe = @CurMaDatVe,
                        @MaHoaDon = @CurMaHoaDon, @MaKetQua = @KetQuaMon OUTPUT;
                    IF @KetQuaMon <> 'OK'
                        THROW 50002, N'Khong the huy hoa don online.', 1;

                    -- Giu token cho phieu huy chu dong de retry idempotent. Phieu het han xoa token.
                    IF @MoPhongHetHan = 1 OR @CurHetHan <= @LucNay
                        DELETE FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe = @CurMaDatVe;

                    SET @SoPhieuDaXuLy += 1;
                    SET @SoGheDaTra += @SoGhePhieu;
                END
                ELSE
                BEGIN
                    -- Hoan tac toan bo thay doi cua rieng phieu nay de giu dong bo ghe - ve - kho - hoa don.
                    ROLLBACK TRANSACTION sp_DonDep_One;
                END;
            END;

            SELECT @CurMaHoaDon = MIN(MaHoaDon) FROM @UngVien WHERE MaHoaDon > @CurMaHoaDon;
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

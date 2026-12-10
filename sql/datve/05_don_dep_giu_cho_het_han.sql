/* =====================================================================
   CineMaxDB - Bang phien khach vang lai & don dep giu cho het han (TV2)
   Phu trach: TV2 (schema datve), goi hop dong rap.sp_TraGhe (TV1).
   Chay SAU 01_taoCSDL.sql va rap/02_tra_ghe.sql.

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

/* ---------------------------------------------------------------------
   Noi bo (TV2): huy don mon mua kem cua mot hoa don Online va hoan kho DUNG MOT LAN.
   - Chi xu ly don "Chờ thanh toán"; khong co don hoac don "Đã hủy" -> OK (idempotent).
   - Don da "Đã thanh toán" hoac "Đã giao" -> DON_MON_KHONG_CHO_THANH_TOAN (khong tu huy hoa don).
   - So luong hoan = SUM(Bán - Hoàn trả) trong dbo.BIEN_DONG_KHO theo tung (MaChiTiet, MaSanPham),
     nen dung ca voi mon le lan combo ke ca khi cong thuc combo thay doi va khong bao gio cong dup kho.
   - Khoa dbo.TON_KHO theo MaSanPham tang dan (cung thu tu voi TV4 & TV3 de chong Deadlock).
   --------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE datve.sp_HuyDonMonKemVeOnline
    @MaHoaDon INT,
    @LucNay DATETIME2(0) = NULL,
    @MaKetQua VARCHAR(32) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'OK';

    IF @MaHoaDon IS NULL OR @MaHoaDon <= 0
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        RETURN;
    END;

    IF @LucNay IS NULL
        SET @LucNay = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    DECLARE @CanHoan TABLE (
        MaChiTiet INT NOT NULL,
        MaSanPham INT NOT NULL,
        SoLuong BIGINT NOT NULL,
        PRIMARY KEY (MaChiTiet, MaSanPham)
    );
    DECLARE @TongCanHoan TABLE (
        MaSanPham INT NOT NULL PRIMARY KEY,
        SoLuong BIGINT NOT NULL
    );

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION sp_HuyMonOnline_Save;

        DECLARE @MaDonHang INT = NULL,
                @TrangThaiDon NVARCHAR(20) = NULL,
                @MaCumRap INT = NULL;

        SELECT @MaDonHang = dhdv.MaDonHang,
               @TrangThaiDon = dhdv.TrangThai,
               @MaCumRap = dhdv.MaCumRap
        FROM dbo.DON_HANG_DICH_VU dhdv WITH (UPDLOCK, HOLDLOCK)
        WHERE dhdv.MaHoaDon = @MaHoaDon;

        IF @MaDonHang IS NULL OR @TrangThaiDon = N'Đã hủy'
        BEGIN
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            RETURN;
        END;

        IF @TrangThaiDon <> N'Chờ thanh toán'
        BEGIN
            SET @MaKetQua = 'DON_MON_KHONG_CHO_THANH_TOAN';
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            RETURN;
        END;

        -- Tinh luong da tru thuc te chua hoan theo tung dong don (dung cho ca mon le va combo).
        INSERT INTO @CanHoan (MaChiTiet, MaSanPham, SoLuong)
        SELECT b.MaChiTiet,
               b.MaSanPham,
               SUM(CASE WHEN b.LoaiBienDong = N'Bán' THEN CONVERT(BIGINT, b.SoLuong)
                        ELSE -CONVERT(BIGINT, b.SoLuong) END)
        FROM dbo.BIEN_DONG_KHO b
        JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet = b.MaChiTiet
        WHERE c.MaDonHang = @MaDonHang
          AND b.MaCumRap = @MaCumRap
          AND b.LoaiBienDong IN (N'Bán', N'Hoàn trả')
        GROUP BY b.MaChiTiet, b.MaSanPham
        HAVING SUM(CASE WHEN b.LoaiBienDong = N'Bán' THEN CONVERT(BIGINT, b.SoLuong)
                        ELSE -CONVERT(BIGINT, b.SoLuong) END) > 0;

        INSERT INTO @TongCanHoan (MaSanPham, SoLuong)
        SELECT MaSanPham, SUM(SoLuong)
        FROM @CanHoan
        GROUP BY MaSanPham;

        -- Khoa tung dong ton theo MaSanPham tang dan: cung thu tu voi dv.sp_TaoDonDichVu (TV4) va quay.sp_HuyDonMonKemVe (TV3).
        DECLARE @MaSanPham INT = (SELECT MIN(MaSanPham) FROM @TongCanHoan),
                @Ton INT = NULL,
                @SoLuongHoan BIGINT = NULL;

        WHILE @MaSanPham IS NOT NULL
        BEGIN
            SET @Ton = NULL;
            SELECT @Ton = k.SoLuongTon
            FROM dbo.TON_KHO k WITH (UPDLOCK, HOLDLOCK)
            WHERE k.MaCumRap = @MaCumRap
              AND k.MaSanPham = @MaSanPham;

            SELECT @SoLuongHoan = h.SoLuong
            FROM @TongCanHoan h
            WHERE h.MaSanPham = @MaSanPham;

            IF @Ton IS NULL OR @SoLuongHoan > 2147483647 - @Ton
            BEGIN
                SET @MaKetQua = 'HOAN_KHO_THAT_BAI';
                BREAK;
            END;

            SELECT @MaSanPham = MIN(MaSanPham) FROM @TongCanHoan WHERE MaSanPham > @MaSanPham;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            IF EXISTS (SELECT 1 FROM @TongCanHoan)
            BEGIN
                UPDATE k
                SET SoLuongTon = k.SoLuongTon + CONVERT(INT, h.SoLuong),
                    NgayCapNhat = @LucNay
                FROM dbo.TON_KHO k
                JOIN @TongCanHoan h ON h.MaSanPham = k.MaSanPham
                WHERE k.MaCumRap = @MaCumRap;

                INSERT INTO dbo.BIEN_DONG_KHO (
                    MaSanPham, MaCumRap, MaNhanVien, MaChiTiet,
                    LoaiBienDong, SoLuong, ThoiGian, GhiChu
                )
                SELECT c.MaSanPham,
                       @MaCumRap,
                       NULL,
                       c.MaChiTiet,
                       N'Hoàn trả',
                       CONVERT(INT, c.SoLuong),
                       @LucNay,
                       CONCAT(N'Hết hạn/hủy đặt vé online, hoàn món hóa đơn HD-', @MaHoaDon)
                FROM @CanHoan c;
            END;

            UPDATE dbo.DON_HANG_DICH_VU
            SET TrangThai = N'Đã hủy'
            WHERE MaDonHang = @MaDonHang
              AND TrangThai = N'Chờ thanh toán';

            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        END
        ELSE
        BEGIN
            IF @TuMoGiaoTac = 1 ROLLBACK TRANSACTION;
            ELSE ROLLBACK TRANSACTION sp_HuyMonOnline_Save;
        END;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_HuyMonOnline_Save;
        END;

        THROW;
    END CATCH;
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
      AND dv.ThoiGianHetHan <= @LucNay
      AND (@MaDatVe IS NULL OR dv.MaDatVe = @MaDatVe)
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.DON_HANG_DICH_VU dhdv
          WHERE dhdv.MaHoaDon = dv.MaHoaDon
            AND dhdv.TrangThai IN (N'Đã thanh toán', N'Đã giao')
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
            WHERE hd.MaHoaDon = @CurMaHoaDon;

            SELECT @CurKenhDat = dv.KenhDat,
                   @CurTrangThaiPhieu = dv.TrangThai,
                   @CurHetHan = dv.ThoiGianHetHan
            FROM dbo.DAT_VE dv WITH (UPDLOCK, HOLDLOCK)
            WHERE dv.MaDatVe = @CurMaDatVe
              AND dv.MaHoaDon = @CurMaHoaDon;

            -- Lay lai gio may chu SAU khi giu du khoa HOA_DON + DAT_VE.
            SET @LucNay = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

            IF @CurKenhDat = N'Online'
               AND @CurTrangThaiPhieu = N'Đang giữ chỗ'
               AND @CurTrangThaiHoaDon = N'Chờ thanh toán'
               AND @CurHetHan <= @LucNay
            BEGIN
                -- 2. Thu thap va huy cac ve dang giu cua phieu
                DELETE FROM @GhePhieu;

                INSERT INTO @GhePhieu (MaSuatChieu, MaGhe)
                SELECT v.MaSuatChieu, v.MaGhe
                FROM dbo.VE v WITH (UPDLOCK, ROWLOCK)
                WHERE v.MaDatVe = @CurMaDatVe
                  AND v.TrangThai = N'Chưa xuất';

                UPDATE dbo.VE
                SET TrangThai = N'Đã hủy'
                WHERE MaDatVe = @CurMaDatVe
                  AND TrangThai = N'Chưa xuất';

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
                        SET @PhieuHopLe = 0;
                END;

                -- 5. Chot trang thai DAT_VE -> Het han, HOA_DON -> Da huy, xoa token phien vang lai
                IF @PhieuHopLe = 1
                BEGIN
                    UPDATE dbo.DAT_VE
                    SET TrangThai = N'Hết hạn'
                    WHERE MaDatVe = @CurMaDatVe
                      AND TrangThai = N'Đang giữ chỗ';

                    UPDATE dbo.HOA_DON
                    SET TrangThai = N'Đã hủy'
                    WHERE MaHoaDon = @CurMaHoaDon
                      AND TrangThai = N'Chờ thanh toán';

                    DELETE FROM datve.PHIEN_PHIEU_VANG_LAI
                    WHERE MaDatVe = @CurMaDatVe;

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

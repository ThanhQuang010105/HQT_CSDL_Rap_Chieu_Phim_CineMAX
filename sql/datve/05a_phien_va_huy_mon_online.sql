/* =====================================================================
   CineMaxDB - Bang phien khach vang lai & huy don mon kem ve online (TV2)
   Phu trach: TV2 (schema datve).
   Chay SAU 01_taoCSDL.sql va TRUOC datve/05_don_dep_giu_cho_het_han.sql.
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
        WHERE dhdv.MaHoaDon = @MaHoaDon
          AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaHoaDon = dhdv.MaHoaDon AND d.KenhDat = N'Online');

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

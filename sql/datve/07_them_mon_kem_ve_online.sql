/* =====================================================================
   CineMaxDB - Giao tac 2: Them bap nuoc / combo kem phieu giu cho online (TV2)
   Phu trach: TV2 (schema datve), goi hop dong dv.sp_TaoDonDichVu (TV4).
   Chay SAU 01_taoCSDL.sql, dv/02_phieu_dich_vu.sql va datve/02b_chi_tiet_phieu_dat.sql.

   Thu tu khoa nhat quan toan nhom:
     HOA_DON -> DAT_VE -> DON_HANG_DICH_VU -> TON_KHO (MaSanPham ASC ben trong dv.sp_TaoDonDichVu).
   Ho tro giao tac long nhau (@TuMoGiaoTac + SAVE TRANSACTION).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_ThemMonKemVeOnline
    @MaDatVe INT,
    @MaKhachHang INT = NULL,
    @MaBiMatPhienHash VARBINARY(32) = NULL,
    @ChiTiet dv.ChiTietLapPhieuDichVu READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @MaDatVe IS NULL OR @MaDatVe <= 0
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
        RETURN;
    END;

    IF (@MaKhachHang IS NULL OR @MaKhachHang <= 0)
       AND (@MaBiMatPhienHash IS NULL OR DATALENGTH(@MaBiMatPhienHash) <> 32)
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
        RETURN;
    END;

    IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 0
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
        RETURN;
    END;

    DECLARE @SoDong INT = (SELECT COUNT(*) FROM @ChiTiet);
    IF @SoDong = 0 OR @SoDong > 50
       OR EXISTS (
           SELECT 1
           FROM @ChiTiet
           WHERE SoLuong IS NULL OR SoLuong <= 0 OR SoLuong > 99
              OR (MaSanPham IS NULL AND MaCombo IS NULL)
              OR (MaSanPham IS NOT NULL AND MaCombo IS NOT NULL)
       )
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @ChiTietLoi NVARCHAR(1000) = NULL;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        -- Don dep truoc phieu nay neu da qua han truoc khi mo giao tac them mon
        IF @TuMoGiaoTac = 1
            EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = NULL, @MaDatVe = @MaDatVe, @TraVeResultSet = 0;

        IF EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online' AND TrangThai = N'Hết hạn')
        BEGIN
            SELECT 'PHIEU_HET_HAN' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
            RETURN;
        END;

        DECLARE @MaHoaDon INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online');
        IF @MaHoaDon IS NULL
        BEGIN
            SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
            RETURN;
        END;

        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION sp_ThemMonOnline_Save;

        -- 1. Khoa theo thu tu thong nhat toan nhom: HOA_DON -> DAT_VE
        DECLARE @TrangThaiHD NVARCHAR(20) = NULL,
                @TongTienGoc DECIMAL(18,2) = NULL,
                @TongThanhToan DECIMAL(18,2) = NULL;

        SELECT @TrangThaiHD = hd.TrangThai,
               @TongTienGoc = hd.TongTienGoc,
               @TongThanhToan = hd.TongThanhToan
        FROM dbo.HOA_DON hd WITH (UPDLOCK, HOLDLOCK)
        WHERE hd.MaHoaDon = @MaHoaDon
          AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaHoaDon = hd.MaHoaDon AND d.KenhDat = N'Online');

        DECLARE @KenhDat NVARCHAR(10) = NULL,
                @TrangThaiPhieu NVARCHAR(30) = NULL,
                @HetHan DATETIME2(0) = NULL,
                @ChuPhieu INT = NULL,
                @TenDangNhapChu VARCHAR(50) = NULL,
                @TrangThaiTaiKhoan NVARCHAR(20) = NULL,
                @HashLuu VARBINARY(32) = NULL;

        SELECT @KenhDat = dv.KenhDat,
               @TrangThaiPhieu = dv.TrangThai,
               @HetHan = dv.ThoiGianHetHan,
               @ChuPhieu = dv.MaKhachHang,
               @TenDangNhapChu = kh.TenDangNhap,
               @TrangThaiTaiKhoan = kh.TrangThaiTaiKhoan,
               @HashLuu = ppvl.MaBiMatHash
        FROM dbo.DAT_VE dv WITH (UPDLOCK, HOLDLOCK)
        LEFT JOIN dbo.KHACH_HANG kh WITH (HOLDLOCK) ON kh.MaKhachHang = dv.MaKhachHang
        LEFT JOIN datve.PHIEN_PHIEU_VANG_LAI ppvl ON ppvl.MaDatVe = dv.MaDatVe
        WHERE dv.MaDatVe = @MaDatVe
          AND dv.MaHoaDon = @MaHoaDon AND dv.KenhDat = N'Online';

        -- Lay gio may chu SAU khi da giu du khoa HOA_DON + DAT_VE
        DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

        IF @KenhDat IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @KenhDat <> N'Online'
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TenDangNhapChu IS NOT NULL
        BEGIN
            IF @MaKhachHang IS NULL OR @ChuPhieu IS NULL OR @ChuPhieu <> @MaKhachHang
                SET @MaKetQua = 'KHONG_CO_QUYEN';
            ELSE IF @TrangThaiTaiKhoan <> N'Hoạt động'
                SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
        END
        ELSE IF @MaBiMatPhienHash IS NULL
             OR DATALENGTH(@MaBiMatPhienHash) <> 32
             OR @HashLuu IS NULL
             OR @HashLuu <> @MaBiMatPhienHash
        BEGIN
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        END;

        IF @MaKetQua = 'OK' AND EXISTS (SELECT 1 FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe = @MaDatVe AND KetQua IS NULL)
            SET @MaKetQua = 'DANG_XU_LY_KHOAN_THU';

        IF @MaKetQua = 'OK'
        BEGIN
            IF @TrangThaiPhieu = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán'
                SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
            ELSE IF @TrangThaiPhieu <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán' OR @HetHan <= @LucNay
                SET @MaKetQua = 'PHIEU_HET_HAN';
        END;

        -- 2. Kiem tra suat chieu, phong chieu & xac dinh cum rap
        DECLARE @MaCumRap INT = NULL,
                @TrangThaiSuat NVARCHAR(20) = NULL,
                @TrangThaiPhong NVARCHAR(20) = NULL;

        IF @MaKetQua = 'OK'
        BEGIN
            SELECT TOP (1)
                   @MaCumRap = pc.MaCumRap,
                   @TrangThaiSuat = sc.TrangThai,
                   @TrangThaiPhong = pc.TrangThai
            FROM dbo.VE v WITH (HOLDLOCK)
            JOIN dbo.SUAT_CHIEU sc WITH (HOLDLOCK) ON sc.MaSuatChieu = v.MaSuatChieu
            JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
            WHERE v.MaDatVe = @MaDatVe
              AND v.TrangThai = N'Chưa xuất';

            IF @MaCumRap IS NULL
                SET @MaKetQua = 'PHIEU_HET_HAN';
            ELSE IF @TrangThaiSuat <> N'Mở bán'
                SET @MaKetQua = 'SUAT_DA_HUY';
            ELSE IF @TrangThaiPhong = N'Bảo trì'
                SET @MaKetQua = 'PHONG_BAO_TRI';
        END;

        -- 3. Khoa DON_HANG_DICH_VU va chan gan trung don mon tren cung hoa don
        IF @MaKetQua = 'OK'
           AND EXISTS (
               SELECT 1
               FROM dbo.DON_HANG_DICH_VU dhdv WITH (UPDLOCK, HOLDLOCK)
               WHERE dhdv.MaHoaDon = @MaHoaDon
           )
        BEGIN
            SET @MaKetQua = 'DA_CO_MON_KEM';
        END;

        -- 4. Goi hop dong dv.sp_TaoDonDichVu (TV4): kiem tra gia, khoa TON_KHO MaSanPham ASC, tru kho & ghi BIEN_DONG_KHO
        DECLARE @MaDonHang INT = NULL;
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @KetQuaDV TABLE (
                MaDonHang INT NULL,
                MaKetQua VARCHAR(32) NOT NULL
            );

            INSERT INTO @KetQuaDV (MaDonHang, MaKetQua)
            EXEC dv.sp_TaoDonDichVu
                @MaCumRap = @MaCumRap,
                @MaNhanVien = NULL,
                @MaKhachHang = @ChuPhieu,
                @ChiTiet = @ChiTiet;

            SELECT @MaDonHang = MaDonHang, @MaKetQua = MaKetQua FROM @KetQuaDV;
        END;

        -- 5. Neu thieu ton kho, liet ke ro tung mon thieu (ra combo voi DECIMAL(38,0) tranh tran INT) truoc khi rollback
        IF @MaKetQua = 'KHONG_DU_TON'
        BEGIN
            SELECT @ChiTietLoi = STRING_AGG(
                CONCAT(sp.TenSanPham, N' (cần ', n.SoLuong, N', còn ', ISNULL(k.SoLuongTon, 0), N')'),
                N', '
            )
            FROM (
                SELECT x.MaSanPham, SUM(x.SoLuong) AS SoLuong
                FROM (
                    SELECT MaSanPham, CONVERT(DECIMAL(38,0), SoLuong) AS SoLuong
                    FROM @ChiTiet
                    WHERE MaSanPham IS NOT NULL
                    UNION ALL
                    SELECT c.MaSanPham, CONVERT(DECIMAL(38,0), d.SoLuong) * CONVERT(DECIMAL(38,0), c.SoLuong)
                    FROM @ChiTiet d
                    JOIN dbo.CHI_TIET_COMBO c WITH (HOLDLOCK) ON c.MaCombo = d.MaCombo
                ) x
                GROUP BY x.MaSanPham
            ) n
            JOIN dbo.SAN_PHAM sp ON sp.MaSanPham = n.MaSanPham
            LEFT JOIN dbo.TON_KHO k ON k.MaCumRap = @MaCumRap AND k.MaSanPham = n.MaSanPham
            WHERE CONVERT(DECIMAL(38,0), ISNULL(k.SoLuongTon, 0)) < n.SoLuong;
        END;

        -- 6. Gan don mon vao hoa don ve & cong TongTien mon (khong giam the tren mon)
        IF @MaKetQua = 'OK' AND @MaDonHang IS NOT NULL
        BEGIN
            DECLARE @TienMon DECIMAL(18,2) = (
                SELECT TongTien FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang = @MaDonHang
            );

            IF @TienMon IS NULL
               OR TRY_CONVERT(DECIMAL(18,2), @TongTienGoc + @TienMon) IS NULL
               OR TRY_CONVERT(DECIMAL(18,2), @TongThanhToan + @TienMon) IS NULL
            BEGIN
                SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
            END
            ELSE
            BEGIN
                UPDATE dbo.DON_HANG_DICH_VU
                SET MaHoaDon = @MaHoaDon
                WHERE MaDonHang = @MaDonHang;

                EXEC quay.sp_CapNhatTienMonOnline @MaDatVe = @MaDatVe, @MaHoaDon = @MaHoaDon,
                    @TienMon = @TienMon, @MaKetQua = @MaKetQua OUTPUT;
                IF @MaKetQua <> 'OK'
                BEGIN
                    IF @TuMoGiaoTac = 1 ROLLBACK TRANSACTION;
                    ELSE ROLLBACK TRANSACTION sp_ThemMonOnline_Save;
                    SELECT @MaKetQua AS MaKetQua, @ChiTietLoi AS ChiTiet;
                    RETURN;
                END;

                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;

                EXEC datve.sp_DocChiTietPhieuDat
                    @MaDatVe = @MaDatVe,
                    @MaKhachHang = NULL,
                    @MaBiMatPhienHash = NULL,
                    @KiemTraQuyen = 0;
                RETURN;
            END;
        END;

        IF @TuMoGiaoTac = 1
            ROLLBACK TRANSACTION;
        ELSE
            ROLLBACK TRANSACTION sp_ThemMonOnline_Save;

        SELECT @MaKetQua AS MaKetQua, @ChiTietLoi AS ChiTiet;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;

            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SELECT 'THU_LAI' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_DHDV_MaHoaDon%'
            BEGIN
                SELECT 'DA_CO_MON_KEM' AS MaKetQua, CAST(NULL AS NVARCHAR(1000)) AS ChiTiet;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_ThemMonOnline_Save;
        END;

        THROW;
    END CATCH;
END;
GO

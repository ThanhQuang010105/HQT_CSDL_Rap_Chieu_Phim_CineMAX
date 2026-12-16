/* =====================================================================
   CineMaxDB - Helper khach vang lai, han muc 6 ve/ngay & gan khach Buoc 3 (TV2)
   Phu trach: TV2 (schema datve).
   Chay SAU 01_taoCSDL.sql, datve/05_don_dep_giu_cho_het_han.sql va datve/02_tra_cuu_dat_ve.sql.

   Gom 2 thu tuc noi bo dung chung (tranh lap logic):
     - datve.sp_XacDinhHoacTaoKhachVangLai: khoa sp_getapplock theo SDT va Email,
       chan muon email thanh vien hoac ghi de SDT khach vang lai khac.
     - datve.sp_DemVeHopLeTrongNgay: dem ve Online hop le theo ngay chieu, sau khi khoa khach.
   Va 1 thu tuc cong khai:
     - datve.sp_CapNhatKhachVangLaiPhieuDat: xac minh token phien (MaBiMatHash) truoc khi
       bo sung/cap nhat thong tin khach vang lai o Buoc 3.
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

/* ---------- 1. Helper noi bo: Xac dinh hoac tao khach vang lai trong giao tac ---------- */
CREATE OR ALTER PROCEDURE datve.sp_XacDinhHoacTaoKhachVangLai
    @HoTenClean NVARCHAR(100),
    @DienThoaiClean VARCHAR(20),
    @EmailClean VARCHAR(100) = NULL,
    @MaKhachHang INT OUTPUT,
    @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKhachHang = NULL;
    SET @MaKetQua = 'OK';

    -- Khoa ung dung theo thu tu co dinh: SDT truoc, Email sau (gan voi giao tac cha)
    -- de tranh 2 giao dich vang lai tao trung KHACH_HANG va tuan tu hoa dem han muc ve/ngay.
    DECLARE @KetQuaKhoa INT;
    DECLARE @TaiNguyenKhoaSdt NVARCHAR(255) = CONCAT(N'datve.khach-vang-lai.sdt.', @DienThoaiClean);
    EXEC @KetQuaKhoa = sys.sp_getapplock
        @Resource = @TaiNguyenKhoaSdt,
        @LockMode = 'Exclusive',
        @LockOwner = 'Transaction',
        @LockTimeout = 5000;

    IF @KetQuaKhoa < 0
    BEGIN
        SET @MaKetQua = 'THU_LAI';
        RETURN;
    END;

    IF @EmailClean IS NOT NULL
    BEGIN
        DECLARE @TaiNguyenKhoaEmail NVARCHAR(255) = CONCAT(N'datve.khach-vang-lai.email.', LOWER(@EmailClean));
        EXEC @KetQuaKhoa = sys.sp_getapplock
            @Resource = @TaiNguyenKhoaEmail,
            @LockMode = 'Exclusive',
            @LockOwner = 'Transaction',
            @LockTimeout = 5000;

        IF @KetQuaKhoa < 0
        BEGIN
            SET @MaKetQua = 'THU_LAI';
            RETURN;
        END;
    END;

    -- Kiem tra email co thuoc tai khoan thanh vien hay khong.
    IF @EmailClean IS NOT NULL AND EXISTS (
        SELECT 1 FROM dbo.KHACH_HANG WITH (HOLDLOCK)
        WHERE Email = @EmailClean AND TenDangNhap IS NOT NULL
    )
    BEGIN
        SET @MaKetQua = 'EMAIL_DA_CO_TAI_KHOAN';
        RETURN;
    END;

    -- Dung DienThoai lam dinh danh chinh cho khach vang lai (khong bao gio ghi de SDT khach khac theo Email).
    DECLARE @TrangThaiVangLai NVARCHAR(20) = NULL,
            @EmailHienTai VARCHAR(100) = NULL;

    SELECT TOP (1) @MaKhachHang = MaKhachHang,
                   @TrangThaiVangLai = TrangThaiTaiKhoan,
                   @EmailHienTai = Email
    FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
    WHERE TenDangNhap IS NULL AND DienThoai = @DienThoaiClean
    ORDER BY MaKhachHang ASC;

    -- Neu email da thuoc mot dong khach vang lai KHAC SDT nay thi tu choi de tranh ghi de/dung chung han muc.
    IF @EmailClean IS NOT NULL AND EXISTS (
        SELECT 1 FROM dbo.KHACH_HANG WITH (HOLDLOCK)
        WHERE Email = @EmailClean
          AND (@MaKhachHang IS NULL OR MaKhachHang <> @MaKhachHang)
    )
    BEGIN
        SET @MaKetQua = 'EMAIL_DA_DUOC_SU_DUNG';
        RETURN;
    END;

    IF @MaKhachHang IS NOT NULL
    BEGIN
        IF @TrangThaiVangLai <> N'Hoạt động'
        BEGIN
            SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
            RETURN;
        END;

        UPDATE dbo.KHACH_HANG
        SET HoTen = @HoTenClean,
            Email = CASE
                WHEN @EmailClean IS NOT NULL THEN @EmailClean
                ELSE @EmailHienTai
            END
        WHERE MaKhachHang = @MaKhachHang;
        RETURN;
    END;

    INSERT INTO dbo.KHACH_HANG (HoTen, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
    VALUES (@HoTenClean, @DienThoaiClean, @EmailClean, NULL, NULL, N'Hoạt động');
    SET @MaKhachHang = CONVERT(INT, SCOPE_IDENTITY());
END;
GO

/* ---------- 2. Hạn mức Online theo ngày chiếu. Giữ tên OUTPUT cho API hiện tại. ---------- */
CREATE OR ALTER PROCEDURE datve.sp_DemVeHopLeTrongNgay
    @MaKhachHang INT,
    @NgayChieu DATE,
    @LucNay DATETIME2(7),
    @BoQuaMaDatVe INT = NULL,
    @SoVeDaDatHomNay INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @NgayChieu IS NULL OR @LucNay IS NULL
        THROW 51060, N'Thiếu ngày chiếu hoặc thời điểm kiểm tra hạn giữ ghế.', 1;

    -- Một dòng VE tính một vé, kể cả ghế đôi. Phiếu Online thu tiền tại quầy vẫn tính.
    SELECT @SoVeDaDatHomNay = COUNT(*)
    FROM dbo.DAT_VE dv
    JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
    WHERE dv.MaKhachHang = @MaKhachHang
      AND dv.KenhDat = N'Online'
      AND (@BoQuaMaDatVe IS NULL OR dv.MaDatVe <> @BoQuaMaDatVe)
      AND CONVERT(DATE, sc.ThoiGianBatDau) = @NgayChieu
      AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')
      AND (
            dv.TrangThai = N'Đã thanh toán'
         OR (dv.TrangThai = N'Đang giữ chỗ' AND dv.ThoiGianHetHan > @LucNay)
      );
END;
GO

/* ---------- 3. Bo sung thong tin khach vang lai tai Buoc 3 (Thanh toan) ---------- */
CREATE OR ALTER PROCEDURE datve.sp_CapNhatKhachVangLaiPhieuDat
    @MaDatVe INT,
    @HoTenKhachVangLai NVARCHAR(100),
    @DienThoaiKhachVangLai VARCHAR(20),
    @EmailKhachVangLai VARCHAR(100) = NULL,
    @MaBiMatPhienHash VARBINARY(32) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7);
    DECLARE @HoTenClean NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@HoTenKhachVangLai)), N'');
    DECLARE @DienThoaiClean VARCHAR(20) = NULLIF(LTRIM(RTRIM(@DienThoaiKhachVangLai)), '');
    DECLARE @EmailClean VARCHAR(100) = NULLIF(LTRIM(RTRIM(@EmailKhachVangLai)), '');

    IF @MaDatVe IS NULL OR @MaDatVe <= 0
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    IF @MaBiMatPhienHash IS NULL OR DATALENGTH(@MaBiMatPhienHash) <> 32
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    IF @HoTenClean IS NULL
       OR @DienThoaiClean IS NULL
       OR LEN(@DienThoaiClean) <> 10
       OR @DienThoaiClean NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
       OR (@EmailClean IS NOT NULL AND (@EmailClean LIKE '% %' OR @EmailClean NOT LIKE '_%@_%._%'))
    BEGIN
        SELECT 'THONG_TIN_KHACH_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, NULL, @MaBiMatPhienHash) = 0
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @SoVeDaDatHomNay INT = NULL;
    DECLARE @VeToiDaMoiNgay INT = 6;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1
        BEGIN
            EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = NULL, @MaDatVe = @MaDatVe, @TraVeResultSet = 0;
            IF EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online' AND TrangThai = N'Hết hạn')
            BEGIN
                SELECT 'PHIEU_HET_HAN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
                RETURN;
            END;
            BEGIN TRANSACTION;
        END
        ELSE
            SAVE TRANSACTION sp_CapNhatKhachVL_Save;

        SET @VeToiDaMoiNgay = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'VeToiDaMoiNgay'), 6);

        DECLARE @MaHoaDon INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online');
        DECLARE @TrangThaiHoaDon NVARCHAR(30);
        SELECT @TrangThaiHoaDon = TrangThai
        FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK)
        WHERE MaHoaDon = @MaHoaDon;

        DECLARE @TrangThaiPhieu NVARCHAR(30) = NULL,
                @ThoiGianHetHan DATETIME2(0) = NULL,
                @KenhDat NVARCHAR(10) = NULL,
                @TenDangNhapHienTai VARCHAR(50) = NULL,
                @MaBiMatHashLuu VARBINARY(32) = NULL;

        SELECT @TrangThaiPhieu = dv.TrangThai,
               @ThoiGianHetHan = dv.ThoiGianHetHan,
               @KenhDat = dv.KenhDat,
               @TenDangNhapHienTai = kh.TenDangNhap,
               @MaBiMatHashLuu = ppvl.MaBiMatHash
        FROM dbo.DAT_VE dv WITH (UPDLOCK, ROWLOCK)
        LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = dv.MaKhachHang
        LEFT JOIN datve.PHIEN_PHIEU_VANG_LAI ppvl ON ppvl.MaDatVe = dv.MaDatVe
        WHERE dv.MaDatVe = @MaDatVe AND dv.MaHoaDon = @MaHoaDon AND dv.KenhDat = N'Online';

        SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

        IF @TrangThaiPhieu IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @KenhDat <> N'Online'
             OR @TenDangNhapHienTai IS NOT NULL
             OR @MaBiMatHashLuu IS NULL
             OR @MaBiMatHashLuu <> @MaBiMatPhienHash
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThaiPhieu <> N'Đang giữ chỗ' OR @ThoiGianHetHan <= @LucNay
            SET @MaKetQua = 'PHIEU_HET_HAN';
        ELSE IF @TrangThaiHoaDon <> N'Chờ thanh toán'
            SET @MaKetQua = 'PHIEU_DANG_THANH_TOAN';

        DECLARE @MaKhachHang INT = NULL;
        IF @MaKetQua = 'OK'
        BEGIN
            EXEC datve.sp_XacDinhHoacTaoKhachVangLai
                @HoTenClean = @HoTenClean,
                @DienThoaiClean = @DienThoaiClean,
                @EmailClean = @EmailClean,
                @MaKhachHang = @MaKhachHang OUTPUT,
                @MaKetQua = @MaKetQua OUTPUT;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            -- Bước 3 lấy ngày từ vé của chính phiếu đã xác thực. Một phiếu chỉ có một suất.
            DECLARE @SoVePhieuNay INT, @NgayChieu DATE;
            SELECT @SoVePhieuNay = COUNT(*),
                   @NgayChieu = CASE WHEN MIN(v.MaSuatChieu) = MAX(v.MaSuatChieu)
                                    THEN CONVERT(DATE, MIN(sc.ThoiGianBatDau)) END
            FROM dbo.VE v
            JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
            WHERE v.MaDatVe = @MaDatVe AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất');

            -- Có thể vừa chờ phiên khác lưu cùng số điện thoại.
            SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
            IF @ThoiGianHetHan <= @LucNay
                SET @MaKetQua = 'PHIEU_HET_HAN';
            ELSE IF @NgayChieu IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            EXEC datve.sp_DemVeHopLeTrongNgay
                @MaKhachHang = @MaKhachHang,
                @NgayChieu = @NgayChieu,
                @LucNay = @LucNay,
                @BoQuaMaDatVe = @MaDatVe,
                @SoVeDaDatHomNay = @SoVeDaDatHomNay OUTPUT;

            IF @SoVeDaDatHomNay + @SoVePhieuNay > @VeToiDaMoiNgay
                SET @MaKetQua = 'VUOT_HAN_MUC_VE';
            ELSE
            BEGIN
                UPDATE dbo.DAT_VE
                SET MaKhachHang = @MaKhachHang
                WHERE MaDatVe = @MaDatVe AND MaHoaDon = @MaHoaDon AND KenhDat = N'Online';

                -- Dong bo MaKhachHang cho don dich vu kem ve (neu khach da chon mon o Buoc 2 truoc khi dien thong tin Buoc 3).
                UPDATE dbo.DON_HANG_DICH_VU
                SET MaKhachHang = @MaKhachHang
                WHERE MaHoaDon = @MaHoaDon
                  AND TrangThai = N'Chờ thanh toán';

                -- Có thể đã chờ khóa khách hoặc đơn món qua hạn. Khi đó hoàn tác cả lần lưu.
                IF @ThoiGianHetHan <= CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time')
                    SET @MaKetQua = 'PHIEU_HET_HAN';
                ELSE
                BEGIN
                    IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                    EXEC datve.sp_DocChiTietPhieuDat @MaDatVe = @MaDatVe, @MaKhachHang = NULL;
                    RETURN;
                END;
            END;
        END;

        IF @TuMoGiaoTac = 1
            ROLLBACK TRANSACTION;
        ELSE
            ROLLBACK TRANSACTION sp_CapNhatKhachVL_Save;

        SELECT @MaKetQua AS MaKetQua,
               CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               @SoVeDaDatHomNay AS SoVeDaDatHomNay,
               @VeToiDaMoiNgay AS VeToiDaMoiNgay;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;

            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SELECT 'THU_LAI' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_KHACH_HANG_Email%'
            BEGIN
                DECLARE @MaLoiEmail VARCHAR(32) = CASE
                    WHEN @EmailClean IS NOT NULL AND EXISTS (
                        SELECT 1 FROM dbo.KHACH_HANG WHERE Email = @EmailClean AND TenDangNhap IS NOT NULL
                    ) THEN 'EMAIL_DA_CO_TAI_KHOAN'
                    ELSE 'THU_LAI'
                END;
                SELECT @MaLoiEmail AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_CapNhatKhachVL_Save;
        END;

        THROW;
    END CATCH;
END;
GO

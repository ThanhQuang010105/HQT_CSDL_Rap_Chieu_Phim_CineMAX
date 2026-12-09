USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE quay.sp_DangKyThanhVienTaiQuay
    @MaNhanVien INT,
    @MaCumRap INT,
    @HoTen NVARCHAR(100),
    @DienThoai VARCHAR(20),
    @Email VARCHAR(100) = NULL,
    @NgaySinh DATE = NULL,
    @GioiTinh NVARCHAR(5) = NULL,
    @CMND_CCCD VARCHAR(12) = NULL,
    @MaKhachHangDaCo INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @HomNay DATE = CAST(@LucNay AS DATE);
    DECLARE @Ten NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@HoTen)), N'');
    DECLARE @Sdt VARCHAR(20) = REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(@DienThoai)), ' ', ''), '.', ''), '-', '');
    DECLARE @Mail VARCHAR(100) = NULLIF(LOWER(LTRIM(RTRIM(@Email))), '');
    DECLARE @Cccd VARCHAR(12) = NULLIF(LTRIM(RTRIM(@CMND_CCCD)), '');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaKhachHang INT = NULL, @MaThe INT = NULL,
            @NgayBatDau DATE = NULL, @NgayKetThuc DATE = NULL;

    IF @Ten IS NULL OR LEN(@Ten) < 2
       OR (@GioiTinh IS NOT NULL AND @GioiTinh NOT IN (N'Nam', N'Nữ', N'Khác'))
       OR (@NgaySinh IS NOT NULL AND (@NgaySinh > @HomNay OR @NgaySinh < '1900-01-01'))
       OR (@Cccd IS NOT NULL AND (LEN(@Cccd) NOT IN (9, 12) OR @Cccd LIKE '%[^0-9]%'))
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF @Sdt IS NULL OR LEN(@Sdt) <> 10 OR @Sdt NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
        SET @MaKetQua = 'SDT_KHONG_HOP_LE';
    ELSE IF @Mail IS NOT NULL AND (@Mail NOT LIKE '%_@_%._%' OR @Mail LIKE '% %')
        SET @MaKetQua = 'EMAIL_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    DECLARE @MaLoaiTheTV INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = N'Thành viên');

    DECLARE @HoTenDaCo NVARCHAR(100) = NULL, @TrangThaiTK NVARCHAR(20) = NULL, @LaThanhVien BIT = NULL;
    IF @MaKetQua = 'OK'
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Tuan tu hoa moi lan dang ky cung SDT (ke ca luong khach vang lai cua TV2 neu dung cung khoa).
        DECLARE @KhoaUngDung INT;
        DECLARE @TaiNguyen NVARCHAR(255) = CONCAT(N'quay.dang-ky-thanh-vien.', @Sdt);
        EXEC @KhoaUngDung = sys.sp_getapplock @Resource = @TaiNguyen, @LockMode = 'Exclusive',
             @LockOwner = 'Transaction', @LockTimeout = 5000;
        IF @KhoaUngDung < 0 SET @MaKetQua = 'THU_LAI';

        IF @MaKetQua = 'OK'
        BEGIN
            SELECT TOP (1) @MaKhachHang = MaKhachHang, @HoTenDaCo = HoTen, @TrangThaiTK = TrangThaiTaiKhoan
            FROM dbo.KHACH_HANG WITH (UPDLOCK, HOLDLOCK)
            WHERE DienThoai = @Sdt
            ORDER BY MaKhachHang;

            IF @MaKhachHang IS NOT NULL
            BEGIN
                SET @LaThanhVien = CASE WHEN EXISTS (
                    SELECT 1 FROM dbo.THE_UU_DAI WITH (UPDLOCK, HOLDLOCK)
                    WHERE MaKhachHang = @MaKhachHang AND MaLoaiThe = @MaLoaiTheTV
                      AND TrangThai = N'Còn hiệu lực' AND NgayKetThuc >= @HomNay) THEN 1 ELSE 0 END;

                IF @MaKhachHangDaCo IS NULL OR @MaKhachHangDaCo <> @MaKhachHang
                    SET @MaKetQua = CASE WHEN @LaThanhVien = 1 THEN 'DA_LA_THANH_VIEN' ELSE 'KHACH_DA_CO_HO_SO' END;
                ELSE IF @TrangThaiTK <> N'Hoạt động'
                    SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
                ELSE IF @LaThanhVien = 1
                    SET @MaKetQua = 'DA_LA_THANH_VIEN';
                -- The Thanh vien da bi khoa thi khong cap the moi (khong lach duoc bang dang ky lai).
                ELSE IF EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WITH (UPDLOCK, HOLDLOCK)
                                WHERE MaKhachHang = @MaKhachHang AND MaLoaiThe = @MaLoaiTheTV AND TrangThai = N'Khóa')
                    SET @MaKetQua = 'THE_BI_KHOA';
            END
            ELSE IF @MaKhachHangDaCo IS NOT NULL
                SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE'; -- ho so nhan vien xac nhan khong con dung SDT nay
        END;

        -- Ho so moi: email / CCCD khong duoc trung ho so khac (khoa khoang tren chi muc duy nhat).
        IF @MaKetQua = 'OK' AND @MaKhachHang IS NULL
        BEGIN
            IF @Mail IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.KHACH_HANG WITH (UPDLOCK, HOLDLOCK) WHERE Email = @Mail)
                SET @MaKetQua = 'EMAIL_DA_DUNG';
            ELSE IF @Cccd IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.KHACH_HANG WITH (UPDLOCK, HOLDLOCK) WHERE CMND_CCCD = @Cccd)
                SET @MaKetQua = 'CCCD_DA_DUNG';
        END;

        IF @MaKetQua = 'OK' AND @MaKhachHang IS NULL
        BEGIN
            -- Ho so tao tai quay chua co mat khau dang nhap. Hop dong TV2 cho phep TenDangNhap/MatKhauMaHoa
            -- NULL (khach chua co tai khoan online); neu CSDL con ban cu bat buoc NOT NULL thi dung
            -- ten dang nhap 'quay.<SDT>' va mat khau '!' (khong phai gia tri bam hop le, khong dang nhap duoc).
            IF COLUMNPROPERTY(OBJECT_ID(N'dbo.KHACH_HANG'), N'TenDangNhap', 'AllowsNull') = 1
                INSERT dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
                VALUES (@Ten, @NgaySinh, @GioiTinh, @Cccd, @Sdt, @Mail, NULL, NULL, N'Hoạt động');
            ELSE
                INSERT dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
                VALUES (@Ten, @NgaySinh, @GioiTinh, @Cccd, @Sdt, @Mail, CONCAT('quay.', @Sdt), '!', N'Hoạt động');
            SET @MaKhachHang = CONVERT(INT, SCOPE_IDENTITY());
            SET @LaThanhVien = 0;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            SET @NgayBatDau = @HomNay;
            SET @NgayKetThuc = DATEFROMPARTS(9999, 12, 31);
            INSERT dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
            VALUES (@MaKhachHang, @MaLoaiTheTV, @NgayBatDau, @NgayKetThuc, N'Còn hiệu lực');
            SET @MaThe = CONVERT(INT, SCOPE_IDENTITY());
            SET @LaThanhVien = 1;

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE N'%Email%' SET @MaKetQua = 'EMAIL_DA_DUNG';
        ELSE IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE N'%CMND%' SET @MaKetQua = 'CCCD_DA_DUNG';
        ELSE THROW;   -- ke ca 1205/1222: API thu lai.
        SELECT @MaKhachHang = NULL, @MaThe = NULL, @NgayBatDau = NULL, @NgayKetThuc = NULL,
               @HoTenDaCo = NULL, @LaThanhVien = NULL;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaKhachHang AS MaKhachHang, @MaThe AS MaThe,
           @NgayBatDau AS NgayBatDau, @NgayKetThuc AS NgayKetThuc,
           CASE WHEN @MaKetQua <> 'OK' THEN @HoTenDaCo END AS HoTenDaCo, @LaThanhVien AS LaThanhVien;
END;
GO

/* Cap hoac gia han the Hoc sinh / Sinh vien cho khach da co ho so.
   Nhan vien xem the that cua khach roi nhap ngay het han ghi tren the.
   Moi khach moi loai mot the: da co thi cap nhat han moi; the dang "Khóa" thi khong cap lai.
   Tra 1 dong: MaKetQua, MaThe. Ma ket qua: OK, KHONG_CO_QUYEN, LOAI_THE_KHONG_HOP_LE,
     HAN_THE_KHONG_HOP_LE, KHONG_TIM_THAY_KHACH_HANG, TAI_KHOAN_BI_KHOA, THE_BI_KHOA. */
CREATE OR ALTER PROCEDURE quay.sp_CapTheUuDaiTaiQuay
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaKhachHang INT,
    @TenLoaiThe NVARCHAR(30),
    @NgayKetThuc DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;      -- co loi thi tu ROLLBACK ca giao tac.
    SET LOCK_TIMEOUT 5000;

    DECLARE @HomNay DATE = CAST(quay.fn_BayGio() AS DATE);
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaThe INT, @TrangThaiThe NVARCHAR(20), @TrangThaiTK NVARCHAR(20);
    DECLARE @MaLoaiThe INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = @TenLoaiThe);

    BEGIN TRANSACTION;

    -- Khoa ho so khach: hai quay cung cap the cho mot khach thi lam lan luot, khong ra hai the cung loai.
    SELECT @TrangThaiTK = TrangThaiTaiKhoan
    FROM dbo.KHACH_HANG WITH (UPDLOCK, HOLDLOCK)
    WHERE MaKhachHang = @MaKhachHang;

    -- The cung loai da co (uu tien the dang khoa de khong lach bang the khac).
    SELECT TOP (1) @MaThe = MaThe, @TrangThaiThe = TrangThai
    FROM dbo.THE_UU_DAI
    WHERE MaKhachHang = @MaKhachHang AND MaLoaiThe = @MaLoaiThe
    ORDER BY CASE WHEN TrangThai = N'Khóa' THEN 0 ELSE 1 END, NgayKetThuc DESC;

    IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';
    ELSE IF @TenLoaiThe IS NULL OR @TenLoaiThe NOT IN (N'Học sinh', N'Sinh viên') OR @MaLoaiThe IS NULL
        SET @MaKetQua = 'LOAI_THE_KHONG_HOP_LE';
    ELSE IF @NgayKetThuc IS NULL OR @NgayKetThuc < @HomNay OR @NgayKetThuc > DATEADD(YEAR, 10, @HomNay)
        SET @MaKetQua = 'HAN_THE_KHONG_HOP_LE';
    ELSE IF @TrangThaiTK IS NULL
        SET @MaKetQua = 'KHONG_TIM_THAY_KHACH_HANG';
    ELSE IF @TrangThaiTK <> N'Hoạt động'
        SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
    ELSE IF @TrangThaiThe = N'Khóa'
        SET @MaKetQua = 'THE_BI_KHOA';
    ELSE IF @MaThe IS NULL
    BEGIN
        INSERT dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
        VALUES (@MaKhachHang, @MaLoaiThe, @HomNay, @NgayKetThuc, N'Còn hiệu lực');
        SET @MaThe = SCOPE_IDENTITY();
    END
    ELSE
        UPDATE dbo.THE_UU_DAI
        SET NgayBatDau = @HomNay, NgayKetThuc = @NgayKetThuc, TrangThai = N'Còn hiệu lực'
        WHERE MaThe = @MaThe;

    COMMIT TRANSACTION;

    SELECT @MaKetQua AS MaKetQua, CASE WHEN @MaKetQua = 'OK' THEN @MaThe END AS MaThe;
END;
GO

PRINT N'quay/06: da cai dang ky thanh vien va cap the uu dai tai quay.';
GO

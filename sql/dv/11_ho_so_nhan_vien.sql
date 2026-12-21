USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF TYPE_ID(N'dv.DanhSachViTri') IS NULL
    EXEC(N'CREATE TYPE dv.DanhSachViTri AS TABLE (MaViTri VARCHAR(20) PRIMARY KEY)');
GO

CREATE OR ALTER FUNCTION dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy INT, @MaCumRap INT, @LucNay DATETIME2(7))
RETURNS TABLE
AS
RETURN (
    SELECT ca.MaNhanVien
    FROM dv.fn_QuyenNhanVienTrongCa(@MaQuanLy, @LucNay) ca
    WHERE ca.LoaiNghiepVu = N'Quản lý' AND ca.MaCumRap = @MaCumRap
);
GO

CREATE OR ALTER FUNCTION dv.fn_KhungGioPhanCa(@NgayLam DATE, @GioBatDau TIME(0), @GioKetThuc TIME(0))
RETURNS TABLE
AS
RETURN (
    SELECT DATEADD(DAY, DATEDIFF(DAY, '19000101', @NgayLam), CONVERT(DATETIME2(0), @GioBatDau)) AS BatDau,
           DATEADD(DAY, DATEDIFF(DAY, '19000101', @NgayLam) + CASE WHEN @GioKetThuc < @GioBatDau THEN 1 ELSE 0 END,
                   CONVERT(DATETIME2(0), @GioKetThuc)) AS KetThuc
);
GO

-- QL1. Truyền mã nhân viên để lấy chi tiết, hoặc truyền bộ lọc để lấy danh sách.
CREATE OR ALTER PROCEDURE dv.sp_DocHoSoNhanVien
    @MaQuanLy INT,
    @MaCumRap INT,
    @MaNhanVien INT = NULL,
    @TuKhoa NVARCHAR(100) = NULL,
    @LoaiNV NVARCHAR(30) = NULL,
    @TrangThai NVARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @MaNhanVien IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN
        WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống'
    )
    BEGIN
        SELECT 'KHONG_TIM_THAY_NHAN_VIEN' AS MaKetQua;
        RETURN;
    END;

    SET @TuKhoa = NULLIF(TRIM(@TuKhoa), N'');
    DECLARE @MaTimKiem INT = TRY_CONVERT(INT, CASE WHEN LEFT(@TuKhoa, 2) = N'NV' THEN SUBSTRING(@TuKhoa, 3, 100) ELSE @TuKhoa END);

    SELECT 'OK' AS MaKetQua;
    IF @MaNhanVien IS NOT NULL
    BEGIN
        SELECT MaNhanVien, MaCumRapQuanLy, HoTen, NgaySinh, GioiTinh, CMND_CCCD,
               DiaChi, DienThoai, LoaiNV, ChucVu, LuongCoBan, TrangThai, LoaiHinhLamViec, HinhThucLuong
        FROM dbo.NHAN_VIEN
        WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống';
        RETURN;
    END;

    SELECT MaNhanVien, HoTen, LoaiNV, ChucVu, TrangThai, LoaiHinhLamViec, HinhThucLuong
    FROM dbo.NHAN_VIEN
    WHERE MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống'
      AND (@LoaiNV IS NULL OR LoaiNV = @LoaiNV)
      AND (@TrangThai IS NULL OR TrangThai = @TrangThai)
      AND (@TuKhoa IS NULL OR MaNhanVien = @MaTimKiem OR CHARINDEX(@TuKhoa, HoTen) > 0)
    ORDER BY HoTen, MaNhanVien;
END;
GO

-- QL1. MaNhanVien NULL khi thêm, hoặc mã hồ sơ đang chỉnh sửa.
CREATE OR ALTER PROCEDURE dv.sp_LuuHoSoNhanVien
    @MaQuanLy INT,
    @MaCumRap INT,
    @MaNhanVien INT,
    @HoTen NVARCHAR(300),
    @NgaySinh DATE,
    @GioiTinh NVARCHAR(20),
    @CMND_CCCD VARCHAR(30),
    @DienThoai VARCHAR(30),
    @LoaiNV NVARCHAR(30),
    @LuongCoBan DECIMAL(18,2),
    @DiaChi NVARCHAR(400) = NULL,
    @ChucVu NVARCHAR(100) = NULL,
    @TrangThai NVARCHAR(20) = N'Đang làm',
    @ViTri dv.DanhSachViTri READONLY,
    @TuChonViTri BIT = 0,
    @LoaiHinhLamViec VARCHAR(20) = NULL,
    @HinhThucLuong NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SET @HoTen = NULLIF(TRIM(@HoTen), N'');
    SET @CMND_CCCD = TRIM(@CMND_CCCD);
    SET @DienThoai = TRIM(@DienThoai);
    SET @DiaChi = NULLIF(TRIM(@DiaChi), N'');
    SET @ChucVu = NULLIF(TRIM(@ChucVu), N'');
    IF @HoTen IS NULL OR LEN(@HoTen) > 100 OR @NgaySinh IS NULL OR @NgaySinh > CONVERT(DATE, @LucNay)
       OR @GioiTinh IS NULL OR @GioiTinh NOT IN (N'Nam', N'Nữ', N'Khác')
       OR @CMND_CCCD IS NULL OR LEN(@CMND_CCCD) NOT IN (9, 12) OR @CMND_CCCD LIKE '%[^0-9]%'
       OR @DienThoai IS NULL OR @DienThoai NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
       OR @LoaiNV IS NULL OR @LoaiNV NOT IN (N'Quản lý', N'Bán vé', N'Dịch vụ', N'Soát vé', N'Kỹ thuật')
       OR @LuongCoBan IS NULL OR @LuongCoBan <= 0 OR LEN(@DiaChi) > 200 OR LEN(@ChucVu) > 50
       OR @LoaiHinhLamViec NOT IN ('Full-time', 'Part-time')
       OR @HinhThucLuong NOT IN (N'Theo tháng', N'Theo giờ')
       OR @TrangThai IS NULL OR @TrangThai NOT IN (N'Đang làm', N'Nghỉ việc')
       OR (@TuChonViTri = 1 AND (@MaNhanVien IS NOT NULL
           OR EXISTS (SELECT MaViTri FROM @ViTri EXCEPT SELECT MaViTri FROM dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV))
           OR (@LoaiNV IN (N'Quản lý', N'Kỹ thuật') AND NOT EXISTS (SELECT 1 FROM @ViTri))))
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @LoaiHienTai NVARCHAR(30), @TenDangNhap VARCHAR(50);
    DECLARE @DoiNhomViTri BIT = 0;
    DECLARE @LuongHienTai DECIMAL(18,2), @HinhThucLuongHienTai NVARCHAR(30), @LoaiHinhHienTai VARCHAR(20);
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION LuuHoSoNhanVien;

        IF @MaNhanVien IS NOT NULL
        BEGIN
            SELECT @LoaiHienTai = LoaiNV, @TenDangNhap = TenDangNhap,
                   @LuongHienTai = LuongCoBan, @HinhThucLuongHienTai = HinhThucLuong, @LoaiHinhHienTai = LoaiHinhLamViec
            FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
            WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống';

            IF @LoaiHienTai IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_NHAN_VIEN';
            -- Đối chiếu trên hồ sơ đã khóa, không tin mức lương/khả năng sửa từ client.
            -- NULL của hai trường tùy chọn có nghĩa giữ nguyên theo phép COALESCE bên dưới.
            ELSE IF (@MaNhanVien = @MaQuanLy OR @LoaiHienTai = N'Quản lý') AND (
                @LuongCoBan <> @LuongHienTai
                OR CONVERT(VARBINARY(60), COALESCE(@HinhThucLuong, @HinhThucLuongHienTai, N''))
                    <> CONVERT(VARBINARY(60), COALESCE(@HinhThucLuongHienTai, N''))
                OR CONVERT(VARBINARY(20), COALESCE(@LoaiHinhLamViec, @LoaiHinhHienTai, ''))
                    <> CONVERT(VARBINARY(20), COALESCE(@LoaiHinhHienTai, ''))
            )
                SET @MaKetQua = CASE WHEN @MaNhanVien = @MaQuanLy THEN 'KHONG_DUOC_TU_SUA_LUONG' ELSE 'LUONG_QUAN_LY_CHI_QUAN_TRI' END;
            ELSE IF @LoaiHienTai <> @LoaiNV AND (@LoaiHienTai = N'Quản lý' OR @LoaiNV = N'Quản lý')
                SET @MaKetQua = 'LUONG_QUAN_LY_CHI_QUAN_TRI';
            ELSE IF @TenDangNhap IS NOT NULL AND @LoaiHienTai <> @LoaiNV
                SET @MaKetQua = 'LOAI_NV_DA_GAN_TAI_KHOAN';
        END;

        IF @MaNhanVien IS NULL AND @LoaiNV = N'Quản lý'
            SET @MaKetQua = 'LUONG_QUAN_LY_CHI_QUAN_TRI';

        IF @MaKetQua = 'OK' AND EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN WITH (UPDLOCK, HOLDLOCK)
            WHERE CMND_CCCD = @CMND_CCCD AND (@MaNhanVien IS NULL OR MaNhanVien <> @MaNhanVien)
        )
            SET @MaKetQua = 'CCCD_DA_TON_TAI';

        SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
        IF @MaKetQua = 'OK' AND NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
            SET @MaKetQua = 'KHONG_CO_QUYEN';

        IF @MaKetQua = 'OK' AND @LoaiHienTai <> @LoaiNV
           AND NOT (@LoaiHienTai IN (N'Bán vé', N'Dịch vụ', N'Soát vé') AND @LoaiNV IN (N'Bán vé', N'Dịch vụ', N'Soát vé'))
        BEGIN
            SET @DoiNhomViTri = 1;
            IF @TrangThai <> N'Nghỉ việc' AND EXISTS (
                SELECT 1 FROM dbo.PHAN_CONG_CA p
                JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
                CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
                WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai = N'Đã phân công' AND gio.KetThuc > @LucNay
                  AND NOT EXISTS (SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV) v WHERE v.MaViTri = p.MaViTri)
            )
                SET @MaKetQua = 'VI_TRI_DANG_CO_CA';
        END;

        IF @MaKetQua = 'OK' AND @MaNhanVien IS NULL
        BEGIN
            INSERT dbo.NHAN_VIEN (MaCumRapQuanLy, HoTen, NgaySinh, GioiTinh, CMND_CCCD,
                                  DienThoai, DiaChi, LoaiNV, ChucVu, LuongCoBan, TrangThai, LoaiHinhLamViec, HinhThucLuong)
            VALUES (@MaCumRap, @HoTen, @NgaySinh, @GioiTinh, @CMND_CCCD,
                    @DienThoai, @DiaChi, @LoaiNV, @ChucVu, @LuongCoBan, @TrangThai, @LoaiHinhLamViec, @HinhThucLuong);
            SET @MaNhanVien = CONVERT(INT, SCOPE_IDENTITY());
            IF @TuChonViTri = 1
                INSERT dbo.NHAN_VIEN_VI_TRI (MaNhanVien, MaViTri)
                SELECT @MaNhanVien, MaViTri FROM @ViTri;
            ELSE
                INSERT dbo.NHAN_VIEN_VI_TRI (MaNhanVien, MaViTri)
                SELECT @MaNhanVien, MaViTri FROM dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV);
        END
        ELSE IF @MaKetQua = 'OK'
        BEGIN
            UPDATE dbo.NHAN_VIEN
            SET HoTen = @HoTen, NgaySinh = @NgaySinh, GioiTinh = @GioiTinh,
                CMND_CCCD = @CMND_CCCD, DienThoai = @DienThoai, DiaChi = @DiaChi,
                LoaiNV = @LoaiNV, ChucVu = @ChucVu, LuongCoBan = @LuongCoBan, TrangThai = @TrangThai,
                LoaiHinhLamViec = COALESCE(@LoaiHinhLamViec, LoaiHinhLamViec),
                HinhThucLuong = COALESCE(@HinhThucLuong, HinhThucLuong)
            WHERE MaNhanVien = @MaNhanVien;

            IF @DoiNhomViTri = 1
            BEGIN
                DELETE dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien = @MaNhanVien;
                INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien, MaViTri)
                SELECT @MaNhanVien, MaViTri FROM dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV);
            END;

            IF @TrangThai = N'Nghỉ việc'
            BEGIN
                UPDATE p SET TrangThai = N'Hủy'
                FROM dbo.PHAN_CONG_CA p
                JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
                CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
                WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai = N'Đã phân công'
                  AND p.NgayLam >= DATEADD(DAY, -1, CONVERT(DATE, @LucNay))
                  AND gio.KetThuc > @LucNay;
            END;
        END;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION LuuHoSoNhanVien;
        THROW;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, CASE WHEN @MaKetQua = 'OK' THEN @MaNhanVien END AS MaNhanVien;
END;
GO

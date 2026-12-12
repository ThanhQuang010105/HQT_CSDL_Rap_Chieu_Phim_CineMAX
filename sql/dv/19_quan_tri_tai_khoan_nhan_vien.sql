USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- AD1. Quản trị xem hồ sơ toàn hệ thống, gồm cả hồ sơ chưa được gán cụm.
CREATE OR ALTER PROCEDURE dv.sp_DocHoSoTaoTaiKhoan
    @MaQuanTri INT,
    @TuKhoa NVARCHAR(100) = NULL,
    @TrangThaiTaiKhoan NVARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaQuanTri
          AND LoaiNV = N'Quản trị hệ thống' AND TrangThai = N'Đang làm' AND TrangThaiTaiKhoan = N'Hoạt động'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;
    IF @TrangThaiTaiKhoan IS NOT NULL
       AND @TrangThaiTaiKhoan NOT IN (N'Chưa có tài khoản', N'Hoạt động', N'Khóa')
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;
    SET @TuKhoa = NULLIF(TRIM(@TuKhoa), N'');
    DECLARE @MaTim INT = TRY_CONVERT(INT, CASE WHEN LEFT(@TuKhoa, 2) = N'NV' THEN SUBSTRING(@TuKhoa, 3, 100) ELSE @TuKhoa END);
    SELECT 'OK' AS MaKetQua;
    SELECT n.MaNhanVien, n.HoTen, n.LoaiNV, n.TrangThai, n.MaCumRapQuanLy, r.TenCumRap,
           n.TenDangNhap, n.TrangThaiTaiKhoan, n.DauPhienTaiKhoan AS PhienBan
    FROM dbo.NHAN_VIEN n
    LEFT JOIN dbo.CUM_RAP r ON r.MaCumRap = n.MaCumRapQuanLy
    WHERE n.LoaiNV <> N'Quản trị hệ thống'
      AND (@TuKhoa IS NULL OR n.MaNhanVien = @MaTim OR CHARINDEX(@TuKhoa, n.HoTen) > 0
           OR CHARINDEX(@TuKhoa, n.TenDangNhap) > 0)
      AND (@TrangThaiTaiKhoan IS NULL OR n.TrangThaiTaiKhoan = @TrangThaiTaiKhoan)
    ORDER BY n.HoTen, n.MaNhanVien;
END;
GO

-- Phiên bản đã xem (DauPhienTaiKhoan đổi sau mỗi thao tác) chặn thao tác đồng thời ghi đè nhau,
-- kể cả cấp lại mật khẩu là thao tác không làm đổi trạng thái tài khoản.
-- Mật khẩu mới nhận dưới dạng băm từ backend.
CREATE OR ALTER PROCEDURE dv.sp_CapNhatTaiKhoanNhanVien
    @MaQuanTri INT,
    @MaNhanVien INT,
    @TrangThaiDaXem NVARCHAR(20),
    @TrangThaiMoi NVARCHAR(20) = NULL,
    @MatKhauMaHoa VARCHAR(1000) = NULL,
    @PhienBanDaXem UNIQUEIDENTIFIER = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @PhienBanDaXem IS NULL OR @TrangThaiDaXem IS NULL OR @TrangThaiDaXem NOT IN (N'Hoạt động', N'Khóa')
       OR (@TrangThaiMoi IS NULL AND @MatKhauMaHoa IS NULL)
       OR (@TrangThaiMoi IS NOT NULL AND (@TrangThaiMoi NOT IN (N'Hoạt động', N'Khóa') OR @MatKhauMaHoa IS NOT NULL))
       OR (@MatKhauMaHoa IS NOT NULL AND LEN(@MatKhauMaHoa) NOT BETWEEN 1 AND 255)
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS UNIQUEIDENTIFIER) AS PhienBan;
        RETURN;
    END;

    DECLARE @Ma VARCHAR(32) = 'OK', @TrangThai NVARCHAR(20), @LamViec NVARCHAR(20),
            @PhienBan UNIQUEIDENTIFIER, @PhienBanMoi UNIQUEIDENTIFIER = NEWID(),
            @TuMoGiaoTac BIT = IIF(@@TRANCOUNT = 0, 1, 0);
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION CapNhatTaiKhoanNhanVien;
        IF NOT EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaQuanTri AND LoaiNV = N'Quản trị hệ thống'
              AND TrangThai = N'Đang làm' AND TrangThaiTaiKhoan = N'Hoạt động'
        )
            SET @Ma = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            SELECT @TrangThai = TrangThaiTaiKhoan, @LamViec = TrangThai, @PhienBan = DauPhienTaiKhoan
            FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
            WHERE MaNhanVien = @MaNhanVien AND LoaiNV <> N'Quản trị hệ thống';
            IF @TrangThai IS NULL SET @Ma = 'KHONG_TIM_THAY_NHAN_VIEN';
            ELSE IF @TrangThai = N'Chưa có tài khoản' SET @Ma = 'NHAN_VIEN_CHUA_CO_TAI_KHOAN';
            ELSE IF @TrangThai <> @TrangThaiDaXem OR @PhienBan <> @PhienBanDaXem SET @Ma = 'TAI_KHOAN_DA_THAY_DOI';
            ELSE IF @LamViec = N'Nghỉ việc' AND (@TrangThaiMoi = N'Hoạt động' OR @MatKhauMaHoa IS NOT NULL)
                SET @Ma = 'NHAN_VIEN_DA_NGHI_VIEC';
            ELSE IF @TrangThaiMoi IS NOT NULL AND @TrangThaiMoi = @TrangThai
                SET @Ma = 'TAI_KHOAN_DA_THAY_DOI';
            ELSE
                UPDATE dbo.NHAN_VIEN
                SET TrangThaiTaiKhoan = COALESCE(@TrangThaiMoi, TrangThaiTaiKhoan),
                    MatKhauMaHoa = COALESCE(@MatKhauMaHoa, MatKhauMaHoa),
                    DauPhienTaiKhoan = @PhienBanMoi
                WHERE MaNhanVien = @MaNhanVien;
        END;
        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION CapNhatTaiKhoanNhanVien;
        THROW;
    END CATCH;
    SELECT @Ma AS MaKetQua, CASE WHEN @Ma = 'OK' THEN @PhienBanMoi END AS PhienBan;
END;
GO

-- Mật khẩu được băm tại backend bằng PasswordHasher trước khi gọi SQL.
-- Quyền nghiệp vụ khi đăng nhập tiếp tục được suy ra từ vị trí trong ca.
CREATE OR ALTER PROCEDURE dv.sp_TaoTaiKhoanNhanVien
    @MaQuanTri INT,
    @MaNhanVien INT,
    @TenDangNhap VARCHAR(100),
    @MatKhauMaHoa VARCHAR(1000)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @TenDangNhap = TRIM(@TenDangNhap);
    IF @MaNhanVien IS NULL OR @MaNhanVien <= 0 OR @TenDangNhap IS NULL
       OR LEN(@TenDangNhap) NOT BETWEEN 1 AND 50
       OR @TenDangNhap COLLATE Latin1_General_100_BIN2 LIKE '%[^A-Za-z0-9._@-]%'
       OR @MatKhauMaHoa IS NULL OR LEN(@MatKhauMaHoa) NOT BETWEEN 1 AND 255
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS INT) AS MaNhanVien;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @TrangThai NVARCHAR(20), @TrangThaiTK NVARCHAR(20),
            @TuMoGiaoTac BIT = IIF(@@TRANCOUNT = 0, 1, 0);
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION TaoTaiKhoanNhanVien;

        -- Một thao tác tạo tài khoản chỉ được thực hiện bởi quản trị đang hoạt động.
        IF NOT EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaQuanTri
              AND LoaiNV = N'Quản trị hệ thống' AND TrangThai = N'Đang làm' AND TrangThaiTaiKhoan = N'Hoạt động'
        )
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            SELECT @TrangThai = TrangThai, @TrangThaiTK = TrangThaiTaiKhoan
            FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
            WHERE MaNhanVien = @MaNhanVien AND LoaiNV <> N'Quản trị hệ thống';
            IF @TrangThai IS NULL SET @MaKetQua = 'KHONG_TIM_THAY_NHAN_VIEN';
            ELSE IF @TrangThai <> N'Đang làm' SET @MaKetQua = 'NHAN_VIEN_DA_NGHI_VIEC';
            ELSE IF @TrangThaiTK <> N'Chưa có tài khoản' SET @MaKetQua = 'NHAN_VIEN_DA_CO_TAI_KHOAN';
            ELSE IF EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE TenDangNhap = @TenDangNhap)
                SET @MaKetQua = 'TEN_DANG_NHAP_DA_TON_TAI';
            ELSE
                UPDATE dbo.NHAN_VIEN
                SET TenDangNhap = @TenDangNhap, MatKhauMaHoa = @MatKhauMaHoa, TrangThaiTaiKhoan = N'Hoạt động'
                WHERE MaNhanVien = @MaNhanVien;
        END;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        DECLARE @Loi INT = ERROR_NUMBER();
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION TaoTaiKhoanNhanVien;
        -- Chỉ mục duy nhất bảo vệ cả trường hợp hai phiên cùng chọn một tên đăng nhập.
        IF @TuMoGiaoTac = 1 AND @Loi IN (2601, 2627)
            SET @MaKetQua = 'TEN_DANG_NHAP_DA_TON_TAI';
        ELSE THROW;
    END CATCH;
    SELECT @MaKetQua AS MaKetQua, CASE WHEN @MaKetQua = 'OK' THEN @MaNhanVien END AS MaNhanVien;
END;
GO

USE CineMaxDB;
GO

IF TYPE_ID(N'dv.DongNhapTonDauKy') IS NULL
    EXEC(N'CREATE TYPE dv.DongNhapTonDauKy AS TABLE (
        MaSanPham INT NOT NULL PRIMARY KEY,
        SoLuong INT NOT NULL CHECK (SoLuong >= 0)
    );');
GO

CREATE OR ALTER PROCEDURE dv.sp_DocTonHienTai
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT p.MaSanPham, p.TenSanPham, p.DonViTinh, k.SoLuongTon,
           p.MaAnhDaiDien, a.ObjectKey, k.MucTonToiThieu,
           CONVERT(BIT, CASE WHEN k.MaSanPham IS NULL THEN NULL
               WHEN k.SoLuongTon <= k.MucTonToiThieu THEN 1 ELSE 0 END) AS DuoiNguong
    FROM dbo.SAN_PHAM p
    LEFT JOIN dbo.TON_KHO k ON k.MaSanPham = p.MaSanPham AND k.MaCumRap = @MaCumRap
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhDaiDien
    WHERE p.TrangThai = N'Đang bán' OR k.MaSanPham IS NOT NULL
    ORDER BY p.TenSanPham, p.MaSanPham;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_DocKhoNhapDauKy
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT p.MaSanPham, p.TenSanPham, p.DonViTinh, k.SoLuongTon,
           p.MaAnhDaiDien, a.ObjectKey, k.MucTonToiThieu,
           CONVERT(BIT, CASE WHEN k.MaSanPham IS NULL THEN NULL
               WHEN k.SoLuongTon <= k.MucTonToiThieu THEN 1 ELSE 0 END) AS DuoiNguong
    FROM dbo.SAN_PHAM p
    LEFT JOIN dbo.TON_KHO k ON k.MaSanPham = p.MaSanPham AND k.MaCumRap = @MaCumRap
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhDaiDien
    WHERE p.TrangThai = N'Đang bán' AND k.MaSanPham IS NULL
    ORDER BY p.TenSanPham, p.MaSanPham;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_NhapTonDauKy
    @MaCumRap INT,
    @MaNhanVien INT,
    @CacDong dv.DongNhapTonDauKy READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, 0 AS SoDong;
        RETURN;
    END;

    IF NOT EXISTS (SELECT 1 FROM @CacDong)
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, 0 AS SoDong;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoDong INT = 0, @KetQuaKhoa INT;
    DECLARE @TaiNguyenKhoa NVARCHAR(255) = CONCAT(N'dv.nhap-ton-dau-ky.', @MaCumRap);

    BEGIN TRY
        BEGIN TRANSACTION;

        -- Các đợt nhập đầu kỳ cùng rạp lần lượt đọc và ghi. PK bảo vệ thêm nếu luồng khác tạo dòng tồn.
        EXEC @KetQuaKhoa = sys.sp_getapplock @Resource = @TaiNguyenKhoa,
            @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 5000;

        IF @KetQuaKhoa < 0
            SET @MaKetQua = 'THU_LAI';
        ELSE IF EXISTS (
            SELECT 1 FROM @CacDong d
            LEFT JOIN dbo.SAN_PHAM p WITH (HOLDLOCK) ON p.MaSanPham = d.MaSanPham AND p.TrangThai = N'Đang bán'
            WHERE p.MaSanPham IS NULL
        )
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        ELSE IF EXISTS (
            SELECT 1 FROM @CacDong d JOIN dbo.TON_KHO k
                ON k.MaSanPham = d.MaSanPham AND k.MaCumRap = @MaCumRap
        )
            SET @MaKetQua = 'DA_CO_TON';
        ELSE
        BEGIN
            INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon)
            SELECT MaSanPham, @MaCumRap, SoLuong FROM @CacDong;
            SET @SoDong = @@ROWCOUNT;

            -- Tồn bằng 0 vẫn khởi tạo dòng kho nhưng không phát sinh lượng hàng di chuyển.
            INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, LoaiBienDong, SoLuong)
            SELECT MaSanPham, @MaCumRap, @MaNhanVien, N'Nhập đầu kỳ', SoLuong
            FROM @CacDong WHERE SoLuong > 0;
        END;

        COMMIT TRANSACTION;
        SELECT @MaKetQua AS MaKetQua, @SoDong AS SoDong;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627)
            SELECT 'DA_CO_TON' AS MaKetQua, 0 AS SoDong;
        ELSE IF ERROR_NUMBER() = 1205
            SELECT 'THU_LAI' AS MaKetQua, 0 AS SoDong;
        ELSE
            THROW;
    END CATCH;
END;
GO

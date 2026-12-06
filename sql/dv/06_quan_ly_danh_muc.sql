USE CineMaxDB;
GO

-- QL4: Danh mục sản phẩm dùng chung, không phụ thuộc tồn kho của từng cụm rạp.
-- Đầu vào: @TuKhoa (mã SP/tên), @LoaiSanPham, @TrangThai.
-- NULL hoặc chuỗi trắng: không áp dụng bộ lọc tương ứng.
-- Đầu ra: một result set, gồm sản phẩm và metadata ảnh đại diện (có thể NULL).
-- Không phân trang; không ghi hoặc tạo tồn kho. Quyền quản lý được kiểm tra tại API.
CREATE OR ALTER PROCEDURE dv.sp_LayDanhSachSanPham
    @TuKhoa NVARCHAR(100) = NULL,
    @LoaiSanPham NVARCHAR(20) = NULL,
    @TrangThai NVARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SET @TuKhoa = NULLIF(LTRIM(RTRIM(@TuKhoa)), N'');
    SET @LoaiSanPham = NULLIF(LTRIM(RTRIM(@LoaiSanPham)), N'');
    SET @TrangThai = NULLIF(LTRIM(RTRIM(@TrangThai)), N'');

    IF @LoaiSanPham IS NOT NULL AND @LoaiSanPham NOT IN (N'Bắp', N'Nước', N'Souvenir', N'Khác')
        THROW 51001, N'Loại sản phẩm không hợp lệ.', 1;

    IF @TrangThai IS NOT NULL AND @TrangThai NOT IN (N'Đang bán', N'Ngừng bán')
        THROW 51002, N'Trạng thái sản phẩm không hợp lệ.', 1;

    SELECT p.MaSanPham, ma.MaHienThi, p.TenSanPham, p.LoaiSanPham,
           p.DonViTinh, p.DonGia, p.TrangThai, p.MaAnhDaiDien,
           a.ObjectKey,
           (SELECT COUNT(*)
            FROM dbo.CHI_TIET_COMBO ct
            JOIN dbo.COMBO c ON c.MaCombo = ct.MaCombo
            WHERE ct.MaSanPham = p.MaSanPham AND c.TrangThai = N'Đang bán') AS SoComboDangBan
    FROM dbo.SAN_PHAM p
    CROSS APPLY (VALUES (CONCAT(N'SP',
        CASE WHEN p.MaSanPham < 1000
            THEN RIGHT(N'000' + CONVERT(NVARCHAR(10), p.MaSanPham), 3)
            ELSE CONVERT(NVARCHAR(10), p.MaSanPham)
        END))) ma(MaHienThi)
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhDaiDien
    WHERE (@LoaiSanPham IS NULL OR p.LoaiSanPham = @LoaiSanPham)
      AND (@TrangThai IS NULL OR p.TrangThai = @TrangThai)
      AND (@TuKhoa IS NULL
           OR CHARINDEX(@TuKhoa, p.TenSanPham) > 0
           OR CHARINDEX(@TuKhoa, ma.MaHienThi) > 0)
    ORDER BY p.TenSanPham, p.MaSanPham;
END;
GO

-- Mã NULL tạo sản phẩm mới với trạng thái mặc định. Khi sửa chỉ cập nhật thông tin mô tả và giá.
CREATE OR ALTER PROCEDURE dv.sp_LuuSanPham
    @MaSanPham INT,
    @TenSanPham NVARCHAR(100),
    @LoaiSanPham NVARCHAR(20),
    @DonViTinh NVARCHAR(20),
    @DonGia DECIMAL(18,2)
AS
BEGIN
    SET NOCOUNT ON;

    IF @LoaiSanPham IS NULL OR @LoaiSanPham NOT IN (N'Bắp', N'Nước', N'Souvenir', N'Khác')
        THROW 51001, N'Loại sản phẩm không hợp lệ.', 1;

    IF @MaSanPham IS NULL
    BEGIN
        INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
        OUTPUT inserted.MaSanPham
        VALUES (@TenSanPham, @LoaiSanPham, @DonViTinh, @DonGia);
        RETURN;
    END;

    UPDATE dbo.SAN_PHAM
    SET TenSanPham = @TenSanPham, LoaiSanPham = @LoaiSanPham,
        DonViTinh = @DonViTinh, DonGia = @DonGia
    OUTPUT inserted.MaSanPham
    WHERE MaSanPham = @MaSanPham;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_DoiTrangThaiSanPham
    @MaSanPham INT,
    @TrangThai NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;

    IF @TrangThai IS NULL OR @TrangThai NOT IN (N'Đang bán', N'Ngừng bán')
        THROW 51002, N'Trạng thái sản phẩm không hợp lệ.', 1;

    UPDATE dbo.SAN_PHAM
    SET TrangThai = CASE WHEN @TrangThai = N'Đang bán' THEN N'Đang bán' ELSE N'Ngừng bán' END
    OUTPUT inserted.MaSanPham
    WHERE MaSanPham = @MaSanPham;
END;
GO

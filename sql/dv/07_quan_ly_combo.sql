USE CineMaxDB;
GO

IF TYPE_ID(N'dv.ThanhPhanCombo') IS NULL
    EXEC(N'CREATE TYPE dv.ThanhPhanCombo AS TABLE (
        MaSanPham INT NOT NULL,
        SoLuong INT NOT NULL
    );');
GO

-- Một dòng cho mỗi thành phần. Combo cũ chưa có thành phần vẫn xuất hiện trong danh mục.
CREATE OR ALTER PROCEDURE dv.sp_LayDanhSachCombo
    @TuKhoa NVARCHAR(100) = NULL,
    @TrangThai NVARCHAR(20) = NULL,
    @MaCombo INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SET @TuKhoa = NULLIF(LTRIM(RTRIM(@TuKhoa)), N'');
    SET @TrangThai = NULLIF(LTRIM(RTRIM(@TrangThai)), N'');
    IF @TrangThai IS NOT NULL AND @TrangThai NOT IN (N'Đang bán', N'Ngừng bán')
        THROW 51003, N'Trạng thái combo không hợp lệ.', 1;

    SELECT c.MaCombo, c.TenCombo, c.GiaCombo, c.MoTa, c.TrangThai,
           c.MaAnhDaiDien, a.ObjectKey,
           ct.MaSanPham, p.TenSanPham, p.DonViTinh, ct.SoLuong
    FROM dbo.COMBO c WITH (HOLDLOCK)
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = c.MaAnhDaiDien
    LEFT JOIN dbo.CHI_TIET_COMBO ct ON ct.MaCombo = c.MaCombo
    LEFT JOIN dbo.SAN_PHAM p ON p.MaSanPham = ct.MaSanPham
    WHERE (@MaCombo IS NULL OR c.MaCombo = @MaCombo)
      AND (@TrangThai IS NULL OR c.TrangThai = @TrangThai)
      AND (@TuKhoa IS NULL OR CHARINDEX(@TuKhoa, c.TenCombo) > 0)
    ORDER BY c.TenCombo, c.MaCombo, ct.MaSanPham;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_LuuCombo
    @MaCombo INT,
    @TenCombo NVARCHAR(100),
    @GiaCombo DECIMAL(18,2),
    @MoTa NVARCHAR(300),
    @ThanhPhan dv.ThanhPhanCombo READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @TenCombo = NULLIF(LTRIM(RTRIM(@TenCombo)), N'');
    SET @MoTa = NULLIF(LTRIM(RTRIM(@MoTa)), N'');
    IF @TenCombo IS NULL OR @GiaCombo IS NULL OR @GiaCombo <= 0
        THROW 51004, N'Tên combo và giá bán hợp lệ là bắt buộc.', 1;

    IF NOT EXISTS (SELECT 1 FROM @ThanhPhan)
        OR EXISTS (SELECT 1 FROM @ThanhPhan WHERE MaSanPham <= 0 OR SoLuong <= 0)
        THROW 51005, N'Combo cần ít nhất một sản phẩm với số lượng nguyên dương.', 1;

    IF EXISTS (SELECT 1 FROM @ThanhPhan GROUP BY MaSanPham HAVING SUM(CONVERT(BIGINT, SoLuong)) > 2147483647)
        THROW 51005, N'Tổng số lượng của một sản phẩm vượt quá giới hạn.', 1;

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;

        IF @MaCombo IS NULL
        BEGIN
            INSERT dbo.COMBO (TenCombo, GiaCombo, MoTa) VALUES (@TenCombo, @GiaCombo, @MoTa);
            SET @MaCombo = CONVERT(INT, SCOPE_IDENTITY());
        END
        ELSE
        BEGIN
            -- Lấy khóa trên dòng combo trước khi thay thành phần, cùng thứ tự với luồng lập phiếu.
            UPDATE dbo.COMBO SET TenCombo = @TenCombo, GiaCombo = @GiaCombo, MoTa = @MoTa
            WHERE MaCombo = @MaCombo;
            IF @@ROWCOUNT = 0
            BEGIN
                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                RETURN;
            END;
        END;

        IF EXISTS (
            SELECT 1 FROM @ThanhPhan tp
            LEFT JOIN dbo.SAN_PHAM p WITH (HOLDLOCK) ON p.MaSanPham = tp.MaSanPham
            WHERE p.MaSanPham IS NULL
        )
            THROW 51006, N'Có sản phẩm thành phần không tồn tại.', 1;

        DELETE FROM dbo.CHI_TIET_COMBO WHERE MaCombo = @MaCombo;
        INSERT dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong)
        SELECT @MaCombo, MaSanPham, SUM(CONVERT(BIGINT, SoLuong))
        FROM @ThanhPhan
        GROUP BY MaSanPham;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        SELECT @MaCombo AS MaCombo;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_DoiTrangThaiCombo
    @MaCombo INT,
    @TrangThai NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;

    IF @TrangThai IS NULL OR @TrangThai NOT IN (N'Đang bán', N'Ngừng bán')
        THROW 51003, N'Trạng thái combo không hợp lệ.', 1;

    UPDATE c
    SET TrangThai = CASE WHEN @TrangThai = N'Đang bán' THEN N'Đang bán' ELSE N'Ngừng bán' END
    OUTPUT inserted.MaCombo
    FROM dbo.COMBO c
    WHERE c.MaCombo = @MaCombo
      AND (@TrangThai = N'Ngừng bán' OR EXISTS (
          SELECT 1 FROM dbo.CHI_TIET_COMBO ct WHERE ct.MaCombo = c.MaCombo
      ));

    IF @@ROWCOUNT = 0 AND EXISTS (SELECT 1 FROM dbo.COMBO WHERE MaCombo = @MaCombo)
        THROW 51005, N'Cần thêm thành phần trước khi mở bán combo.', 1;
END;
GO

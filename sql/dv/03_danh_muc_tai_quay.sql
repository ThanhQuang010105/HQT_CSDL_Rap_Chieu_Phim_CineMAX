-- Chạy sau script tạo bảng và 00_contracts/02_tep_anh.sql trên CineMaxDB.
USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE dv.sp_LayDanhMucBanTaiQuay
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE MaCumRap = @MaCumRap)
        THROW 51000, N'Cụm rạp không hợp lệ.', 1;

    -- Dùng cùng số tồn của rạp cho danh mục và thành phần combo.
    DECLARE @TonTaiRap TABLE (MaSanPham INT PRIMARY KEY, SoLuongTon INT NOT NULL, MucTonToiThieu INT NOT NULL);
    INSERT @TonTaiRap (MaSanPham, SoLuongTon, MucTonToiThieu)
    SELECT MaSanPham, SoLuongTon, MucTonToiThieu FROM dbo.TON_KHO WHERE MaCumRap = @MaCumRap;

    DECLARE @DanhMuc TABLE (
        MaSanPham INT NULL,
        MaCombo INT NULL,
        Ten NVARCHAR(100) NOT NULL,
        DonGia DECIMAL(18,2) NOT NULL,
        DonViTinh NVARCHAR(20) NOT NULL,
        SoLuongCoTheBan INT NOT NULL,
        LoaiSanPham NVARCHAR(20) NOT NULL,
        MucTonToiThieu INT NULL,
        MaAnhDaiDien INT NULL
    );

    INSERT @DanhMuc (MaSanPham, MaCombo, Ten, DonGia, DonViTinh, SoLuongCoTheBan, LoaiSanPham, MucTonToiThieu, MaAnhDaiDien)
    SELECT p.MaSanPham, NULL, p.TenSanPham, p.DonGia, p.DonViTinh,
           ISNULL(k.SoLuongTon, 0), p.LoaiSanPham, ISNULL(k.MucTonToiThieu, 0), p.MaAnhDaiDien
    FROM dbo.SAN_PHAM p LEFT JOIN @TonTaiRap k ON k.MaSanPham = p.MaSanPham
    WHERE p.TrangThai = N'Đang bán'
    UNION ALL
    SELECT NULL, c.MaCombo, c.TenCombo, c.GiaCombo, N'combo', 0, N'Combo', NULL, c.MaAnhDaiDien
    FROM dbo.COMBO c
    WHERE c.TrangThai = N'Đang bán';

    DECLARE @ThanhPhan TABLE (
        MaCombo INT NOT NULL,
        MaSanPham INT NOT NULL,
        TenSanPham NVARCHAR(100) NOT NULL,
        DonViTinh NVARCHAR(20) NOT NULL,
        SoLuongCan INT NOT NULL,
        SoLuongTon INT NOT NULL,
        MucTonToiThieu INT NOT NULL,
        PRIMARY KEY (MaCombo, MaSanPham)
    );

    INSERT @ThanhPhan (MaCombo, MaSanPham, TenSanPham, DonViTinh, SoLuongCan, SoLuongTon, MucTonToiThieu)
    SELECT c.MaCombo, p.MaSanPham, p.TenSanPham, p.DonViTinh, c.SoLuong,
           ISNULL(k.SoLuongTon, 0), ISNULL(k.MucTonToiThieu, 0)
    FROM @DanhMuc d
    JOIN dbo.CHI_TIET_COMBO c ON c.MaCombo = d.MaCombo
    JOIN dbo.SAN_PHAM p ON p.MaSanPham = c.MaSanPham
    LEFT JOIN @TonTaiRap k ON k.MaSanPham = p.MaSanPham;

    -- Chia nguyên theo mỗi thành phần. Món đủ ít phần nhất quyết định số combo bán được.
    UPDATE d SET SoLuongCoTheBan = g.SoLuongCombo
    FROM @DanhMuc d
    JOIN (
        SELECT MaCombo, MIN(SoLuongTon / SoLuongCan) AS SoLuongCombo
        FROM @ThanhPhan
        GROUP BY MaCombo
    ) g ON g.MaCombo = d.MaCombo;

    -- Kết quả 1: mỗi dòng có một mã sản phẩm hoặc mã combo.
    SELECT d.MaSanPham, d.MaCombo, d.Ten, d.DonGia, d.DonViTinh, d.SoLuongCoTheBan,
           d.LoaiSanPham, d.MucTonToiThieu, a.ObjectKey
    FROM @DanhMuc d
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = d.MaAnhDaiDien
    ORDER BY CASE WHEN d.MaCombo IS NULL THEN 0 ELSE 1 END, d.Ten, d.MaCombo, d.MaSanPham;

    -- Kết quả 2: thành phần và tồn kho của các combo trong danh mục.
    SELECT MaCombo, MaSanPham, TenSanPham, DonViTinh, SoLuongCan, SoLuongTon, MucTonToiThieu
    FROM @ThanhPhan
    ORDER BY MaCombo, MaSanPham;
END;
GO

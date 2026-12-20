USE CineMaxDB;
GO

-- Đầu vào: sản phẩm, cụm rạp, quản lý đang trực, mức tồn nguyên không âm.
-- Đầu ra: MaKetQua (OK, KHONG_CO_QUYEN, CHUA_KHOI_TAO, DU_LIEU_KHONG_HOP_LE).
CREATE OR ALTER PROCEDURE dv.sp_CapNhatMucTonToiThieu
    @MaSanPham INT,
    @MaCumRap INT,
    @MaNhanVien INT,
    @MucTonToiThieu INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @MucTonToiThieu IS NULL OR @MucTonToiThieu < 0 OR @MaSanPham IS NULL OR @MaSanPham <= 0
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    -- Chỉ thay ngưỡng của dòng kho đã tồn tại, không ghi lại số tồn đọc trước đó.
    UPDATE dbo.TON_KHO
    SET MucTonToiThieu = @MucTonToiThieu, NgayCapNhat = SYSDATETIME()
    WHERE MaSanPham = @MaSanPham AND MaCumRap = @MaCumRap;

    SELECT CASE WHEN @@ROWCOUNT = 1 THEN 'OK' ELSE 'CHUA_KHOI_TAO' END AS MaKetQua;
END;
GO

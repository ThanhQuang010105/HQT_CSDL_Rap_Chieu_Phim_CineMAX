USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Kiem tra chi doc truoc moi thao tac don dep theo ID do client gui.
-- SP ghi van phai kiem tra lai chu phieu va trang thai duoi khoa.
CREATE OR ALTER FUNCTION datve.fn_CoQuyenPhieuOnline (
    @MaDatVe INT, @MaKhachHang INT, @MaBiMatPhienHash VARBINARY(32)
)
RETURNS BIT
AS
BEGIN
    RETURN CASE WHEN EXISTS (
        SELECT 1 FROM dbo.DAT_VE d
        LEFT JOIN dbo.KHACH_HANG k ON k.MaKhachHang = d.MaKhachHang
        LEFT JOIN datve.PHIEN_PHIEU_VANG_LAI p ON p.MaDatVe = d.MaDatVe
        WHERE d.MaDatVe = @MaDatVe AND d.KenhDat = N'Online'
          AND ((@MaKhachHang > 0 AND k.TenDangNhap IS NOT NULL AND d.MaKhachHang = @MaKhachHang)
            OR (@MaKhachHang IS NULL AND k.TenDangNhap IS NULL
                AND DATALENGTH(@MaBiMatPhienHash) = 32 AND p.MaBiMatHash = @MaBiMatPhienHash))
    ) THEN 1 ELSE 0 END;
END;
GO

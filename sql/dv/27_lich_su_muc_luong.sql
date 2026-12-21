USE CineMaxDB;
GO

IF OBJECT_ID(N'dbo.LICH_SU_MUC_LUONG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.LICH_SU_MUC_LUONG (
        MaThayDoi BIGINT IDENTITY(1,1) NOT NULL,
        MaNhanVien INT NOT NULL REFERENCES dbo.NHAN_VIEN(MaNhanVien) ON DELETE CASCADE,
        HieuLucTu DATETIME2(7) NOT NULL,
        LuongCoBan DECIMAL(18,2) NOT NULL,
        HinhThucLuong NVARCHAR(20) NULL,
        CONSTRAINT PK_LICH_SU_MUC_LUONG PRIMARY KEY (MaNhanVien, HieuLucTu DESC, MaThayDoi DESC)
    );
END;
GO

-- Lưu cùng giao tác cập nhật hồ sơ, cho cả luồng quản lý và quản trị.
CREATE OR ALTER TRIGGER dbo.trg_NHAN_VIEN_LichSuMucLuong
ON dbo.NHAN_VIEN
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT (UPDATE(LuongCoBan) OR UPDATE(HinhThucLuong)) RETURN;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7),
        SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @ThayDoi TABLE (
        MaNhanVien INT PRIMARY KEY,
        LuongCu DECIMAL(18,2), HinhThucCu NVARCHAR(20),
        LuongMoi DECIMAL(18,2), HinhThucMoi NVARCHAR(20)
    );

    INSERT @ThayDoi
    SELECT i.MaNhanVien, d.LuongCoBan, d.HinhThucLuong, i.LuongCoBan, i.HinhThucLuong
    FROM inserted i JOIN deleted d ON d.MaNhanVien = i.MaNhanVien
    WHERE EXISTS (
        SELECT i.LuongCoBan, CONVERT(VARBINARY(40), i.HinhThucLuong)
        EXCEPT SELECT d.LuongCoBan, CONVERT(VARBINARY(40), d.HinhThucLuong)
    );

    -- Dữ liệu cũ chỉ có mức hiện tại. Giữ mức trước lần sửa đầu tiên làm mốc cho các kỳ trước.
    INSERT dbo.LICH_SU_MUC_LUONG (MaNhanVien, HieuLucTu, LuongCoBan, HinhThucLuong)
    SELECT t.MaNhanVien, '19000101', t.LuongCu, t.HinhThucCu
    FROM @ThayDoi t
    WHERE NOT EXISTS (SELECT 1 FROM dbo.LICH_SU_MUC_LUONG l WHERE l.MaNhanVien = t.MaNhanVien);

    INSERT dbo.LICH_SU_MUC_LUONG (MaNhanVien, HieuLucTu, LuongCoBan, HinhThucLuong)
    SELECT MaNhanVien, @LucNay, LuongMoi, HinhThucMoi FROM @ThayDoi;
END;
GO

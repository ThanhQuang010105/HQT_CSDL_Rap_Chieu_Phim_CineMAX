USE CineMaxDB;
GO

-- Hồ sơ cũ cần được quản lý xác nhận đơn vị của LuongCoBan. NULL biểu thị chưa thiết lập.
IF COL_LENGTH(N'dbo.NHAN_VIEN', N'LoaiHinhLamViec') IS NULL
    ALTER TABLE dbo.NHAN_VIEN ADD LoaiHinhLamViec VARCHAR(12) NULL
        CONSTRAINT CK_NHAN_VIEN_LoaiHinhLamViec CHECK (LoaiHinhLamViec IN ('Full-time', 'Part-time'));

IF COL_LENGTH(N'dbo.NHAN_VIEN', N'HinhThucLuong') IS NULL
    ALTER TABLE dbo.NHAN_VIEN ADD HinhThucLuong NVARCHAR(20) NULL
        CONSTRAINT CK_NHAN_VIEN_HinhThucLuong CHECK (HinhThucLuong IN (N'Theo tháng', N'Theo giờ'));
GO

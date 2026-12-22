USE CineMaxDB;
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF COL_LENGTH(N'dbo.BANNER', N'TieuDe') IS NULL
        ALTER TABLE dbo.BANNER ADD TieuDe NVARCHAR(200) NOT NULL
            CONSTRAINT DF_BANNER_TieuDe DEFAULT N'Banner';
    IF COL_LENGTH(N'dbo.BANNER', N'MoTa') IS NULL
        ALTER TABLE dbo.BANNER ADD MoTa NVARCHAR(MAX) NULL;
    IF COL_LENGTH(N'dbo.BANNER', N'ThoiGianBatDau') IS NULL
        ALTER TABLE dbo.BANNER ADD ThoiGianBatDau DATETIME2(0) NOT NULL
            CONSTRAINT DF_BANNER_ThoiGianBatDau DEFAULT SYSDATETIME();
    IF COL_LENGTH(N'dbo.BANNER', N'ThoiGianKetThuc') IS NULL
        ALTER TABLE dbo.BANNER ADD ThoiGianKetThuc DATETIME2(0) NULL;
    IF COL_LENGTH(N'dbo.BANNER', N'TrangThai') IS NULL
        ALTER TABLE dbo.BANNER ADD TrangThai NVARCHAR(20) NOT NULL
            CONSTRAINT DF_BANNER_TrangThai DEFAULT N'Ẩn';
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    THROW;
END CATCH;
GO
-- Batch mới để SQL Server nhận các cột vừa thêm trước khi biên dịch CHECK.
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints
               WHERE parent_object_id=OBJECT_ID(N'dbo.BANNER') AND name=N'CK_BANNER_ThoiGian')
    ALTER TABLE dbo.BANNER WITH CHECK ADD CONSTRAINT CK_BANNER_ThoiGian
        CHECK (ThoiGianKetThuc IS NULL OR ThoiGianKetThuc > ThoiGianBatDau);
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints
               WHERE parent_object_id=OBJECT_ID(N'dbo.BANNER') AND name=N'CK_BANNER_TrangThai')
    ALTER TABLE dbo.BANNER WITH CHECK ADD CONSTRAINT CK_BANNER_TrangThai
        CHECK (TrangThai IN (N'Ẩn', N'Hiển thị'));
GO

USE CineMaxDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.TEP_ANH', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.TEP_ANH (
            MaAnh         INT IDENTITY(1,1) NOT NULL,
            Bucket        VARCHAR(63) NOT NULL,
            ObjectKey     VARCHAR(512) COLLATE Latin1_General_100_BIN2 NOT NULL,
            LoaiMime      VARCHAR(100) NOT NULL,
            DungLuongByte BIGINT NOT NULL,
            ChieuRongPx   INT NOT NULL,
            ChieuCaoPx    INT NOT NULL,
            TenTepGoc     NVARCHAR(255) NULL,
            TaoLucUtc     DATETIME2(0) NOT NULL CONSTRAINT DF_TEP_ANH_TaoLucUtc DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_TEP_ANH PRIMARY KEY (MaAnh),
            CONSTRAINT UQ_TEP_ANH_Bucket_ObjectKey UNIQUE (Bucket, ObjectKey),
            CONSTRAINT CK_TEP_ANH_ViTri CHECK (LEN(Bucket) > 0 AND LEN(ObjectKey) > 0),
            CONSTRAINT CK_TEP_ANH_LoaiMime CHECK (LoaiMime LIKE 'image/_%'),
            CONSTRAINT CK_TEP_ANH_KichThuoc CHECK (DungLuongByte > 0 AND ChieuRongPx > 0 AND ChieuCaoPx > 0)
        );
    END;

    IF COL_LENGTH(N'dbo.SAN_PHAM', N'MaAnhDaiDien') IS NULL
        ALTER TABLE dbo.SAN_PHAM ADD MaAnhDaiDien INT NULL
            CONSTRAINT FK_SAN_PHAM_TEP_ANH FOREIGN KEY REFERENCES dbo.TEP_ANH(MaAnh);

    IF COL_LENGTH(N'dbo.COMBO', N'MaAnhDaiDien') IS NULL
        ALTER TABLE dbo.COMBO ADD MaAnhDaiDien INT NULL
            CONSTRAINT FK_COMBO_TEP_ANH FOREIGN KEY REFERENCES dbo.TEP_ANH(MaAnh);

    IF COL_LENGTH(N'dbo.PHIM', N'MaAnhPoster') IS NULL
        ALTER TABLE dbo.PHIM ADD MaAnhPoster INT NULL
            CONSTRAINT FK_PHIM_TEP_ANH FOREIGN KEY REFERENCES dbo.TEP_ANH(MaAnh);

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

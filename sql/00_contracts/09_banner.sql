USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- BANNER dùng metadata ảnh hiện có. LinkLienKet NULL nghĩa là banner không điều hướng.
-- Chạy sau 02_tep_anh.sql, có thể chạy lại trên database đã tạo bảng.
IF OBJECT_ID(N'dbo.BANNER', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BANNER (
        MaBanner   INT IDENTITY(1,1) NOT NULL,
        MaAnh      INT NOT NULL,
        LinkLienKet NVARCHAR(2048) NULL,
        CONSTRAINT PK_BANNER PRIMARY KEY (MaBanner),
        CONSTRAINT FK_BANNER_TEP_ANH FOREIGN KEY (MaAnh)
            REFERENCES dbo.TEP_ANH(MaAnh)
    );
END;
GO

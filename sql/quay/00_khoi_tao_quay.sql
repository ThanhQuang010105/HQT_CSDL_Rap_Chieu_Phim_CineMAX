-- Khởi tạo phần quầy (TV3) trước các thủ tục bán vé.
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/*  Kieu bang dung chung cua quay */
IF TYPE_ID(N'quay.DanhSachMa') IS NULL
    EXEC(N'CREATE TYPE quay.DanhSachMa AS TABLE (Ma INT NOT NULL PRIMARY KEY);');
GO

/*  Gio Viet Nam dung chung cho moi thu tuc cua quay */
CREATE OR ALTER FUNCTION quay.fn_BayGio()
RETURNS DATETIME2(0)
AS
BEGIN
    RETURN CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
END;
GO

-- Doc mot tham so he thong; tra @MacDinh neu chua cau hinh.
CREATE OR ALTER FUNCTION quay.fn_ThamSo(@TenThamSo VARCHAR(50), @MacDinh DECIMAL(18,4))
RETURNS DECIMAL(18,4)
AS
BEGIN
    RETURN COALESCE((SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = @TenThamSo), @MacDinh);
END;
GO

-- Gia goc cua mot ghe theo PA2: Thuong = gia co ban; VIP = + PhuThuGheVIP; Doi = x HeSoGheDoi.
CREATE OR ALTER FUNCTION quay.fn_GiaGheTheoLoai(@GiaCoBan DECIMAL(18,2), @LoaiGhe NVARCHAR(20))
RETURNS DECIMAL(18,2)
AS
BEGIN
    RETURN CAST(CASE @LoaiGhe
        WHEN N'VIP' THEN @GiaCoBan + quay.fn_ThamSo('PhuThuGheVIP', 20000)
        WHEN N'Đôi' THEN ROUND(@GiaCoBan * quay.fn_ThamSo('HeSoGheDoi', 2), 0)
        ELSE @GiaCoBan
    END AS DECIMAL(18,2));
END;
GO

/* =====================================================================
   CineMaxDB - datve.sp_HuyVeTheoSuat   *** BAN TAM THOI, PHAN VIEC CUA TV2 ***
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_HuyVeTheoSuat
    @MaSuatChieu INT,
    @LyDo NVARCHAR(300),
    @SoVe INT = 0 OUTPUT,
    @TraVeResultSet BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @PhieuBiAnhHuong TABLE (MaDatVe INT NOT NULL);

    UPDATE v
    SET TrangThai = CASE WHEN d.TrangThai = N'Đã thanh toán' THEN N'Chờ hoàn tiền/Đổi suất' ELSE N'Đã hủy' END
    OUTPUT inserted.MaDatVe INTO @PhieuBiAnhHuong
    FROM dbo.VE v
    JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
    WHERE v.MaSuatChieu = @MaSuatChieu AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất');

    SET @SoVe = @@ROWCOUNT;

    UPDATE dbo.DAT_VE
    SET TrangThai = CASE WHEN TrangThai = N'Đã thanh toán' THEN N'Chờ hoàn tiền/Đổi suất' ELSE N'Đã hủy' END
    WHERE MaDatVe IN (SELECT MaDatVe FROM @PhieuBiAnhHuong)
      AND TrangThai IN (N'Đang giữ chỗ', N'Đã thanh toán');

    IF @TraVeResultSet = 1
        SELECT @SoVe AS SoVe;
END;
GO

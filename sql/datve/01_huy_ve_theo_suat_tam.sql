/* =====================================================================
   CineMaxDB - datve.sp_HuyVeTheoSuat   *** BAN TAM, PHAN VIEC CUA TV2 ***
   TV1 viet tam de rap.sp_HuySuat va rap.sp_ChuyenPhong chay duoc.
   TV2 thay noi dung file nay, GIU NGUYEN ten va tham so.

   Dang lam : ve con hieu luc -> "Cho hoan tien/Doi suat";
              phieu da thanh toan -> "Cho hoan tien/Doi suat";
              phieu dang giu cho (chua tra tien) -> "Da huy".
   CHUA lam : tao dong HOAN_TIEN (hoan 100%, khong phat), cap nhat HOA_DON.

   Duoc goi ben trong giao tac cua rap, khong tu COMMIT/ROLLBACK.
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

    UPDATE dbo.VE
    SET TrangThai = N'Chờ hoàn tiền/Đổi suất'
    OUTPUT inserted.MaDatVe INTO @PhieuBiAnhHuong
    WHERE MaSuatChieu = @MaSuatChieu AND TrangThai IN (N'Chưa xuất', N'Đã xuất');

    SET @SoVe = @@ROWCOUNT;

    UPDATE dbo.DAT_VE
    SET TrangThai = CASE WHEN TrangThai = N'Đã thanh toán' THEN N'Chờ hoàn tiền/Đổi suất' ELSE N'Đã hủy' END
    WHERE MaDatVe IN (SELECT MaDatVe FROM @PhieuBiAnhHuong)
      AND TrangThai IN (N'Đang giữ chỗ', N'Đã thanh toán');

    IF @TraVeResultSet = 1
        SELECT @SoVe AS SoVe;
END;
GO

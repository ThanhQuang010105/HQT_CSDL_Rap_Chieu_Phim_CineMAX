-- Hop dong hoa don cho TV2. Khong thay doi luong hay quyen API tai quay.
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF SCHEMA_ID(N'quay') IS NULL EXEC(N'CREATE SCHEMA quay AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE quay.sp_CapNhatTienMonOnline
    @MaDatVe INT, @MaHoaDon INT, @TienMon DECIMAL(18,2), @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION sp_TienMonOnline_Save;
        DECLARE @Goc DECIMAL(18,2), @Thu DECIMAL(18,2), @TrangThai NVARCHAR(30);
        SELECT @Goc = h.TongTienGoc, @Thu = h.TongThanhToan
        FROM dbo.HOA_DON h WITH (UPDLOCK, HOLDLOCK)
        WHERE h.MaHoaDon = @MaHoaDon AND h.TrangThai = N'Chờ thanh toán'
          AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @MaDatVe
                      AND d.MaHoaDon = h.MaHoaDon AND d.KenhDat = N'Online');
        SELECT @TrangThai = TrangThai FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND MaHoaDon = @MaHoaDon AND KenhDat = N'Online';
        IF @TrangThai = N'Đang giữ chỗ' AND @TienMon >= 0
           AND TRY_CONVERT(DECIMAL(18,2), @Goc + @TienMon) IS NOT NULL
           AND TRY_CONVERT(DECIMAL(18,2), @Thu + @TienMon) IS NOT NULL
        BEGIN
            UPDATE h SET TongTienGoc = @Goc + @TienMon, TongThanhToan = @Thu + @TienMon
            FROM dbo.HOA_DON h
            WHERE h.MaHoaDon = @MaHoaDon AND h.TrangThai = N'Chờ thanh toán'
              AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @MaDatVe
                          AND d.MaHoaDon = h.MaHoaDon AND d.KenhDat = N'Online');
            SET @MaKetQua = 'OK';
        END;
        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        END
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION sp_TienMonOnline_Save;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE quay.sp_HuyHoaDonOnline
    @MaDatVe INT, @MaHoaDon INT, @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    SET @MaKetQua = 'PHIEU_KHONG_CHO_THANH_TOAN';
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION sp_HuyHDOnline_Save;
        DECLARE @TrangThaiHD NVARCHAR(20), @TrangThaiPhieu NVARCHAR(30);
        SELECT @TrangThaiHD = h.TrangThai FROM dbo.HOA_DON h WITH (UPDLOCK, HOLDLOCK)
        WHERE h.MaHoaDon = @MaHoaDon
          AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @MaDatVe
                      AND d.MaHoaDon = h.MaHoaDon AND d.KenhDat = N'Online');
        SELECT @TrangThaiPhieu = TrangThai FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND MaHoaDon = @MaHoaDon AND KenhDat = N'Online';
        IF @TrangThaiPhieu IN (N'Đã hủy', N'Hết hạn') AND @TrangThaiHD IN (N'Chờ thanh toán', N'Đã hủy')
        BEGIN
            UPDATE h SET TrangThai = N'Đã hủy' FROM dbo.HOA_DON h
            WHERE h.MaHoaDon = @MaHoaDon AND h.TrangThai = N'Chờ thanh toán'
              AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @MaDatVe
                          AND d.MaHoaDon = h.MaHoaDon AND d.KenhDat = N'Online');
            SET @MaKetQua = 'OK';
        END;
        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        END
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION sp_HuyHDOnline_Save;
        THROW;
    END CATCH;
END;
GO

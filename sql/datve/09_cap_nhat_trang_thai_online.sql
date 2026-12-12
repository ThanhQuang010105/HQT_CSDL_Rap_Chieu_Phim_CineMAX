USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Hop dong TV2 cho TV3: chi cap nhat phieu Online sau khi hoa don da duoc ghi nhan thu.
-- Ben dieu phoi chiu trach nhiem ban ghe va chot don mon trong cung giao tac.
CREATE OR ALTER PROCEDURE datve.sp_CapNhatTrangThaiDatVe
    @MaDatVe INT,
    @TrangThaiMoi NVARCHAR(30),
    @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    IF ISNULL(@MaDatVe, 0) <= 0 OR @TrangThaiMoi IS NULL OR @TrangThaiMoi <> N'Đã thanh toán'
        RETURN;
    -- Hop dong chi duoc goi trong giao tac dieu phoi de phieu, ve va ghe khong bi lech.
    IF @@TRANCOUNT = 0
    BEGIN
        SET @MaKetQua = 'CAN_GIAO_TAC_NGOAI';
        RETURN;
    END;

    DECLARE @MaHoaDon INT, @MaKhachHang INT, @TrangThaiHD NVARCHAR(20), @TrangThaiPhieu NVARCHAR(30),
            @SoVe INT = 0, @SoVeChuaXuat INT = 0, @SoVeDaXuat INT = 0;
    SELECT @MaHoaDon = MaHoaDon FROM dbo.DAT_VE
    WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online';
    IF @MaHoaDon IS NULL
    BEGIN
        SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        RETURN;
    END;

    BEGIN TRY
        SAVE TRANSACTION sp_CapNhatTrangThaiOnline_Save;

        SELECT @TrangThaiHD = h.TrangThai
        FROM dbo.HOA_DON h WITH (UPDLOCK, HOLDLOCK)
        WHERE h.MaHoaDon = @MaHoaDon;
        SELECT @TrangThaiPhieu = TrangThai, @MaKhachHang = MaKhachHang
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND MaHoaDon = @MaHoaDon AND KenhDat = N'Online';

        SET @MaKetQua = 'PHIEU_KHONG_CHO_THANH_TOAN';
        IF @TrangThaiPhieu = N'Đang giữ chỗ' AND @MaKhachHang IS NULL
            SET @MaKetQua = 'CHUA_LUU_THONG_TIN_KHACH';
        ELSE IF @TrangThaiHD = N'Đã thanh toán' AND EXISTS (
            SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @MaHoaDon AND TrangThai = N'Thành công'
        )
        BEGIN
            SELECT @SoVe = COUNT(*),
                   @SoVeChuaXuat = COALESCE(SUM(CASE WHEN TrangThai = N'Chưa xuất' THEN 1 ELSE 0 END), 0),
                   @SoVeDaXuat = COALESCE(SUM(CASE WHEN TrangThai = N'Đã xuất' THEN 1 ELSE 0 END), 0)
            FROM dbo.VE WITH (UPDLOCK, HOLDLOCK)
            WHERE MaDatVe = @MaDatVe
              AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @MaDatVe AND d.KenhDat = N'Online');

            IF @SoVe = 0 OR (@TrangThaiPhieu = N'Đang giữ chỗ' AND @SoVeChuaXuat <> @SoVe)
                SET @MaKetQua = 'VE_KHONG_HOP_LE';
            ELSE IF @TrangThaiPhieu = N'Đã thanh toán' AND @SoVeDaXuat = @SoVe
                SET @MaKetQua = 'OK';
            ELSE IF @TrangThaiPhieu = N'Đang giữ chỗ'
            BEGIN
                DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
                UPDATE dbo.VE SET TrangThai = N'Đã xuất', ThoiGianXuat = @LucNay
                WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất'
                  AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaDatVe = @MaDatVe AND d.KenhDat = N'Online');
                UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán'
                WHERE MaDatVe = @MaDatVe AND MaHoaDon = @MaHoaDon
                  AND KenhDat = N'Online' AND TrangThai = N'Đang giữ chỗ';
                SET @MaKetQua = 'OK';
            END;
        END;

        IF @MaKetQua <> 'OK' ROLLBACK TRANSACTION sp_CapNhatTrangThaiOnline_Save;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() = 1 ROLLBACK TRANSACTION sp_CapNhatTrangThaiOnline_Save;
        THROW;
    END CATCH;
END;
GO

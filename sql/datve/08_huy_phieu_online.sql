USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE datve.sp_HuyPhieuOnline
    @MaDatVe INT, @MaKhachHang INT = NULL, @MaBiMatPhienHash VARBINARY(32) = NULL, @MoPhongHetHan BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    DECLARE @MaKetQua VARCHAR(32) = 'KHONG_CO_QUYEN';
    DECLARE @MaHoaDon INT, @TrangThaiHD NVARCHAR(20), @TrangThaiPhieu NVARCHAR(30);
    IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 0
    BEGIN
        SELECT @MaKetQua AS MaKetQua;
        RETURN;
    END;
    SELECT @MaHoaDon = MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online';
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION sp_HuyOnline_Save;
        SELECT @TrangThaiHD = h.TrangThai FROM dbo.HOA_DON h WITH (UPDLOCK, HOLDLOCK)
        WHERE h.MaHoaDon = @MaHoaDon
          AND EXISTS (SELECT 1 FROM dbo.DAT_VE d WHERE d.MaHoaDon = h.MaHoaDon AND d.KenhDat = N'Online');
        SELECT @TrangThaiPhieu = TrangThai FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND MaHoaDon = @MaHoaDon AND KenhDat = N'Online';

        IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThaiPhieu IN (N'Đã hủy', N'Hết hạn') AND @TrangThaiHD = N'Đã hủy'
            SET @MaKetQua = 'OK';
        ELSE IF @TrangThaiPhieu = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán'
            SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE IF @MoPhongHetHan = 0 AND EXISTS (SELECT 1 FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe = @MaDatVe AND KetQua IS NULL)
            SET @MaKetQua = 'DANG_XU_LY_KHOAN_THU';
        ELSE IF @TrangThaiPhieu = N'Đang giữ chỗ' AND @TrangThaiHD = N'Chờ thanh toán'
        BEGIN
            DECLARE @SoPhieu INT = 0;
            EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe = @MaDatVe, @HuyChuDong = 1, @MoPhongHetHan = @MoPhongHetHan,
                @SoPhieuDaXuLy = @SoPhieu OUTPUT, @MaKetQua = @MaKetQua OUTPUT;
            IF @MaKetQua = 'OK' AND @SoPhieu <> 1 SET @MaKetQua = 'THU_LAI';
        END
        ELSE SET @MaKetQua = 'PHIEU_KHONG_CHO_THANH_TOAN';

        IF @MaKetQua = 'OK'
        BEGIN
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        END
        ELSE IF @TuMoGiaoTac = 1 ROLLBACK TRANSACTION;
        ELSE ROLLBACK TRANSACTION sp_HuyOnline_Save;
        SELECT @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SELECT 'THU_LAI' AS MaKetQua;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION sp_HuyOnline_Save;
        THROW;
    END CATCH;
END;
GO

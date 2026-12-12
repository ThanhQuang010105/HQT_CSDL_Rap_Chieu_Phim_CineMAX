USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE datve.sp_ThanhToanOnline
    @MaDatVe INT, @MaKhachHang INT = NULL, @MaBiMatPhienHash VARBINARY(32) = NULL,
    @PhuongThuc NVARCHAR(20), @MaYeuCau VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @kq VARCHAR(32) = 'KHONG_CO_QUYEN', @tt INT, @hd INT, @tong DECIMAL(18,2),
            @trangThaiHD NVARCHAR(30), @trangThai NVARCHAR(30), @han DATETIME2(0),
            @kh INT, @ycCu VARCHAR(50), @ptCu NVARCHAR(20), @gd VARCHAR(50);
    IF @@TRANCOUNT <> 0 SET @kq = 'CAN_GIAO_TAC_NGOAI_DOC_LAP';
    ELSE IF datve.fn_CoQuyenPhieuOnline(@MaDatVe,@MaKhachHang,@MaBiMatPhienHash) = 1
    BEGIN TRY
        SELECT @hd = MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online';
        BEGIN TRANSACTION;
        SELECT @tong = TongThanhToan, @trangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon = @hd;
        SELECT @trangThai = TrangThai, @han = ThoiGianHetHan, @kh = MaKhachHang FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND MaHoaDon = @hd AND KenhDat = N'Online';
        IF datve.fn_CoQuyenPhieuOnline(@MaDatVe,@MaKhachHang,@MaBiMatPhienHash) = 1
        BEGIN
            SELECT @ycCu = MaYeuCau, @ptCu = PhuongThuc FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe = @MaDatVe;
            IF @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Thẻ',N'Ví điện tử',N'QR')
                OR NULLIF(@MaYeuCau,'') IS NULL OR @MaYeuCau COLLATE Latin1_General_100_BIN2 LIKE '%[^a-zA-Z0-9_-]%'
                SET @kq = 'DU_LIEU_KHONG_HOP_LE';
            ELSE IF @ycCu = @MaYeuCau AND @ptCu = @PhuongThuc SET @kq = 'XU_LY';
            ELSE IF @ycCu IS NOT NULL OR EXISTS (SELECT 1 FROM datve.SU_KIEN_THU_ONLINE WHERE MaYeuCau = @MaYeuCau)
                SET @kq = 'GIAO_DICH_KHONG_KHOP';
            ELSE IF @trangThai = N'Đã thanh toán' SET @kq = 'PHIEU_DA_THANH_TOAN';
            ELSE IF @trangThai = N'Đã hủy' SET @kq = 'PHIEU_DA_HUY';
            ELSE IF @trangThai = N'Hết hạn' OR @han <= CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time')
                SET @kq = 'PHIEU_HET_HAN';
            ELSE IF @kh IS NULL SET @kq = 'CHUA_LUU_THONG_TIN_KHACH'
            ELSE IF @trangThai <> N'Đang giữ chỗ' OR @trangThaiHD <> N'Chờ thanh toán' OR @tong <= 0
                SET @kq = 'DU_LIEU_KHONG_HOP_LE';
            ELSE IF OBJECT_ID(N'quay.sp_GhiNhanThanhToan', N'P') IS NULL
                OR OBJECT_ID(N'quay.sp_TiepNhanHoanGiaoDichTre', N'P') IS NULL
                OR (OBJECT_ID(N'dv.sp_ChotDonMonKemVeOnline', N'P') IS NULL AND EXISTS (
                    SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @hd))
                SET @kq = 'CONTRACT_CHUA_SAN_SANG';
            ELSE
            BEGIN
                SET @gd = CONCAT('F3-', CONVERT(VARCHAR(36), NEWID()));
                INSERT datve.SU_KIEN_THU_ONLINE (MaDatVe, MaYeuCau, MaGiaoDich, MaHoaDon, PhuongThuc, SoTien)
                VALUES (@MaDatVe, @MaYeuCau, @gd, @hd, @PhuongThuc, @tong);
                SET @kq = 'XU_LY';
            END;
        END;
        COMMIT;
        IF @kq = 'XU_LY' EXEC datve.sp_XuLySuKienThuOnline @MaDatVe, @kq OUTPUT, @tt OUTPUT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        IF ERROR_NUMBER() IN (2601,2627) SET @kq = 'GIAO_DICH_KHONG_KHOP';
        ELSE IF ERROR_NUMBER() IN (1205,1222) SET @kq = 'THU_LAI';
        ELSE THROW;
    END CATCH;
    SELECT @kq AS MaKetQua, @tt AS MaThanhToan;
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_ThuLaiSuKienThuOnline
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    IF @@TRANCOUNT <> 0 RETURN;
    DECLARE @ds TABLE (MaDatVe INT PRIMARY KEY);
    ;WITH Cho AS (SELECT TOP (20) * FROM datve.SU_KIEN_THU_ONLINE WITH (UPDLOCK, READPAST, ROWLOCK)
        WHERE KetQua IS NULL AND (LanXuLy IS NULL OR LanXuLy < DATEADD(SECOND,-30,SYSUTCDATETIME()))
        ORDER BY LanXuLy, MaDatVe)
    UPDATE Cho SET LanXuLy = SYSUTCDATETIME() OUTPUT inserted.MaDatVe INTO @ds;
    DECLARE @id INT, @kq VARCHAR(32), @tt INT;
    WHILE EXISTS (SELECT 1 FROM @ds)
    BEGIN
        SELECT @id = MIN(MaDatVe) FROM @ds;
        EXEC datve.sp_XuLySuKienThuOnline @id, @kq OUTPUT, @tt OUTPUT;
        DELETE FROM @ds WHERE MaDatVe = @id;
    END;
END;
GO

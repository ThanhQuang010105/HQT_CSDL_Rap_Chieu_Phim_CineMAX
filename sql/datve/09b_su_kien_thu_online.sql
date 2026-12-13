USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Biên nhận của cổng giả lập dùng chung. Mỗi phiếu chỉ khởi tạo một khoản thu.
IF OBJECT_ID(N'datve.SU_KIEN_THU_ONLINE', N'U') IS NULL
BEGIN
    CREATE TABLE datve.SU_KIEN_THU_ONLINE (
        MaDatVe INT NOT NULL PRIMARY KEY REFERENCES dbo.DAT_VE(MaDatVe),
        MaYeuCau VARCHAR(50) NOT NULL UNIQUE,
        MaGiaoDich VARCHAR(50) NOT NULL UNIQUE,
        MaHoaDon INT NOT NULL REFERENCES dbo.HOA_DON(MaHoaDon),
        PhuongThuc NVARCHAR(20) NOT NULL,
        SoTien DECIMAL(18,2) NOT NULL CHECK (SoTien > 0),
        LucThu DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        LanXuLy DATETIME2 NULL,
        KetQua VARCHAR(32) NULL,
        MaThanhToan INT NULL,
        CONSTRAINT CK_SuKienThu_KetQua CHECK (KetQua IN ('DA_GHI_NHAN', 'DA_CHUYEN_HOAN'))
    );
    CREATE INDEX IX_SuKienThu_ChoXuLy ON datve.SU_KIEN_THU_ONLINE(LanXuLy, MaDatVe) WHERE KetQua IS NULL;
END;
GO
-- Chỉ bộ điều phối và job nội bộ gọi. Cần commit độc lập với bước lưu khoản thu.
CREATE OR ALTER PROCEDURE datve.sp_XuLySuKienThuOnline
    @MaDatVe INT, @MaKetQua VARCHAR(32) OUTPUT, @MaThanhToan INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    SET @MaKetQua = 'THU_LAI';
    SET @MaThanhToan = NULL;
    IF @@TRANCOUNT <> 0 RETURN;

    DECLARE @gd VARCHAR(50), @hd INT, @pt NVARCHAR(20), @tien DECIMAL(18,2), @trangThai NVARCHAR(30),
            @han DATETIME2(0), @suat INT, @ketQuaCu VARCHAR(32),
            @soGhe INT, @soSuat INT, @ghiNhan VARCHAR(32), @coMon BIT, @hienTai DATETIME2(7);
    DECLARE @ghe rap.DanhSachGheGiu;
    SELECT @gd = MaGiaoDich, @hd = MaHoaDon, @pt = PhuongThuc, @tien = SoTien
    FROM datve.SU_KIEN_THU_ONLINE WHERE MaDatVe = @MaDatVe;
    IF @gd IS NULL RETURN;

    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = @gd;
        SELECT @ketQuaCu = KetQua, @MaThanhToan = MaThanhToan
        FROM datve.SU_KIEN_THU_ONLINE WITH (UPDLOCK) WHERE MaDatVe = @MaDatVe;
        IF @ketQuaCu IS NOT NULL
        BEGIN
            SET @MaKetQua = @ketQuaCu;
            COMMIT;
            RETURN;
        END;
        DECLARE @tong DECIMAL(18,2);
        SELECT @tong = TongThanhToan FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @hd;
        SELECT @trangThai = TrangThai, @han = ThoiGianHetHan
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online' AND MaHoaDon = @hd;
        SET @hienTai = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

        IF @trangThai IS NULL BEGIN ROLLBACK; RETURN; END;
        -- TV3 đối chiếu mã cũ trước khi xét hạn, kể cả khi thông báo đến muộn.
        EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @hd, @PhuongThuc = @pt, @SoTien = @tien,
            @MaGiaoDich = @gd, @MaNhanVien = NULL, @MaKetQua = @ghiNhan OUTPUT, @MaThanhToan = @MaThanhToan OUTPUT;
        IF @ghiNhan IN ('DA_GHI_NHAN', 'DA_CHUYEN_HOAN')
            SET @MaKetQua = @ghiNhan;
        ELSE IF @ghiNhan = 'GIAO_DICH_KHONG_KHOP'
        BEGIN
            ROLLBACK;
            SET @MaKetQua = @ghiNhan;
            RETURN;
        END
        ELSE IF @ghiNhan = 'PHIEU_HET_HAN' AND @trangThai = N'Hết hạn'
        BEGIN
            -- F2 đã dọn ở giao tác khác. PHIEU_CHUA_DON_XONG giữ biên nhận cho lượt sau.
            EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @gd, @MaHoaDon = @hd,
                @PhuongThuc = @pt, @SoTienDaThu = @tien, @MaKetQua = @ghiNhan OUTPUT;
            IF @ghiNhan IN ('OK', 'DA_TIEP_NHAN') SET @MaKetQua = 'DA_CHUYEN_HOAN';
        END
        ELSE IF @trangThai = N'Đang giữ chỗ' AND @han > @hienTai AND @tong = @tien
        BEGIN
            IF @ghiNhan = 'OK' AND EXISTS (SELECT 1 FROM dbo.THANH_TOAN
                WHERE MaThanhToan = @MaThanhToan AND MaHoaDon = @hd AND MaGiaoDich = @gd
                  AND PhuongThuc = @pt AND SoTien = @tien AND MaNhanVien IS NULL AND TrangThai = N'Thành công')
            BEGIN
                EXEC datve.sp_CapNhatTrangThaiDatVe @MaDatVe, N'Đã thanh toán', @MaKetQua OUTPUT;
                IF @MaKetQua = 'OK'
                BEGIN
                    SELECT @suat = MIN(MaSuatChieu), @soSuat = COUNT(DISTINCT MaSuatChieu), @soGhe = COUNT(*)
                    FROM dbo.VE WHERE MaDatVe = @MaDatVe;
                    INSERT @ghe SELECT MaGhe FROM dbo.VE WHERE MaDatVe = @MaDatVe;
                    IF @soGhe = 0 OR @soSuat <> 1 SET @MaKetQua = 'VE_KHONG_HOP_LE';
                    ELSE EXEC rap.sp_BanGhe @suat, @ghe, @MaKetQua OUTPUT, @TraVeResultSet = 0;
                END;
                IF @MaKetQua = 'OK'
                BEGIN
                    SET @coMon = CASE WHEN EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @hd) THEN 1 ELSE 0 END;
                    IF @coMon = 1
                        BEGIN
                            EXEC dv.sp_ChotDonMonKemVeOnline @MaHoaDon = @hd, @MaKetQua = @MaKetQua OUTPUT;
                            IF NOT EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @hd AND TrangThai = N'Đã thanh toán')
                                SET @MaKetQua = 'DON_MON_CHUA_CHOT';
                        END;
                END;
            END;
        END;
        IF @MaKetQua IS NULL OR @MaKetQua NOT IN ('OK', 'DA_GHI_NHAN', 'DA_CHUYEN_HOAN')
        BEGIN
            ROLLBACK;
            SET @MaKetQua = 'THU_LAI';
            SET @MaThanhToan = NULL;
            RETURN;
        END;
        UPDATE datve.SU_KIEN_THU_ONLINE SET MaThanhToan = @MaThanhToan,
            KetQua = CASE WHEN @MaKetQua = 'OK' THEN 'DA_GHI_NHAN' ELSE @MaKetQua END
        WHERE MaDatVe = @MaDatVe;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        IF ERROR_NUMBER() NOT IN (1205, 1222, 51205, 51222) THROW;
        SET @MaKetQua = 'THU_LAI';
        SET @MaThanhToan = NULL;
    END CATCH;
END;
GO

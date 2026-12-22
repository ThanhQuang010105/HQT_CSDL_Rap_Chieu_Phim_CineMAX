USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Chỉ backend gọi với biên nhận đọc từ cổng. TV3 đối chiếu mã đã chốt trước hạn.
CREATE OR ALTER PROCEDURE datve.sp_ChotThanhToanOnline
    @MaDatVe INT, @MaHoaDon INT, @NgayLap DATETIME2(0), @MaGiaoDich VARCHAR(50),
    @PhuongThuc NVARCHAR(20), @SoTien DECIMAL(18,2),
    @MaKetQua VARCHAR(32) OUTPUT, @MaThanhToan INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    SET @MaKetQua = 'THU_LAI';
    SET @MaThanhToan = NULL;
    IF @@TRANCOUNT <> 0 RETURN;

    IF @MaHoaDon IS NULL OR @NgayLap IS NULL OR NULLIF(@MaGiaoDich, '') IS NULL OR @SoTien IS NULL OR @SoTien <= 0 RETURN;
    DECLARE @trangThai NVARCHAR(30), @han DATETIME2(0), @suat INT, @tong DECIMAL(18,2),
            @soGhe INT, @soSuat INT, @ghiNhan VARCHAR(32), @chotMon VARCHAR(32), @hienTai DATETIME2(7);
    DECLARE @ghe rap.DanhSachGheGiu;

    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = @MaGiaoDich;
        SELECT @tong = TongThanhToan FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon AND NgayLap = @NgayLap;
        IF @tong IS NULL BEGIN ROLLBACK; RETURN; END;
        SELECT @trangThai = TrangThai, @han = ThoiGianHetHan
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online' AND MaHoaDon = @MaHoaDon;
        SET @hienTai = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

        IF @trangThai IS NULL BEGIN ROLLBACK; RETURN; END;
        -- TV3 đối chiếu mã cũ trước khi xét hạn, kể cả khi thông báo đến muộn.
        EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @MaHoaDon, @PhuongThuc = @PhuongThuc, @SoTien = @SoTien,
            @MaGiaoDich = @MaGiaoDich, @MaNhanVien = NULL, @MaKetQua = @ghiNhan OUTPUT, @MaThanhToan = @MaThanhToan OUTPUT;
        IF @ghiNhan IN ('DA_GHI_NHAN', 'DA_CHUYEN_HOAN')
            SET @MaKetQua = @ghiNhan;
        ELSE IF @ghiNhan = 'GIAO_DICH_KHONG_KHOP'
        BEGIN
            ROLLBACK;
            SET @MaKetQua = @ghiNhan;
            RETURN;
        END
        ELSE IF (@ghiNhan = 'PHIEU_HET_HAN' AND @trangThai = N'Hết hạn')
             OR (@ghiNhan = 'PHIEU_DA_HUY' AND @trangThai = N'Đã hủy')
        BEGIN
            -- F2 hoặc giao tác xử lý sự cố của rạp đã dọn tài nguyên. TV3 kiểm tra
            -- lịch sử suất và trạng thái dọn. Không trả ghế hay hoàn kho khi phát lại.
            EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @MaGiaoDich, @MaHoaDon = @MaHoaDon,
                @PhuongThuc = @PhuongThuc, @SoTienDaThu = @SoTien, @MaKetQua = @ghiNhan OUTPUT;
            IF @ghiNhan IN ('OK', 'DA_TIEP_NHAN') SET @MaKetQua = 'DA_CHUYEN_HOAN';
        END
        ELSE IF @trangThai = N'Đang giữ chỗ' AND @han > @hienTai AND @tong = @SoTien
        BEGIN
            IF @ghiNhan = 'OK' AND EXISTS (SELECT 1 FROM dbo.THANH_TOAN
                WHERE MaThanhToan = @MaThanhToan AND MaHoaDon = @MaHoaDon AND MaGiaoDich = @MaGiaoDich
                  AND PhuongThuc = @PhuongThuc AND SoTien = @SoTien AND MaNhanVien IS NULL AND TrangThai = N'Thành công')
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
                -- TV4 chỉ đổi trạng thái món. Giao tác của F3 quyết định commit hoặc rollback.
                IF @MaKetQua = 'OK' AND EXISTS (
                    SELECT 1 FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon)
                BEGIN
                    EXEC dv.sp_ChotDonMonKemVeOnline @MaHoaDon = @MaHoaDon, @MaKetQua = @chotMon OUTPUT;
                    IF ISNULL(@chotMon, '') <> 'OK' OR NOT EXISTS (
                        SELECT 1 FROM dbo.DON_HANG_DICH_VU
                        WHERE MaHoaDon = @MaHoaDon AND TrangThai IN (N'Đã thanh toán', N'Đã giao'))
                        SET @MaKetQua = 'DON_MON_CHUA_CHOT';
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

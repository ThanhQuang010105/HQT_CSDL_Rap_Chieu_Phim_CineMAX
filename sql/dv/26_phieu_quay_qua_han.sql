USE CineMaxDB;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.DON_HANG_DICH_VU') AND name='IX_DHDV_PhieuQuayChoThu')
    CREATE INDEX IX_DHDV_PhieuQuayChoThu ON dbo.DON_HANG_DICH_VU(MaDonHang)
        INCLUDE(ThoiGianDat,MaCumRap,MaNhanVien)
        WHERE TrangThai=N'Chờ thanh toán' AND MaHoaDon IS NULL AND MaNhanVien IS NOT NULL;
GO
CREATE OR ALTER PROCEDURE dv.sp_TuHuyPhieuQuayQuaHan
    @SoPhieuToiDa INT = 100,
    @SauMaDonHang INT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET DEADLOCK_PRIORITY LOW;
    SET LOCK_TIMEOUT 5000;
    IF @SoPhieuToiDa IS NULL OR @SoPhieuToiDa NOT BETWEEN 1 AND 1000 OR @SauMaDonHang IS NULL OR @SauMaDonHang<0
        THROW 51000,N'Số phiếu mỗi lượt phải từ 1 đến 1000.',1;

    DECLARE @DaHuy INT=0,@BoQua INT=0,@DaXet INT=0,@MaTruoc INT=@SauMaDonHang;
    DECLARE @Ma INT,@Rap INT,@NguoiLap INT,@KetQua VARCHAR(32),@SoGiaoTac INT=@@TRANCOUNT;
    WHILE @DaXet < @SoPhieuToiDa
    BEGIN
        SET @Ma=NULL;
        SELECT TOP(1) @Ma=MaDonHang,@Rap=MaCumRap,@NguoiLap=MaNhanVien
        FROM dbo.DON_HANG_DICH_VU WITH(READPAST)
        WHERE MaDonHang>@MaTruoc AND TrangThai=N'Chờ thanh toán' AND MaHoaDon IS NULL
            AND MaNhanVien IS NOT NULL AND ThoiGianDat<=DATEADD(MINUTE,-10,SYSDATETIME())
        ORDER BY MaDonHang;
        IF @Ma IS NULL BEGIN SET @MaTruoc=0; BREAK; END;
        SET @MaTruoc=@Ma;
        SET @DaXet+=1;
        BEGIN TRY
            -- Mỗi phiếu một giao tác; thủ tục hủy kiểm tra lại hạn và trạng thái sau khi khóa.
            EXEC dv.sp_HuyPhieuDichVu @Ma,@Rap,@NguoiLap,
                @ChiKhiQuaHan=1,@TraKetQua=0,@MaKetQua=@KetQua OUTPUT;
            IF @KetQua='OK' SET @DaHuy+=1;
            ELSE IF @KetQua<>'KHONG_CAN_HUY' SET @BoQua+=1;
        END TRY
        BEGIN CATCH
            IF @SoGiaoTac>0 THROW;
            IF XACT_STATE()<>0 ROLLBACK;
            SET @BoQua+=1;
        END CATCH;
    END;
    -- Tiếp tục từ mã cuối ở lượt sau để một lô phiếu lỗi không chặn mọi phiếu phía sau.
    SELECT @DaHuy AS SoPhieuDaHuy,@BoQua AS SoPhieuBoQua,@MaTruoc AS MaCuoiDaXet;
END;
GO

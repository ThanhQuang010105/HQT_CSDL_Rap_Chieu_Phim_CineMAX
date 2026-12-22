USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Chỉ nhận yêu cầu tự hủy trên web. Giao dịch trễ và xác nhận của nhân viên do bên tương ứng xử lý.
CREATE OR ALTER PROCEDURE datve.sp_DocHoanVeChoCong
    @MaDatVe INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SELECT d.MaDatVe,d.MaHoaDon,hd.NgayLap,t.MaThanhToan,t.MaGiaoDich,t.PhuongThuc,t.SoTien,
           h.MaHoanTien,h.TienHoan
    FROM dbo.HOAN_TIEN h
    JOIN dbo.VE v ON v.MaVe=h.MaVe AND v.TrangThai=N'Đã hủy'
    JOIN dbo.DAT_VE d ON d.MaDatVe=v.MaDatVe AND d.KenhDat=N'Online'
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon=d.MaHoaDon AND hd.TrangThai=N'Đã thanh toán'
    JOIN dbo.THANH_TOAN t ON t.MaThanhToan=h.MaThanhToan AND t.MaHoaDon=d.MaHoaDon
    WHERE (@MaDatVe IS NULL OR d.MaDatVe=@MaDatVe)
      AND h.TrangThai=N'Chờ hoàn tiền' AND h.TienHoan>0 AND h.MaNhanVien IS NULL
      AND h.LoaiHuy IN (N'Hủy sớm',N'Hủy muộn') AND h.TienHoan+h.TienPhat=v.TienThucTra
      AND t.PhuongThuc IN (N'QR',N'Ví điện tử',N'Thẻ') AND t.TrangThai=N'Thành công'
      AND t.MaGiaoDich IS NOT NULL AND t.SoTien=hd.TongThanhToan
    ORDER BY h.MaHoanTien;
END;
GO

-- Gọi nội bộ sau xác nhận bền vững từ cổng. Không có API cho khách đánh dấu đã hoàn.
CREATE OR ALTER PROCEDURE datve.sp_XacNhanHoanVeOnline
    @MaHoanTien INT, @MaDatVe INT, @MaHoaDon INT, @MaThanhToan INT,
    @MaGiaoDich VARCHAR(50), @PhuongThuc NVARCHAR(20), @TienHoan DECIMAL(18,2),
    @ThoiGianHoan DATETIME2(0)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @TuMo BIT=IIF(@@TRANCOUNT=0,1,0), @MaVe INT, @TrangThai NVARCHAR(20);
    BEGIN TRY
        IF @TuMo=1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION XacNhanHoanVeOnline;
        EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich;
        IF EXISTS (SELECT 1 FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK)
                   WHERE MaHoaDon=@MaHoaDon AND TrangThai=N'Đã thanh toán')
           AND EXISTS (SELECT 1 FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK)
                       WHERE MaDatVe=@MaDatVe AND MaHoaDon=@MaHoaDon AND KenhDat=N'Online')
            SELECT @MaVe=v.MaVe,@TrangThai=h.TrangThai
            FROM dbo.VE v
            JOIN dbo.HOAN_TIEN h WITH (UPDLOCK,HOLDLOCK) ON h.MaVe=v.MaVe
            JOIN dbo.THANH_TOAN t ON t.MaThanhToan=h.MaThanhToan AND t.MaHoaDon=@MaHoaDon
            WHERE v.MaDatVe=@MaDatVe AND v.TrangThai=N'Đã hủy'
              AND h.MaHoanTien=@MaHoanTien AND h.TienHoan=@TienHoan AND h.MaNhanVien IS NULL
              AND h.LoaiHuy IN (N'Hủy sớm',N'Hủy muộn') AND h.TienHoan+h.TienPhat=v.TienThucTra
              AND t.MaThanhToan=@MaThanhToan AND t.MaGiaoDich=@MaGiaoDich AND t.PhuongThuc=@PhuongThuc
              AND t.TrangThai=N'Thành công' AND t.PhuongThuc<>N'Tiền mặt';
        IF @MaVe IS NULL OR @TienHoan<=0 OR @ThoiGianHoan IS NULL
            THROW 51042,N'Khoản hoàn không khớp giao dịch gốc.',1;
        IF @TrangThai=N'Chờ hoàn tiền'
            UPDATE dbo.HOAN_TIEN SET TrangThai=N'Đã hoàn tiền',ThoiGianHoan=@ThoiGianHoan
            WHERE MaHoanTien=@MaHoanTien AND TrangThai=N'Chờ hoàn tiền';
        IF @TuMo=1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMo=1 AND XACT_STATE()<>0 ROLLBACK TRANSACTION;
        ELSE IF @TuMo=0 AND XACT_STATE()=1 ROLLBACK TRANSACTION XacNhanHoanVeOnline;
        THROW;
    END CATCH;
END;
GO

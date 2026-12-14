USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
-- Contract nội bộ TV2 -> TV4. Caller ghi thu, chốt phiếu/vé/ghế trong cùng giao tác.
-- Chỉ chốt trạng thái món; tồn kho đã trừ lúc lập đơn.
CREATE OR ALTER PROCEDURE dv.sp_ChotDonMonKemVeOnline
    @MaHoaDon INT,
    @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @MaKetQua = 'CAN_GIAO_TAC_NGOAI';
    IF @@TRANCOUNT = 0 RETURN;
    SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    IF @MaHoaDon IS NULL OR @MaHoaDon <= 0 RETURN;

    DECLARE @TrangThaiHD NVARCHAR(20), @Tong DECIMAL(18,2),
            @Khach INT, @Kenh NVARCHAR(10), @TrangThaiVe NVARCHAR(30),
            @Don INT, @TrangThaiMon NVARCHAR(20), @KhachMon INT;
    -- Dùng cùng thứ tự khóa với luồng thu tiền và hủy phiếu.
    SELECT @TrangThaiHD=TrangThai, @Tong=TongThanhToan
    FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@MaHoaDon;
    SELECT @Khach=MaKhachHang, @Kenh=KenhDat, @TrangThaiVe=TrangThai
    FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@MaHoaDon;
    SET @MaKetQua='HOA_DON_CHUA_THANH_TOAN';
    IF @TrangThaiHD IS NULL OR @TrangThaiHD<>N'Đã thanh toán' RETURN;
    SET @MaKetQua='PHIEU_KHONG_HOP_LE';
    IF @Kenh IS NULL OR @Kenh<>N'Online' OR @TrangThaiVe<>N'Đã thanh toán' OR @Khach IS NULL RETURN;
    SET @MaKetQua='THANH_TOAN_KHONG_HOP_LE';
    IF NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN
                   WHERE MaHoaDon=@MaHoaDon AND TrangThai=N'Thành công' AND SoTien=@Tong) RETURN;

    SELECT @Don=MaDonHang, @TrangThaiMon=TrangThai, @KhachMon=MaKhachHang
    FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@MaHoaDon;
    -- Phiếu chỉ có vé cũng có thể gọi lại contract một cách an toàn.
    IF @Don IS NULL BEGIN SET @MaKetQua='OK'; RETURN; END;
    SET @MaKetQua='KHACH_HANG_KHONG_KHOP';
    IF @KhachMon IS NULL OR @KhachMon<>@Khach RETURN;
    SET @MaKetQua='DON_MON_KHONG_HOP_LE';
    IF @TrangThaiMon=N'Đã hủy' RETURN;
    IF @TrangThaiMon=N'Chờ thanh toán'
        UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã thanh toán' WHERE MaDonHang=@Don;
    ELSE IF @TrangThaiMon NOT IN (N'Đã thanh toán',N'Đã giao') RETURN;
    SET @MaKetQua='OK';
END;
GO

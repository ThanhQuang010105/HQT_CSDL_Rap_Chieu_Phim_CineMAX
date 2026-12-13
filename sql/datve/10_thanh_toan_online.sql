USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE datve.sp_ThamChieuThanhToanOnline
    @MaDatVe INT, @MaKhachHang INT = NULL, @MaBiMatPhienHash VARBINARY(32) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    SELECT h.MaHoaDon, h.NgayLap
    FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    WHERE d.MaDatVe = @MaDatVe AND d.KenhDat = N'Online'
      AND datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 1;
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_ThanhToanOnline
    @MaDatVe INT, @MaKhachHang INT = NULL, @MaBiMatPhienHash VARBINARY(32) = NULL,
    @PhuongThuc NVARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @kq VARCHAR(32) = 'KHONG_CO_QUYEN', @hd INT, @tong DECIMAL(18,2),
            @trangThaiHD NVARCHAR(30), @trangThai NVARCHAR(30), @han DATETIME2(0),
            @kh INT;
    IF @@TRANCOUNT = 0 SET @kq = 'CAN_GIAO_TAC_NGOAI';
    ELSE IF datve.fn_CoQuyenPhieuOnline(@MaDatVe,@MaKhachHang,@MaBiMatPhienHash) = 1
    BEGIN
        SELECT @hd = MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND KenhDat = N'Online';
        -- Giao tác kiểm tra kết thúc trước khi gọi cổng. SP chốt kiểm tra lại sau khi khóa.
        SELECT @tong = TongThanhToan, @trangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon = @hd;
        SELECT @trangThai = TrangThai, @han = ThoiGianHetHan, @kh = MaKhachHang FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK)
        WHERE MaDatVe = @MaDatVe AND MaHoaDon = @hd AND KenhDat = N'Online';
        IF datve.fn_CoQuyenPhieuOnline(@MaDatVe,@MaKhachHang,@MaBiMatPhienHash) = 1
        BEGIN
            IF @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Thẻ',N'Ví điện tử',N'QR')
                SET @kq = 'DU_LIEU_KHONG_HOP_LE';
            ELSE IF @trangThai = N'Đã thanh toán' SET @kq = 'PHIEU_DA_THANH_TOAN';
            ELSE IF @trangThai = N'Đã hủy' SET @kq = 'PHIEU_DA_HUY';
            ELSE IF @trangThai = N'Hết hạn' OR @han <= CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time')
                SET @kq = 'PHIEU_HET_HAN';
            ELSE IF @kh IS NULL SET @kq = 'CHUA_LUU_THONG_TIN_KHACH'
            ELSE IF @trangThai <> N'Đang giữ chỗ' OR @trangThaiHD <> N'Chờ thanh toán' OR @tong <= 0
                SET @kq = 'DU_LIEU_KHONG_HOP_LE';
            ELSE IF OBJECT_ID(N'quay.sp_KhoaMaGiaoDich', N'P') IS NULL
                OR OBJECT_ID(N'quay.sp_GhiNhanThanhToan', N'P') IS NULL
                OR OBJECT_ID(N'quay.sp_TiepNhanHoanGiaoDichTre', N'P') IS NULL
                OR (OBJECT_ID(N'dv.sp_ChotDonMonKemVeOnline', N'P') IS NULL AND EXISTS (
                    SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @hd))
                SET @kq = 'CONTRACT_CHUA_SAN_SANG';
            ELSE SET @kq = 'CHO_THU';
        END;
    END;
    SELECT @kq AS MaKetQua, @tong AS SoTien, @hd AS MaHoaDon;
END;
GO

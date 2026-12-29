/* DEADLOCK - BAN LOI - T1: thu ngan xac nhan thanh toan tai quay (web, man Thanh toan). Giong nhau o Loi, SuaLoi.
 */
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE quay.sp_XacNhanThanhToanQuay
    @MaHoaDon INT,
    @MaNhanVien INT,
    @MaCumRap INT,
    @PhuongThuc NVARCHAR(20),
    @SoTienKhachDua DECIMAL(18,2) = NULL,
    @MaGiaoDich VARCHAR(50) = NULL,       -- chi dung cho QR
    @SoTienDaThu DECIMAL(18,2) = NULL     -- chi dung cho QR
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 25000;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;   -- khoa giu den het giao tac la nho UPDLOCK, HOLDLOCK

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaThanhToan INT, @TongTien DECIMAL(18,2), @TrangThaiHD NVARCHAR(20),
            @MaDatVe INT, @TrangThaiDV NVARCHAR(30), @HetHan DATETIME2(0), @Kenh NVARCHAR(10), @MaSuat INT,
            @Ghe rap.DanhSachGheGiu;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Khoa hoa don: xin U tren HOA_DON, giu den het giao tac
        SELECT @TrangThaiHD = TrangThai, @TongTien = TongThanhToan
        FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

        -- 2. Khoa phieu dat ve: xin U tren DAT_VE, giu den het giao tac
        SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan, @Kenh = KenhDat
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

        -- 3. Kiem tra quyen, phieu va tien khach dua
        IF NOT EXISTS (SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
                       WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap) SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @PhuongThuc <> N'Tiền mặt' OR @Kenh <> N'Quầy' SET @MaKetQua = 'THANH_TOAN_KHONG_HOP_LE';
        ELSE IF @TrangThaiDV = N'Đã thanh toán' SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE IF @TrangThaiDV = N'Hết hạn' OR quay.fn_BayGio() >= @HetHan SET @MaKetQua = 'PHIEU_HET_HAN';
        ELSE IF @MaDatVe IS NULL OR @TrangThaiHD <> N'Chờ thanh toán' SET @MaKetQua = 'PHIEU_DA_HUY';
        ELSE IF @SoTienKhachDua < @TongTien SET @MaKetQua = 'TIEN_KHACH_DUA_KHONG_DU';

        -- 4. Ghi thanh toan, xuat ve, ban ghe
        IF @MaKetQua = 'OK'
        BEGIN
            INSERT dbo.THANH_TOAN (MaHoaDon, MaNhanVien, PhuongThuc, SoTien, ThoiGianThanhToan, TrangThai)
            VALUES (@MaHoaDon, @MaNhanVien, @PhuongThuc, @TongTien, quay.fn_BayGio(), N'Thành công');
            SET @MaThanhToan = SCOPE_IDENTITY();

            UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán', NgayXuat = quay.fn_BayGio() WHERE MaHoaDon = @MaHoaDon;
            UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán' WHERE MaDatVe = @MaDatVe;
            UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã thanh toán'
            WHERE MaHoaDon = @MaHoaDon AND TrangThai = N'Chờ thanh toán';

            SELECT @MaSuat = MIN(MaSuatChieu) FROM dbo.VE WHERE MaDatVe = @MaDatVe;
            UPDATE dbo.VE SET TrangThai = N'Đã xuất', ThoiGianXuat = quay.fn_BayGio()
            OUTPUT INSERTED.MaGhe INTO @Ghe (MaGhe)
            WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';
            EXEC rap.sp_BanGhe @MaSuatChieu = @MaSuat, @DanhSachGhe = @Ghe, @MaKetQua = @MaKetQua OUTPUT, @TraVeResultSet = 0;
        END;

        IF @MaKetQua = 'OK' COMMIT TRANSACTION; ELSE ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon,
           CASE WHEN @MaKetQua = 'OK' THEN @MaThanhToan END AS MaThanhToan, @TongTien AS TongThanhToan,
           CASE WHEN @MaKetQua = 'OK' THEN @SoTienKhachDua - @TongTien END AS TienThoi,
           CAST(NULL AS NVARCHAR(500)) AS ChiTiet, @MaGiaoDich AS MaGiaoDich, CAST(NULL AS VARCHAR(32)) AS KetQuaHoan;
END;
GO

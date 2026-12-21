USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Phần đọc dùng chung sau khi thủ tục gọi đã kiểm tra phạm vi cụm rạp.
CREATE OR ALTER PROCEDURE dv.sp_DocPhieuDichVu
    @MaDonHang INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 'OK' AS MaKetQua, d.MaDonHang, d.MaHoaDon, r.TenCumRap, d.TrangThai,
           d.TongTien, h.NgayXuat, d.ThoiDiemGiao, t.PhuongThuc,
           CASE WHEN d.MaNhanVien IS NOT NULL AND d.MaHoaDon IS NULL AND d.TrangThai=N'Chờ thanh toán'
                THEN CASE WHEN DATEADD(MINUTE,10,d.ThoiGianDat) <= SYSDATETIME() THEN 0
                     WHEN d.ThoiGianDat > SYSDATETIME() THEN 600
                     ELSE DATEDIFF(SECOND,SYSDATETIME(),DATEADD(MINUTE,10,d.ThoiGianDat)) END END AS SoGiayConLai
    FROM dbo.DON_HANG_DICH_VU d
    JOIN dbo.CUM_RAP r ON r.MaCumRap = d.MaCumRap
    LEFT JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    LEFT JOIN dbo.THANH_TOAN t ON t.MaHoaDon = h.MaHoaDon AND t.TrangThai = N'Thành công'
    WHERE d.MaDonHang = @MaDonHang AND d.MaCumRap = @MaCumRap;

    SELECT c.MaChiTiet, COALESCE(p.TenSanPham, b.TenCombo) AS TenMon, c.SoLuong, c.DonGia,
           CONVERT(BIT, CASE WHEN c.MaCombo IS NULL THEN 0 ELSE 1 END) AS LaCombo,
           c.MaSanPham, c.MaCombo, COALESCE(p.LoaiSanPham, N'Combo') AS LoaiSanPham
    FROM dbo.CHI_TIET_DON_HANG c
    JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang = c.MaDonHang
    LEFT JOIN dbo.SAN_PHAM p ON p.MaSanPham = c.MaSanPham
    LEFT JOIN dbo.COMBO b ON b.MaCombo = c.MaCombo
    WHERE c.MaDonHang = @MaDonHang AND d.MaCumRap = @MaCumRap
    ORDER BY c.MaChiTiet;

    -- Lấy lượng đã trừ của từng dòng combo để soạn đúng ngay cả khi công thức đã đổi.
    SELECT c.MaChiTiet, p.MaSanPham, p.TenSanPham, p.DonViTinh,
           SUM(CONVERT(BIGINT, k.SoLuong)) AS SoLuong
    FROM dbo.CHI_TIET_DON_HANG c
    JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang = c.MaDonHang
    JOIN dbo.BIEN_DONG_KHO k
        ON k.MaChiTiet = c.MaChiTiet AND k.MaCumRap = d.MaCumRap AND k.LoaiBienDong = N'Bán'
    JOIN dbo.SAN_PHAM p ON p.MaSanPham = k.MaSanPham
    WHERE c.MaDonHang = @MaDonHang AND d.MaCumRap = @MaCumRap AND c.MaCombo IS NOT NULL
    GROUP BY c.MaChiTiet, p.MaSanPham, p.TenSanPham, p.DonViTinh
    ORDER BY c.MaChiTiet, p.MaSanPham;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_LayPhieuThanhToanTaiQuay
    @MaDonHang INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (
        SELECT 1 FROM dbo.DON_HANG_DICH_VU
        WHERE MaDonHang = @MaDonHang AND MaCumRap = @MaCumRap
    )
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua;
    ELSE IF EXISTS (
        SELECT 1 FROM dbo.DON_HANG_DICH_VU d
        WHERE d.MaDonHang = @MaDonHang
          AND (d.MaNhanVien IS NULL OR
               (d.TrangThai = N'Chờ thanh toán' AND d.MaHoaDon IS NOT NULL) OR
               EXISTS (SELECT 1 FROM dbo.DAT_VE v WHERE v.MaHoaDon = d.MaHoaDon))
    )
        SELECT 'PHIEU_KHONG_THUOC_QUAY_DICH_VU' AS MaKetQua;
    ELSE
    BEGIN
        DECLARE @NguoiLap INT, @KetQuaHuy VARCHAR(32);
        SELECT @NguoiLap=MaNhanVien FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@MaDonHang;
        EXEC dv.sp_HuyPhieuDichVu @MaDonHang,@MaCumRap,@NguoiLap,
            @ChiKhiQuaHan=1,@TraKetQua=0,@MaKetQua=@KetQuaHuy OUTPUT;
        IF @KetQuaHuy NOT IN ('OK','KHONG_CAN_HUY')
            SELECT @KetQuaHuy AS MaKetQua;
        ELSE EXEC dv.sp_DocPhieuDichVu @MaDonHang, @MaCumRap;
    END;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_XacNhanThanhToanTaiQuay
    @MaDonHang INT,
    @MaCumRap INT,
    @MaNhanVien INT,
    @PhuongThuc NVARCHAR(20),
    @SoTien DECIMAL(18,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Tiền mặt', N'QR') OR @SoTien IS NULL OR @SoTien <= 0
    BEGIN
        SELECT 'THANH_TOAN_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @TrangThai NVARCHAR(20), @MaHoaDon INT, @NhanVienLap INT, @TongTien DECIMAL(18,2);
    DECLARE @MaKetQua VARCHAR(32);
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;

        -- Khóa cùng dòng phiếu với thủ tục hủy để chỉ một thao tác có thể thành công.
        SELECT @TrangThai = TrangThai, @MaHoaDon = MaHoaDon,
               @NhanVienLap = MaNhanVien, @TongTien = TongTien
        FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDonHang = @MaDonHang AND MaCumRap = @MaCumRap;

        -- Đối chiếu hạn sau khi lấy khóa để thanh toán không thắng một phiếu đã quá hạn.
        IF @TrangThai=N'Chờ thanh toán' AND @NhanVienLap IS NOT NULL AND @MaHoaDon IS NULL
        BEGIN
            DECLARE @KetQuaHetHan VARCHAR(32);
            EXEC dv.sp_HuyPhieuDichVu @MaDonHang,@MaCumRap,@NhanVienLap,
                @ChiKhiQuaHan=1,@TraKetQua=0,@MaKetQua=@KetQuaHetHan OUTPUT;
            IF @KetQuaHetHan <> 'KHONG_CAN_HUY'
            BEGIN
                IF @TuMoGiaoTac=1 COMMIT TRANSACTION;
                SELECT CASE WHEN @KetQuaHetHan='OK' THEN 'PHIEU_DA_HET_HAN' ELSE @KetQuaHetHan END AS MaKetQua;
                RETURN;
            END;
        END;

        SET @MaKetQua = CASE
            WHEN @TrangThai IS NULL THEN 'KHONG_TIM_THAY_PHIEU'
            WHEN @NhanVienLap IS NULL OR (@TrangThai = N'Chờ thanh toán' AND @MaHoaDon IS NOT NULL)
                 OR EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaHoaDon = @MaHoaDon)
                THEN 'PHIEU_KHONG_THUOC_QUAY_DICH_VU'
            WHEN @TrangThai = N'Đã hủy' THEN 'PHIEU_KHONG_CHO_THANH_TOAN'
            WHEN @SoTien <> @TongTien OR @TongTien <= 0 THEN 'SO_TIEN_KHONG_KHOP'
            WHEN @TrangThai IN (N'Đã thanh toán', N'Đã giao') AND NOT EXISTS (
                SELECT 1 FROM dbo.THANH_TOAN
                WHERE MaHoaDon = @MaHoaDon AND TrangThai = N'Thành công'
                  AND PhuongThuc = @PhuongThuc AND SoTien = @SoTien
            ) THEN 'PHIEU_DA_THANH_TOAN'
            ELSE 'OK'
        END;

        IF @MaKetQua = 'OK' AND @TrangThai = N'Chờ thanh toán'
        BEGIN
            DECLARE @LucThu DATETIME2(0) = SYSDATETIME();
            INSERT dbo.HOA_DON (TongTienGoc, TongThanhToan, NgayLap, NgayXuat, TrangThai)
            VALUES (@TongTien, @TongTien, @LucThu, @LucThu, N'Đã thanh toán');
            SET @MaHoaDon = SCOPE_IDENTITY();

            INSERT dbo.THANH_TOAN (MaHoaDon, MaNhanVien, PhuongThuc, SoTien, ThoiGianThanhToan, MaGiaoDich)
            VALUES (@MaHoaDon, @MaNhanVien, @PhuongThuc, @TongTien, @LucThu,
                    CASE WHEN @PhuongThuc = N'QR' THEN CONCAT('DV-QR-DEMO-', @MaDonHang) END);

            UPDATE dbo.DON_HANG_DICH_VU
            SET MaHoaDon = @MaHoaDon, TrangThai = N'Đã giao', ThoiDiemGiao = @LucThu
            WHERE MaDonHang = @MaDonHang;
        END;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;

        IF @MaKetQua = 'OK'
            EXEC dv.sp_DocPhieuDichVu @MaDonHang, @MaCumRap;
        ELSE
            SELECT @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_XuLyGiaoMon
    @MaHoaDon INT,
    @MaCumRap INT,
    @XacNhan BIT = 0
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @MaDonHang INT, @TrangThai NVARCHAR(20), @TrangThaiHoaDon NVARCHAR(20);
    SELECT @MaDonHang = d.MaDonHang, @TrangThai = d.TrangThai, @TrangThaiHoaDon = h.TrangThai
    FROM dbo.DON_HANG_DICH_VU d
    JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    WHERE d.MaHoaDon = @MaHoaDon AND d.MaCumRap = @MaCumRap;

    IF @MaDonHang IS NULL
    BEGIN
        SELECT 'KHONG_CO_MON_TAI_RAP' AS MaKetQua;
        RETURN;
    END;

    IF @TrangThaiHoaDon <> N'Đã thanh toán' OR @TrangThai NOT IN (N'Đã thanh toán', N'Đã giao')
    BEGIN
        SELECT 'PHIEU_CHUA_THANH_TOAN' AS MaKetQua;
        RETURN;
    END;

    IF @XacNhan = 1
        UPDATE d SET TrangThai = N'Đã giao', ThoiDiemGiao = SYSDATETIME()
        FROM dbo.DON_HANG_DICH_VU d
        JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
        WHERE d.MaDonHang = @MaDonHang AND d.MaCumRap = @MaCumRap
          AND d.TrangThai = N'Đã thanh toán' AND h.TrangThai = N'Đã thanh toán';

    EXEC dv.sp_DocPhieuDichVu @MaDonHang, @MaCumRap;
END;
GO

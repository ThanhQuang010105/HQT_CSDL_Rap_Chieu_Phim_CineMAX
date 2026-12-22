-- Chạy sau script tạo bảng trên CineMaxDB.
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF TYPE_ID(N'dv.ChiTietLapPhieuDichVu') IS NULL
    EXEC(N'CREATE TYPE dv.ChiTietLapPhieuDichVu AS TABLE (
        MaSanPham INT NULL,
        MaCombo INT NULL,
        SoLuong INT NOT NULL
    )');
GO

-- Trả một dòng (MaDonHang INT, MaKetQua VARCHAR(32)).
-- MaNhanVien NULL cho đơn online, MaKhachHang NULL cho khách vãng lai.
-- Khi gọi trong giao tác ngoài, bên gọi quyết định commit hoặc rollback.
CREATE OR ALTER PROCEDURE dv.sp_TaoDonDichVu
    @MaCumRap INT,
    @MaNhanVien INT = NULL,
    @MaKhachHang INT = NULL,
    @ChiTiet dv.ChiTietLapPhieuDichVu READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MaDonHang INT, @MaKetQua VARCHAR(32) = 'OK';
    IF NOT EXISTS (SELECT 1 FROM @ChiTiet)
        OR EXISTS (SELECT 1 FROM @ChiTiet WHERE SoLuong <= 0
            OR (MaSanPham IS NULL AND MaCombo IS NULL)
            OR (MaSanPham IS NOT NULL AND MaCombo IS NOT NULL))
        OR NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE MaCumRap = @MaCumRap)
        OR (@MaNhanVien IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaNhanVien))
        OR (@MaKhachHang IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM dbo.KHACH_HANG WHERE MaKhachHang = @MaKhachHang))
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
        RETURN;
    END;

    DECLARE @DongBan TABLE (
        Dong INT IDENTITY PRIMARY KEY,
        MaSanPham INT NULL,
        MaCombo INT NULL,
        SoLuong BIGINT NOT NULL,
        DonGia DECIMAL(18,2) NULL
    );
    DECLARE @ThanhPhan TABLE (
        Dong INT NOT NULL,
        MaSanPham INT NOT NULL,
        SoLuong DECIMAL(38,0) NOT NULL,
        PRIMARY KEY (Dong, MaSanPham)
    );
    DECLARE @NhuCau TABLE (MaSanPham INT PRIMARY KEY, SoLuong DECIMAL(38,0) NOT NULL);
    DECLARE @ChiTietDaLuu TABLE (MaChiTiet INT PRIMARY KEY, MaSanPham INT NULL, MaCombo INT NULL);
    DECLARE @TongTien DECIMAL(18,2), @MaSanPham INT, @Ton INT;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;

        -- Cùng khóa dòng rạp với sp_DoiTrangThaiCumRap, trước khi giữ hàng.
        IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap=@MaCumRap AND TrangThai=N'Đang hoạt động')
        BEGIN
            SET @MaKetQua = 'RAP_KHONG_HOAT_DONG';
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
            RETURN;
        END;

        INSERT @DongBan (MaSanPham, MaCombo, SoLuong, DonGia)
        SELECT d.MaSanPham, d.MaCombo, SUM(CONVERT(BIGINT, d.SoLuong)), COALESCE(p.DonGia, c.GiaCombo)
        FROM @ChiTiet d
        LEFT JOIN dbo.SAN_PHAM p WITH (HOLDLOCK) ON p.MaSanPham = d.MaSanPham AND p.TrangThai = N'Đang bán'
        LEFT JOIN dbo.COMBO c WITH (HOLDLOCK) ON c.MaCombo = d.MaCombo AND c.TrangThai = N'Đang bán'
        GROUP BY d.MaSanPham, d.MaCombo, p.DonGia, c.GiaCombo;

        IF EXISTS (SELECT 1 FROM @DongBan WHERE DonGia IS NULL OR SoLuong > 2147483647)
            OR EXISTS (SELECT 1 FROM @DongBan d WHERE d.MaCombo IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM dbo.CHI_TIET_COMBO c WITH (HOLDLOCK) WHERE c.MaCombo = d.MaCombo))
        BEGIN
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
            RETURN;
        END;

        SELECT @TongTien = TRY_CONVERT(DECIMAL(18,2), SUM(DonGia * SoLuong)) FROM @DongBan;
        IF @TongTien IS NULL
        BEGIN
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
            RETURN;
        END;

        INSERT @ThanhPhan (Dong, MaSanPham, SoLuong)
        SELECT Dong, MaSanPham, SoLuong FROM @DongBan WHERE MaSanPham IS NOT NULL
        UNION ALL
        SELECT d.Dong, c.MaSanPham, d.SoLuong * c.SoLuong
        FROM @DongBan d JOIN dbo.CHI_TIET_COMBO c WITH (HOLDLOCK) ON c.MaCombo = d.MaCombo;

        INSERT @NhuCau (MaSanPham, SoLuong)
        SELECT MaSanPham, SUM(SoLuong) FROM @ThanhPhan GROUP BY MaSanPham;

        -- Khóa từng dòng tồn theo thứ tự mã sản phẩm để các quầy kiểm tra cùng thứ tự.
        SELECT @MaSanPham = MIN(MaSanPham) FROM @NhuCau;
        WHILE @MaSanPham IS NOT NULL
        BEGIN
            SET @Ton = NULL;
            SELECT @Ton = SoLuongTon FROM dbo.TON_KHO WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @MaCumRap AND MaSanPham = @MaSanPham;

            IF @Ton IS NULL OR @Ton < (SELECT SoLuong FROM @NhuCau WHERE MaSanPham = @MaSanPham)
            BEGIN
                SET @MaKetQua = 'KHONG_DU_TON';
                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
                RETURN;
            END;

            SELECT @MaSanPham = MIN(MaSanPham) FROM @NhuCau WHERE MaSanPham > @MaSanPham;
        END;

        DECLARE @ThoiGian DATETIME2(0) = SYSDATETIME();
        INSERT dbo.DON_HANG_DICH_VU (MaCumRap, MaKhachHang, MaNhanVien, ThoiGianDat, TongTien)
        VALUES (@MaCumRap, @MaKhachHang, @MaNhanVien, @ThoiGian, @TongTien);
        SET @MaDonHang = CONVERT(INT, SCOPE_IDENTITY());

        INSERT dbo.CHI_TIET_DON_HANG (MaDonHang, MaSanPham, MaCombo, SoLuong, DonGia, ThanhTien)
        OUTPUT INSERTED.MaChiTiet, INSERTED.MaSanPham, INSERTED.MaCombo INTO @ChiTietDaLuu
        SELECT @MaDonHang, MaSanPham, MaCombo, SoLuong, DonGia, DonGia * SoLuong FROM @DongBan;

        UPDATE k SET SoLuongTon = k.SoLuongTon - CONVERT(INT, n.SoLuong), NgayCapNhat = @ThoiGian
        FROM dbo.TON_KHO k JOIN @NhuCau n ON n.MaSanPham = k.MaSanPham
        WHERE k.MaCumRap = @MaCumRap;

        INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, MaChiTiet, LoaiBienDong, SoLuong, ThoiGian)
        SELECT t.MaSanPham, @MaCumRap, @MaNhanVien, l.MaChiTiet, N'Bán', t.SoLuong, @ThoiGian
        FROM @ThanhPhan t
        JOIN @DongBan d ON d.Dong = t.Dong
        JOIN @ChiTietDaLuu l ON l.MaSanPham = d.MaSanPham OR l.MaCombo = d.MaCombo;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

-- Hủy phiếu chờ thu tiền. Gọi lại phiếu đã hủy trả OK và mã phiếu.
CREATE OR ALTER PROCEDURE dv.sp_HuyPhieuDichVu
    @MaDonHang INT,
    @MaCumRap INT,
    @MaNhanVien INT,
    @ChiKhiQuaHan BIT = 0,
    @TraKetQua BIT = 1,
    @MaKetQua VARCHAR(32) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @MaKetQua = 'OK';
    IF NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaNhanVien)
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        IF @TraKetQua = 1 SELECT CAST(NULL AS INT) AS MaDonHang, @MaKetQua AS MaKetQua;
        RETURN;
    END;

    DECLARE @TrangThai NVARCHAR(20), @MaHoaDon INT, @NguoiLap INT, @ThoiGianDat DATETIME2(0);
    DECLARE @DaBan TABLE (
        MaChiTiet INT NOT NULL,
        MaSanPham INT NOT NULL,
        SoLuong BIGINT NOT NULL,
        PRIMARY KEY (MaChiTiet, MaSanPham)
    );
    DECLARE @CanHoan TABLE (MaSanPham INT PRIMARY KEY, SoLuong BIGINT NOT NULL);
    DECLARE @MaSanPham INT, @Ton INT, @SoLuongHoan BIGINT;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;

        SELECT @TrangThai = TrangThai, @MaHoaDon = MaHoaDon, @NguoiLap = MaNhanVien, @ThoiGianDat = ThoiGianDat
        FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK)
        WHERE MaDonHang = @MaDonHang AND MaCumRap = @MaCumRap;

        -- Job và thanh toán dùng cùng khóa phiếu; không hủy đơn online hoặc món kèm vé.
        IF @ChiKhiQuaHan = 1 AND (
            @TrangThai IS NULL OR @TrangThai <> N'Chờ thanh toán' OR @MaHoaDon IS NOT NULL
            OR @NguoiLap IS NULL OR @ThoiGianDat > DATEADD(MINUTE, -10, SYSDATETIME())
            OR EXISTS (SELECT 1 FROM datve.DON_MON_ONLINE WHERE MaDonHang = @MaDonHang))
        BEGIN
            SET @MaKetQua = 'KHONG_CAN_HUY';
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            IF @TraKetQua = 1 SELECT CAST(NULL AS INT) AS MaDonHang, @MaKetQua AS MaKetQua;
            RETURN;
        END;

        -- Phiếu gắn hóa đơn chung phải được xử lý trong luồng hủy đơn vé.
        IF @TrangThai IS NULL OR @TrangThai <> N'Chờ thanh toán' OR @MaHoaDon IS NOT NULL
        BEGIN
            SET @MaKetQua = CASE
                WHEN @TrangThai IS NULL THEN 'KHONG_TIM_THAY_PHIEU'
                WHEN @TrangThai = N'Đã hủy' AND @MaHoaDon IS NULL THEN 'OK'
                WHEN @TrangThai = N'Chờ thanh toán' THEN 'PHIEU_DA_GAN_HOA_DON'
                ELSE 'PHIEU_KHONG_CHO_THANH_TOAN'
            END;
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            IF @TraKetQua = 1 SELECT CASE WHEN @MaKetQua = 'OK' THEN @MaDonHang END AS MaDonHang, @MaKetQua AS MaKetQua;
            RETURN;
        END;

        -- Lấy phần đã trừ theo từng dòng phiếu, kể cả khi công thức combo đã đổi.
        INSERT @DaBan (MaChiTiet, MaSanPham, SoLuong)
        SELECT b.MaChiTiet, b.MaSanPham, SUM(CONVERT(BIGINT, b.SoLuong))
        FROM dbo.BIEN_DONG_KHO b
        JOIN dbo.CHI_TIET_DON_HANG d ON d.MaChiTiet = b.MaChiTiet
        WHERE d.MaDonHang = @MaDonHang AND b.MaCumRap = @MaCumRap AND b.LoaiBienDong = N'Bán'
        GROUP BY b.MaChiTiet, b.MaSanPham;

        IF NOT EXISTS (SELECT 1 FROM @DaBan)
            OR EXISTS (
                SELECT 1 FROM dbo.CHI_TIET_DON_HANG d WHERE d.MaDonHang = @MaDonHang
                AND NOT EXISTS (SELECT 1 FROM @DaBan b WHERE b.MaChiTiet = d.MaChiTiet))
            OR EXISTS (
                SELECT 1 FROM dbo.BIEN_DONG_KHO b
                JOIN dbo.CHI_TIET_DON_HANG d ON d.MaChiTiet = b.MaChiTiet
                WHERE d.MaDonHang = @MaDonHang AND b.LoaiBienDong = N'Hoàn trả')
        BEGIN
            SET @MaKetQua = 'BIEN_DONG_KHO_KHONG_HOP_LE';
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            IF @TraKetQua = 1 SELECT CAST(NULL AS INT) AS MaDonHang, @MaKetQua AS MaKetQua;
            RETURN;
        END;

        INSERT @CanHoan (MaSanPham, SoLuong)
        SELECT MaSanPham, SUM(SoLuong) FROM @DaBan GROUP BY MaSanPham;

        SELECT @MaSanPham = MIN(MaSanPham) FROM @CanHoan;
        WHILE @MaSanPham IS NOT NULL
        BEGIN
            SET @Ton = NULL;
            SELECT @Ton = SoLuongTon FROM dbo.TON_KHO WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @MaCumRap AND MaSanPham = @MaSanPham;
            SELECT @SoLuongHoan = SoLuong FROM @CanHoan WHERE MaSanPham = @MaSanPham;

            IF @Ton IS NULL OR @SoLuongHoan > 2147483647 - @Ton
            BEGIN
                SET @MaKetQua = 'BIEN_DONG_KHO_KHONG_HOP_LE';
                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                IF @TraKetQua = 1 SELECT CAST(NULL AS INT) AS MaDonHang, @MaKetQua AS MaKetQua;
                RETURN;
            END;

            SELECT @MaSanPham = MIN(MaSanPham) FROM @CanHoan WHERE MaSanPham > @MaSanPham;
        END;

        DECLARE @ThoiGian DATETIME2(0) = SYSDATETIME();
        UPDATE k SET SoLuongTon = k.SoLuongTon + CONVERT(INT, h.SoLuong), NgayCapNhat = @ThoiGian
        FROM dbo.TON_KHO k JOIN @CanHoan h ON h.MaSanPham = k.MaSanPham
        WHERE k.MaCumRap = @MaCumRap;

        INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, MaChiTiet, LoaiBienDong, SoLuong, ThoiGian)
        SELECT MaSanPham, @MaCumRap, @MaNhanVien, MaChiTiet, N'Hoàn trả', SoLuong, @ThoiGian FROM @DaBan;

        UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã hủy' WHERE MaDonHang = @MaDonHang;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        IF @TraKetQua = 1 SELECT @MaDonHang AS MaDonHang, @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

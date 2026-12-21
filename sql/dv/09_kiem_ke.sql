USE CineMaxDB;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- Chạy được trên database đã có dữ liệu. ROWVERSION tự đổi khi dòng kho được cập nhật.
IF COL_LENGTH(N'dbo.TON_KHO', N'PhienBan') IS NULL
    ALTER TABLE dbo.TON_KHO ADD PhienBan ROWVERSION NOT NULL;
GO

IF TYPE_ID(N'dv.DongKiemKe') IS NULL
    EXEC(N'CREATE TYPE dv.DongKiemKe AS TABLE (
        MaSanPham INT NOT NULL PRIMARY KEY CHECK (MaSanPham > 0),
        SoLuongThucTe INT NOT NULL CHECK (SoLuongThucTe >= 0),
        PhienBan BINARY(8) NOT NULL,
        GhiChu NVARCHAR(300) NULL
    );');
GO

-- Đầu vào: cụm rạp và quản lý đang trực.
-- Đầu ra: MaKetQua; khi OK, result set thứ hai chứa các sản phẩm đã khởi tạo và PhienBan.
CREATE OR ALTER PROCEDURE dv.sp_DocKhoKiemKe
    @MaCumRap INT,
    @MaNhanVien INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;
    SELECT p.MaSanPham, p.TenSanPham, p.DonViTinh, p.TrangThai AS TrangThaiSanPham,
           p.MaAnhDaiDien, a.ObjectKey, k.SoLuongTon, k.MucTonToiThieu,
           CONVERT(BINARY(8), k.PhienBan) AS PhienBan
    FROM dbo.TON_KHO k
    JOIN dbo.SAN_PHAM p ON p.MaSanPham = k.MaSanPham
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhDaiDien
    WHERE k.MaCumRap = @MaCumRap
    ORDER BY p.TenSanPham, p.MaSanPham;
END;
GO

-- Đầu vào: cụm rạp, quản lý đang trực, các dòng đếm thực tế và PhienBan lúc đọc.
-- Đầu ra: MaKetQua, SoDong, SoDongChenhLech.
-- Mã kết quả: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, TON_DA_THAY_DOI, CON_DON_CHUA_GIAO, THU_LAI.
-- Chỉ truyền các dòng muốn lưu. Số 0 là số đếm hợp lệ.
CREATE OR ALTER PROCEDURE dv.sp_LuuKiemKe
    @MaCumRap INT,
    @MaNhanVien INT,
    @CacDong dv.DongKiemKe READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, 0 AS SoDong, 0 AS SoDongChenhLech;
        RETURN;
    END;

    IF NOT EXISTS (SELECT 1 FROM @CacDong)
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, 0 AS SoDong, 0 AS SoDongChenhLech;
        RETURN;
    END;

    DECLARE @SoGiaoTacBanDau INT = @@TRANCOUNT;
    DECLARE @DaCapNhat TABLE (
        MaSanPham INT PRIMARY KEY,
        SoLuongCu INT NOT NULL,
        SoLuongMoi INT NOT NULL
    );

    BEGIN TRY
        IF @SoGiaoTacBanDau = 0
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION LuuKiemKe;

        -- Khóa cả khoảng đơn chưa giao tại rạp trước khi chạm kho, cùng thứ tự
        -- với lập/hủy/giao món. HOLDLOCK ngăn đơn mới chen vào sau kiểm tra.
        DECLARE @DonChuaGiao TABLE (MaDonHang INT PRIMARY KEY);
        INSERT @DonChuaGiao
        SELECT MaDonHang FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK)
        WHERE MaCumRap = @MaCumRap AND TrangThai IN (N'Chờ thanh toán', N'Đã thanh toán');

        IF EXISTS (
            SELECT 1 FROM @DonChuaGiao d
            JOIN dbo.CHI_TIET_DON_HANG ct ON ct.MaDonHang = d.MaDonHang
            WHERE EXISTS (
                SELECT 1 FROM dbo.BIEN_DONG_KHO b
                JOIN @CacDong x ON x.MaSanPham = b.MaSanPham
                WHERE b.MaChiTiet = ct.MaChiTiet AND b.MaCumRap = @MaCumRap AND b.LoaiBienDong = N'Bán'
            )
            -- Thiếu lịch sử xuất không đủ căn cứ xác định hàng đã giữ: từ chối an toàn.
            OR NOT EXISTS (SELECT 1 FROM dbo.BIEN_DONG_KHO b
                WHERE b.MaChiTiet = ct.MaChiTiet AND b.MaCumRap = @MaCumRap AND b.LoaiBienDong = N'Bán')
        )
        BEGIN
            IF @SoGiaoTacBanDau = 0 ROLLBACK TRANSACTION;
            ELSE ROLLBACK TRANSACTION LuuKiemKe;
            SELECT 'CON_DON_CHUA_GIAO' AS MaKetQua, 0 AS SoDong, 0 AS SoDongChenhLech;
            RETURN;
        END;

        -- So khớp phiên bản và ghi trong cùng lệnh UPDATE. Khóa ghi giữ tới cuối giao tác.
        -- Nếu một dòng đã đổi hoặc chưa khởi tạo, hoàn tác toàn bộ các dòng vừa ghi.
        UPDATE k
        SET SoLuongTon = d.SoLuongThucTe, NgayCapNhat = SYSDATETIME()
        OUTPUT inserted.MaSanPham, deleted.SoLuongTon, inserted.SoLuongTon
            INTO @DaCapNhat (MaSanPham, SoLuongCu, SoLuongMoi)
        FROM dbo.TON_KHO k
        JOIN @CacDong d ON d.MaSanPham = k.MaSanPham AND d.PhienBan = k.PhienBan
        WHERE k.MaCumRap = @MaCumRap;

        IF (SELECT COUNT(*) FROM @DaCapNhat) <> (SELECT COUNT(*) FROM @CacDong)
        BEGIN
            IF @SoGiaoTacBanDau = 0
                ROLLBACK TRANSACTION;
            ELSE
                ROLLBACK TRANSACTION LuuKiemKe;

            SELECT 'TON_DA_THAY_DOI' AS MaKetQua, 0 AS SoDong, 0 AS SoDongChenhLech;
            RETURN;
        END;

        INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, LoaiBienDong, SoLuong, GhiChu)
        SELECT k.MaSanPham, @MaCumRap, @MaNhanVien,
               CASE WHEN k.SoLuongMoi > k.SoLuongCu THEN N'Kiểm kê tăng' ELSE N'Kiểm kê giảm' END,
               ABS(k.SoLuongMoi - k.SoLuongCu), NULLIF(LTRIM(RTRIM(d.GhiChu)), N'')
        FROM @DaCapNhat k
        JOIN @CacDong d ON d.MaSanPham = k.MaSanPham
        WHERE k.SoLuongMoi <> k.SoLuongCu;

        DECLARE @SoDongChenhLech INT = @@ROWCOUNT;
        IF @SoGiaoTacBanDau = 0
            COMMIT TRANSACTION;

        SELECT 'OK' AS MaKetQua, (SELECT COUNT(*) FROM @DaCapNhat) AS SoDong,
               @SoDongChenhLech AS SoDongChenhLech;
    END TRY
    BEGIN CATCH
        IF @SoGiaoTacBanDau = 0 AND XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        ELSE IF @SoGiaoTacBanDau > 0 AND XACT_STATE() = 1
            ROLLBACK TRANSACTION LuuKiemKe;

        -- Giao tác ngoài bị lỗi phải do bên gọi xử lý, không trả OK trong giao tác hỏng.
        IF @SoGiaoTacBanDau = 0 AND ERROR_NUMBER() IN (1205, 1222)
            SELECT 'THU_LAI' AS MaKetQua, 0 AS SoDong, 0 AS SoDongChenhLech;
        ELSE
            THROW;
    END CATCH;
END;
GO

-- Giao món không trừ tồn lần nữa nhưng làm thay đổi số hàng còn đếm được.
-- Đổi rowversion trong cùng giao tác giao để số đếm trước khi giao không được lưu.
-- Áp dụng tập trung cho cả đơn vé, món riêng online và thu/giao ngay tại quầy.
CREATE OR ALTER TRIGGER dbo.tr_DonMon_Giao_DoiPhienBanKho
ON dbo.DON_HANG_DICH_VU AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE k SET NgayCapNhat = SYSDATETIME()
    FROM dbo.TON_KHO k
    WHERE EXISTS (
        SELECT 1 FROM inserted i JOIN deleted d ON d.MaDonHang = i.MaDonHang
        JOIN dbo.CHI_TIET_DON_HANG ct ON ct.MaDonHang = i.MaDonHang
        JOIN dbo.BIEN_DONG_KHO b ON b.MaChiTiet = ct.MaChiTiet AND b.MaCumRap = i.MaCumRap AND b.LoaiBienDong = N'Bán'
        WHERE i.TrangThai = N'Đã giao' AND d.TrangThai <> N'Đã giao'
          AND k.MaCumRap = i.MaCumRap AND k.MaSanPham = b.MaSanPham
    );
END;
GO

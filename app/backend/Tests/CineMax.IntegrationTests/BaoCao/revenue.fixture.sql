SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'CineMax CI QL9 A', N'TP.HCM', N'Rạp kiểm thử A'),
       (N'Đang hoạt động', N'CineMax CI QL9 B', N'Đà Nẵng', N'Rạp kiểm thử B');

DECLARE @RapA INT = (SELECT MaCumRap FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI QL9 A');
DECLARE @RapB INT = (SELECT MaCumRap FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI QL9 B');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
DECLARE @BanVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01');
DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE MaNhanVien = @QuanLy);
DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
DECLARE @CaMau TABLE (TenDangNhap VARCHAR(50), LoaiNV NVARCHAR(20), CCCD CHAR(12), DienThoai CHAR(10), MaCumRap INT);
INSERT @CaMau VALUES
    ('ci.ql.ql9a', N'Quản lý', '079000009091', '0900009091', @RapA),
    ('ci.ql.ql9b', N'Quản lý', '079000009092', '0900009092', @RapB),
    ('ci.dv.ql9a', N'Dịch vụ', '079000009093', '0900009093', @RapA);

INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
                      LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT LoaiNV, CONCAT(N'Nhân viên ', TenDangNhap), '19900101', N'Khác', CCCD, DienThoai,
       10000000, TenDangNhap, @MatKhau, N'Hoạt động'
FROM @CaMau;

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.MaNhanVien, @QuanLy, mau.MaCumRap, ca.MaCa, DATEADD(DAY, ngay.DoLech, @HomNay)
FROM @CaMau mau
JOIN dbo.NHAN_VIEN nv ON nv.TenDangNhap = mau.TenDangNhap
CROSS JOIN dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

-- Quản lý thử nghiệm được phân công vào cụm rạp của ca, như hồ sơ vận hành thật.
UPDATE n SET MaCumRapQuanLy=q.MaCumRap
FROM dbo.NHAN_VIEN n JOIN (
    SELECT MaNhanVien,MIN(MaCumRap) MaCumRap FROM dbo.PHAN_CONG_CA
    WHERE TrangThai<>N'Hủy' GROUP BY MaNhanVien HAVING COUNT(DISTINCT MaCumRap)=1
) q ON q.MaNhanVien=n.MaNhanVien
WHERE n.LoaiNV=N'Quản lý' AND n.MaCumRapQuanLy IS NULL;


INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (N'Phim CI QL9', 100);
DECLARE @Phim INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@RapA, N'Phòng CI QL9', N'2D Standard');
DECLARE @Phong INT = SCOPE_IDENTITY();
INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
VALUES (N'2D Standard', N'Suất tối', N'Ngày thường', 150000, '20251101');
DECLARE @Gia INT = SCOPE_IDENTITY();
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @QuanLy, '2026-11-24T19:00:00', '2026-11-24T20:55:00', '2026-11-24T18:45:00');
DECLARE @Suat INT = SCOPE_IDENTITY();
INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (N'Phim thứ hai CI QL9', 100);
DECLARE @PhimHai INT = SCOPE_IDENTITY();
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@PhimHai, @Phong, @Gia, @QuanLy, '2026-11-25T19:00:00', '2026-11-25T20:55:00', '2026-11-25T18:45:00');
DECLARE @SuatHai INT = SCOPE_IDENTITY();

INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
VALUES (N'Bắp CI QL9', N'Bắp', N'Phần', 65000);
DECLARE @MaSanPham INT = SCOPE_IDENTITY();
INSERT dbo.COMBO (TenCombo, GiaCombo) VALUES (N'Combo CI QL9', 99000);
DECLARE @MaCombo INT = SCOPE_IDENTITY();
INSERT dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong) VALUES (@MaCombo, @MaSanPham, 2);

DECLARE @HoaDon TABLE (
    Stt INT PRIMARY KEY, MaCumRap INT, LucThanhToan DATETIME2(0), TongGoc DECIMAL(18,2),
    TongGiam DECIMAL(18,2), TienDichVu DECIMAL(18,2), SoVe INT, DaThu BIT
);
INSERT @HoaDon VALUES
    (1, @RapA, '2026-11-17T00:00:00', 300000000, 50000000,         0, 2, 1),
    (2, @RapA, '2026-11-17T23:59:59',  80000000, 20000000,  60000000, 0, 1),
    (3, @RapA, '2026-11-18T19:00:00', 420000000, 40000000,  70000000, 2, 1),
    (4, @RapA, '2026-11-18T20:00:00',     65000,        0,     65000, 0, 0),
    (5, @RapA, '2026-11-16T23:59:59',     11000,        0,     11000, 0, 1),
    (6, @RapA, '2026-11-20T00:00:00',     12000,        0,     12000, 0, 1),
    (7, @RapB, '2026-11-17T18:00:00',     42000,        0,     42000, 0, 1),
    (8, @RapA, '2026-11-19T20:00:00', 600000000, 40000000, 110000000, 2, 1);

DECLARE @Stt INT = 1, @Rap INT, @LucThu DATETIME2(0), @TienGoc DECIMAL(18,2),
    @Giam DECIMAL(18,2), @TienMon DECIMAL(18,2), @SoVe INT, @DaThu BIT;
DECLARE @MaHoaDon INT, @MaThanhToan INT, @MaDatVe INT, @MaGhe INT, @Cot INT = 0;

WHILE EXISTS (SELECT 1 FROM @HoaDon WHERE Stt = @Stt)
BEGIN
    SELECT @Rap = MaCumRap, @LucThu = LucThanhToan, @TienGoc = TongGoc,
           @Giam = TongGiam, @TienMon = TienDichVu, @SoVe = SoVe, @DaThu = DaThu
    FROM @HoaDon WHERE Stt = @Stt;

    -- Ngày lập, ngày xuất của một hóa đơn và ngày chiếu khác ngày thu.
    INSERT dbo.HOA_DON (TongTienGoc, TongGiam, TongThanhToan, NgayLap, NgayXuat, TrangThai)
    VALUES (@TienGoc, @Giam, @TienGoc - @Giam, DATEADD(DAY, -1, @LucThu),
            CASE WHEN @DaThu = 1 THEN DATEADD(SECOND, IIF(@Stt = 2, 1, 0), @LucThu) END,
            IIF(@DaThu = 1, N'Đã thanh toán', N'Chờ thanh toán'));
    SET @MaHoaDon = SCOPE_IDENTITY();
    INSERT dbo.THANH_TOAN (MaHoaDon, PhuongThuc, SoTien, ThoiGianThanhToan, TrangThai)
    VALUES (@MaHoaDon, N'Tiền mặt', @TienGoc - @Giam, @LucThu, IIF(@DaThu = 1, N'Thành công', N'Thất bại'));
    SET @MaThanhToan = SCOPE_IDENTITY();

    IF @SoVe > 0
    BEGIN
        INSERT dbo.DAT_VE (MaHoaDon, MaNhanVien, KenhDat, TrangThai, ThoiGianDat, ThoiGianHetHan)
        VALUES (@MaHoaDon, @BanVe, N'Quầy', N'Đã thanh toán', DATEADD(DAY, -1, @LucThu), @LucThu);
        SET @MaDatVe = SCOPE_IDENTITY();
        WHILE @SoVe > 0
        BEGIN
            SET @Cot += 1;
            INSERT dbo.GHE (MaPhong, Hang, Cot) VALUES (@Phong, 'A', @Cot);
            SET @MaGhe = SCOPE_IDENTITY();
            DECLARE @SuatCuaVe INT = IIF(@Stt = 3 AND @SoVe = 1, @SuatHai, @Suat);
            INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe) VALUES (@SuatCuaVe, @MaGhe, IIF(@Cot = 1, 0, 2));
            INSERT dbo.VE (MaDatVe, MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, TrangThai, ThoiGianXuat)
            VALUES (@MaDatVe, @SuatCuaVe, @MaGhe, (@TienGoc - @TienMon) / 2, (@TienGoc - @TienMon) / 2,
                    IIF(@Cot = 1, N'Đã hủy', N'Đã xuất'), @LucThu);
            IF @Cot = 1
                INSERT dbo.HOAN_TIEN (MaVe, MaThanhToan, ThoiGianHuy, LoaiHuy, TienHoan, TrangThai, ThoiGianHoan)
                VALUES (CONVERT(INT, SCOPE_IDENTITY()), @MaThanhToan, '2026-11-19T10:00:00',
                        N'Hủy sớm', 100000000, N'Đã hoàn tiền', '2026-11-19T10:00:00');
            SET @SoVe -= 1;
        END;
        IF @Stt = 3
            INSERT dbo.THANH_TOAN (MaHoaDon, PhuongThuc, SoTien, ThoiGianThanhToan, TrangThai)
            VALUES (@MaHoaDon, N'QR', @TienGoc - @Giam, DATEADD(SECOND, -1, @LucThu), N'Thất bại');
    END;

    IF @TienMon > 0
    BEGIN
        INSERT dbo.DON_HANG_DICH_VU (MaHoaDon, MaCumRap, TongTien, ThoiGianDat, TrangThai)
        VALUES (@MaHoaDon, @Rap, @TienMon, DATEADD(DAY, -1, @LucThu),
                CASE WHEN @DaThu = 0 THEN N'Chờ thanh toán'
                     WHEN @Stt = 3 THEN N'Đã thanh toán'
                     ELSE N'Đã giao' END);
        DECLARE @MaDonHang INT = SCOPE_IDENTITY();
        IF @Stt IN (2, 3)
        BEGIN
            DECLARE @GiaCombo DECIMAL(18,2) = IIF(@Stt = 2, 60000000, 45000000);
            DECLARE @GiaMon DECIMAL(18,2) = IIF(@Stt = 2, 20000000, 25000000);
            INSERT dbo.CHI_TIET_DON_HANG (MaDonHang, MaCombo, MaSanPham, SoLuong, DonGia, ThanhTien)
            VALUES (@MaDonHang, @MaCombo, NULL, 1, @GiaCombo, @GiaCombo),
                   (@MaDonHang, NULL, @MaSanPham, 1, @GiaMon, @GiaMon);
        END;
        IF @Stt = 4
            INSERT dbo.CHI_TIET_DON_HANG (MaDonHang, MaSanPham, SoLuong, DonGia, ThanhTien)
            VALUES (@MaDonHang, @MaSanPham, 1, 65000, 65000);
    END;
    SET @Stt += 1;
END;

COMMIT TRANSACTION;
SELECT @RapA, @RapB;
GO

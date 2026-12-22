SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;
BEGIN TRANSACTION;

INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'CineMax CI Dịch vụ A', N'TP.HCM', N'Rạp thử dịch vụ A'),
       (N'Đang hoạt động', N'CineMax CI Dịch vụ B', N'Đà Nẵng', N'Rạp thử dịch vụ B');

DECLARE @RapA INT = (SELECT MaCumRap FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI Dịch vụ A');
DECLARE @RapB INT = (SELECT MaCumRap FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI Dịch vụ B');
DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.dichvu01');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
DECLARE @BanVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01');
DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

DECLARE @NhanVienMau TABLE (TenDangNhap VARCHAR(50), CCCD CHAR(12), DienThoai CHAR(10), MaCumRap INT);
INSERT @NhanVienMau VALUES ('ci.dv.a1', '079000009011', '0900009011', @RapA),
                          ('ci.dv.a2', '079000009012', '0900009012', @RapA),
                          ('ci.dv.b',  '079000009013', '0900009013', @RapB);

INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
                      LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT N'Dịch vụ', CONCAT(N'Nhân viên ', TenDangNhap), '20000101', N'Khác', CCCD, DienThoai,
       8000000, TenDangNhap, @MatKhau, N'Hoạt động'
FROM @NhanVienMau;

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.MaNhanVien, @QuanLy, mau.MaCumRap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM @NhanVienMau mau
JOIN dbo.NHAN_VIEN nv ON nv.TenDangNhap = mau.TenDangNhap
CROSS JOIN dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

DECLARE @MonMau TABLE (Ten NVARCHAR(100), Loai NVARCHAR(20), DonVi NVARCHAR(20), Gia INT, Ton INT);
INSERT @MonMau VALUES
    (N'CI DV Bắp rang', N'Bắp', N'Phần', 55000, 10),
    (N'CI DV Nước ngọt', N'Nước', N'Ly', 39000, 6),
    (N'CI DV Tiền mặt', N'Bắp', N'Phần', 45000, 4),
    (N'CI DV Chuyển khoản', N'Nước', N'Ly', 35000, 4),
    (N'CI DV Hai quầy đủ hàng', N'Bắp', N'Phần', 55000, 10),
    (N'CI DV Hai quầy tranh hàng', N'Bắp', N'Phần', 55000, 5),
    (N'CI DV Thu tiền hoặc hủy', N'Bắp', N'Phần', 45000, 4),
    (N'CI DV E2E Bắp caramel', N'Bắp', N'Phần', 51000, 4);

INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
SELECT Ten, Loai, DonVi, Gia FROM @MonMau;

DECLARE @Bap INT = (SELECT MaSanPham FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI DV Bắp rang');
DECLARE @Nuoc INT = (SELECT MaSanPham FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI DV Nước ngọt');

INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon)
SELECT p.MaSanPham, @RapA, mau.Ton
FROM @MonMau mau JOIN dbo.SAN_PHAM p ON p.TenSanPham = mau.Ten
UNION ALL SELECT @Bap, @RapB, 1
UNION ALL SELECT @Nuoc, @RapB, 8;

INSERT dbo.COMBO (TenCombo, GiaCombo) VALUES (N'CI DV Combo Đôi', 139000);
DECLARE @Combo INT = CONVERT(INT, SCOPE_IDENTITY());
INSERT dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong) VALUES (@Combo, @Bap, 2), (@Combo, @Nuoc, 1);

-- Dữ liệu từ quầy bán vé. Tồn phía trên là tồn còn lại sau khi các phiếu này giữ món.
INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (N'Phim CI giao món', 100);
DECLARE @Phim INT = CONVERT(INT, SCOPE_IDENTITY());
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@RapA, N'Phòng CI giao món', N'2D Standard');
DECLARE @Phong INT = CONVERT(INT, SCOPE_IDENTITY());
INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
VALUES (N'2D Standard', N'Suất tối', N'Ngày thường', 90000, CONVERT(DATE, @LucNay));
DECLARE @Gia INT = CONVERT(INT, SCOPE_IDENTITY());
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @QuanLy, DATEADD(MINUTE, 45, @LucNay), DATEADD(MINUTE, 155, @LucNay),
        DATEADD(MINUTE, 30, @LucNay));
DECLARE @Suat INT = CONVERT(INT, SCOPE_IDENTITY());

DECLARE @HoaDonMau TABLE (TinhHuong VARCHAR(16), MaDonHang INT, MaHoaDon INT, MaVe INT);
DECLARE @STT INT = 1, @DaThu BIT, @Ghe INT, @HoaDon INT, @DatVe INT, @Ve INT, @Don INT, @DongCombo INT, @DongLe INT;
WHILE @STT <= 3
BEGIN
    SET @DaThu = CASE WHEN @STT = 2 THEN 0 ELSE 1 END;
    INSERT dbo.GHE (MaPhong, Hang, Cot) VALUES (@Phong, 'A', @STT);
    SET @Ghe = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
    VALUES (@Suat, @Ghe, CASE WHEN @DaThu = 1 THEN 2 ELSE 1 END);

    INSERT dbo.HOA_DON (TongTienGoc, TongThanhToan, NgayLap, NgayXuat, TrangThai)
    VALUES (307000, 307000, @LucNay, IIF(@DaThu = 1, @LucNay, NULL),
            IIF(@DaThu = 1, N'Đã thanh toán', N'Chờ thanh toán'));
    SET @HoaDon = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.DAT_VE (MaHoaDon, MaNhanVien, KenhDat, TrangThai, ThoiGianDat, ThoiGianHetHan)
    VALUES (@HoaDon, @BanVe, N'Quầy', IIF(@DaThu = 1, N'Đã thanh toán', N'Đang giữ chỗ'),
            @LucNay, DATEADD(MINUTE, 10, @LucNay));
    SET @DatVe = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.VE (MaDatVe, MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, TrangThai, ThoiGianXuat)
    VALUES (@DatVe, @Suat, @Ghe, 90000, 90000, IIF(@DaThu = 1, N'Đã xuất', N'Chưa xuất'), IIF(@DaThu = 1, @LucNay, NULL));
    SET @Ve = CONVERT(INT, SCOPE_IDENTITY());
    IF @DaThu = 1
        INSERT dbo.THANH_TOAN (MaHoaDon, MaNhanVien, PhuongThuc, SoTien, ThoiGianThanhToan)
        VALUES (@HoaDon, @BanVe, N'Tiền mặt', 307000, @LucNay);

    INSERT dbo.DON_HANG_DICH_VU (MaHoaDon, MaCumRap, MaNhanVien, ThoiGianDat, TongTien, TrangThai)
    VALUES (@HoaDon, @RapA, @BanVe, @LucNay, 217000, IIF(@DaThu = 1, N'Đã thanh toán', N'Chờ thanh toán'));
    SET @Don = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.CHI_TIET_DON_HANG (MaDonHang, MaCombo, SoLuong, DonGia, ThanhTien)
    VALUES (@Don, @Combo, 1, 139000, 139000);
    SET @DongCombo = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.CHI_TIET_DON_HANG (MaDonHang, MaSanPham, SoLuong, DonGia, ThanhTien)
    VALUES (@Don, @Nuoc, 2, 39000, 78000);
    SET @DongLe = CONVERT(INT, SCOPE_IDENTITY());
    INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, MaChiTiet, LoaiBienDong, SoLuong)
    VALUES (@Bap, @RapA, @BanVe, @DongCombo, N'Bán', 2),
           (@Nuoc, @RapA, @BanVe, @DongCombo, N'Bán', 1),
           (@Nuoc, @RapA, @BanVe, @DongLe, N'Bán', 2);

    INSERT @HoaDonMau VALUES (CHOOSE(@STT, 'paid', 'pending', 'wrong-ticket'), @Don, @HoaDon, @Ve);
    SET @STT += 1;
END;

COMMIT TRANSACTION;

SELECT CONCAT('branches|', @RapA, '|', @RapB, '|0')
UNION ALL
SELECT CONCAT(TinhHuong, '|', MaDonHang, '|', MaHoaDon, '|', MaVe) FROM @HoaDonMau;
GO

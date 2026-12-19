/* 
   BAN GHI MAU de chay thu quay ban ve (KHONG PHAI du lieu chinh thuc)
   Phong, ghe, phim, bang gia, suat chieu thuoc TV1; khach hang thuoc TV2;
   san pham, combo, ton kho thuoc TV4. Day chi la ban ghi mau de TV3 demo
   BV1-BV8, QL10 khi CSDL chua co du lieu cua cac ban. Moi lenh deu kiem tra
   ton tai truoc khi them nen chay lai duoc va khong de len du lieu da co.
   Chay sau sql/dv/01 (cum rap 'CineMax TP.HCM', nhan vien, ca lam).

   Bo sung suat cho ngay moi:  EXEC quay.sp_BoSungSuatDemoQuay;   (hom nay + 3 ngay)
   Tai khoan khach mau dung chung ma bam voi nhanh TV2 (mat khau dev CineMax@123).
  */
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

DECLARE @Rap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax TP.HCM');
IF @Rap IS NULL
BEGIN
    INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax TP.HCM', N'TP.HCM', N'Địa chỉ minh họa, TP.HCM');
    SET @Rap = SCOPE_IDENTITY();
END;

/*  Phong + ghe (TV1) */
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong, TrangThai)
SELECT @Rap, v.TenPhong, v.LoaiPhong, N'Sẵn sàng'
FROM (VALUES (N'Phòng 01', N'2D Standard'), (N'Phòng 02', N'3D')) v (TenPhong, LoaiPhong)
WHERE NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap = @Rap AND p.TenPhong = v.TenPhong);

-- Chi them ghe cho phong chua co ghe nao (phong do ban mau nay vua tao).
-- Phong 01: A-C thuong x10, D-E VIP x10, F doi x5.  Phong 02: A-C thuong x8, D VIP x8, E doi x4.
INSERT dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
SELECT p.MaPhong, h.Hang, c.Cot, h.LoaiGhe, N'Hoạt động'
FROM dbo.PHONG_CHIEU p
JOIN (VALUES (N'Phòng 01', 'A', N'Thường', 10), (N'Phòng 01', 'B', N'Thường', 10), (N'Phòng 01', 'C', N'Thường', 10),
             (N'Phòng 01', 'D', N'VIP', 10),    (N'Phòng 01', 'E', N'VIP', 10),    (N'Phòng 01', 'F', N'Đôi', 5),
             (N'Phòng 02', 'A', N'Thường', 8),  (N'Phòng 02', 'B', N'Thường', 8),  (N'Phòng 02', 'C', N'Thường', 8),
             (N'Phòng 02', 'D', N'VIP', 8),     (N'Phòng 02', 'E', N'Đôi', 4)) h (TenPhong, Hang, LoaiGhe, SoCot)
  ON h.TenPhong = p.TenPhong
CROSS APPLY (SELECT TOP (h.SoCot) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS Cot FROM sys.all_objects) c
WHERE p.MaCumRap = @Rap
  AND NOT EXISTS (SELECT 1 FROM dbo.GHE g WHERE g.MaPhong = p.MaPhong);

-- Mot ghe hong de thay trang thai "Bảo trì" tren so do.
UPDATE g SET TrangThai = N'Bảo trì'
FROM dbo.GHE g JOIN dbo.PHONG_CHIEU p ON p.MaPhong = g.MaPhong
WHERE p.MaCumRap = @Rap AND p.TenPhong = N'Phòng 01' AND g.Hang = 'A' AND g.Cot = 10
  AND NOT EXISTS (SELECT 1 FROM dbo.TRANG_THAI_GHE t WHERE t.MaGhe = g.MaGhe);
GO

/* Phim + bang gia (TV1)  */
INSERT dbo.PHIM (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi, MoTa)
SELECT v.TenPhim, v.ThoiLuong, v.DaoDien, v.TheLoai, v.GioiHanTuoi, v.MoTa
FROM (VALUES
 (N'Lật Mặt 8: Vòng Tay Nắng', 135, N'Lý Hải',          N'Gia đình, Hành động', 13, N'Phim mẫu để demo bán vé.'),
 (N'Hành Tinh Cát: Phần Ba',   150, N'Đạo diễn minh họa', N'Khoa học viễn tưởng', 13, N'Phim mẫu để demo bán vé.'),
 (N'Biệt Đội Gấu Trúc',        100, N'Đạo diễn minh họa', N'Hoạt hình',           0,  N'Phim mẫu để demo bán vé.'),
 (N'Nhà Ma Cuối Phố',          110, N'Đạo diễn minh họa', N'Kinh dị',             18, N'Phim mẫu để demo bán vé.')
) v (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi, MoTa)
WHERE NOT EXISTS (SELECT 1 FROM dbo.PHIM p WHERE p.TenPhim = v.TenPhim);

INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung, NgayKetThuc)
SELECT v.LoaiPhong, v.KhungGio, v.LoaiNgay, v.GiaVe, '2026-01-01', NULL
FROM (VALUES
 (N'2D Standard', N'Suất sớm', N'Ngày thường', 75000), (N'2D Standard', N'Suất tối', N'Ngày thường', 90000),
 (N'2D Standard', N'Suất sớm', N'Cuối tuần',   85000), (N'2D Standard', N'Suất tối', N'Cuối tuần',  100000),
 (N'3D',          N'Suất sớm', N'Ngày thường', 95000), (N'3D',          N'Suất tối', N'Ngày thường', 110000),
 (N'3D',          N'Suất sớm', N'Cuối tuần',  105000), (N'3D',          N'Suất tối', N'Cuối tuần',  120000)
) v (LoaiPhong, KhungGio, LoaiNgay, GiaVe)
WHERE NOT EXISTS (SELECT 1 FROM dbo.BANG_GIA b WHERE b.LoaiPhong = v.LoaiPhong AND b.KhungGio = v.KhungGio
                  AND b.LoaiNgay = v.LoaiNgay AND b.NgayKetThuc IS NULL);
GO

/*  Bo sung suat chieu demo tai 'CineMax TP.HCM' 
   5 khung gio moi ngay cho moi phong san sang; bo qua khung trung lich phong. */
CREATE OR ALTER PROCEDURE quay.sp_BoSungSuatDemoQuay
    @SoNgay INT = 3
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @HomNay DATE = CAST(quay.fn_BayGio() AS DATE);
    DECLARE @Rap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax TP.HCM');
    DECLARE @QuanLy INT = COALESCE((SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01'),
                                   (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN ORDER BY MaNhanVien));
    DECLARE @PhutDonDep INT = CAST(quay.fn_ThamSo('PhutDonDep', 15) AS INT);
    DECLARE @PhutDongBan INT = CAST(quay.fn_ThamSo('PhutDongBanTruocGio', 15) AS INT);
    DECLARE @GioDongCua INT = CAST(quay.fn_ThamSo('GioDongCua', 1440) AS INT);   -- so phut tu 0:00 (24:00)

    DECLARE @Moi TABLE (MaSuatChieu INT PRIMARY KEY, MaPhong INT);

    BEGIN TRANSACTION;

    ;WITH Phong AS (
        SELECT MaPhong, LoaiPhong, ROW_NUMBER() OVER (ORDER BY MaPhong) AS ThuTu
        FROM dbo.PHONG_CHIEU WHERE MaCumRap = @Rap AND TrangThai <> N'Bảo trì'
    ), Phim AS (
        SELECT MaPhim, ThoiLuong, ROW_NUMBER() OVER (ORDER BY MaPhim) - 1 AS ThuTu, COUNT(*) OVER () AS SoPhim
        FROM dbo.PHIM
    ), Khung AS (
        SELECT * FROM (VALUES (1, 540), (2, 735), (3, 930), (4, 1125), (5, 1320)) k (ThuTu, Phut)  -- 09:00 12:15 15:30 18:45 22:00
    ), Ngay AS (
        SELECT TOP (@SoNgay + 1) DATEADD(DAY, ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1, @HomNay) AS Ngay
        FROM sys.all_objects
    ), UngVien AS (
        SELECT ph.MaPhong, pm.MaPhim,
               DATEADD(MINUTE, k.Phut, CAST(n.Ngay AS DATETIME2(0))) AS BatDau,
               pm.ThoiLuong, ph.LoaiPhong,
               CASE WHEN k.Phut < 1020 THEN N'Suất sớm' ELSE N'Suất tối' END AS KhungGio,
               CASE WHEN DATEDIFF(DAY, '19000101', n.Ngay) % 7 IN (5, 6) THEN N'Cuối tuần' ELSE N'Ngày thường' END AS LoaiNgay,
               n.Ngay
        FROM Phong ph CROSS JOIN Khung k CROSS JOIN Ngay n
        JOIN Phim pm ON pm.ThuTu = (ph.ThuTu + k.ThuTu + DATEDIFF(DAY, @HomNay, n.Ngay)) % pm.SoPhim
    )
    INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
    OUTPUT INSERTED.MaSuatChieu, INSERTED.MaPhong INTO @Moi
    SELECT u.MaPhim, u.MaPhong, gia.MaGia, @QuanLy, u.BatDau,
           DATEADD(MINUTE, u.ThoiLuong + @PhutDonDep, u.BatDau),
           DATEADD(MINUTE, -@PhutDongBan, u.BatDau), N'Mở bán'
    FROM UngVien u
    CROSS APPLY (SELECT TOP (1) b.MaGia FROM dbo.BANG_GIA b
                 WHERE b.LoaiPhong = u.LoaiPhong AND b.KhungGio = u.KhungGio AND b.LoaiNgay = u.LoaiNgay
                   AND b.NgayApDung <= u.Ngay AND (b.NgayKetThuc IS NULL OR b.NgayKetThuc >= u.Ngay)
                 ORDER BY b.NgayApDung DESC) gia
    -- Ca phim va don phong phai xong truoc gio dong cua.
    WHERE DATEADD(MINUTE, u.ThoiLuong + @PhutDonDep, u.BatDau) <= DATEADD(MINUTE, @GioDongCua, CAST(u.Ngay AS DATETIME2(0)))
      AND NOT EXISTS (
        SELECT 1 FROM dbo.SUAT_CHIEU s WITH (UPDLOCK, HOLDLOCK)
        WHERE s.MaPhong = u.MaPhong
          AND s.ThoiGianBatDau < DATEADD(MINUTE, u.ThoiLuong + @PhutDonDep, u.BatDau)
          AND s.ThoiGianKetThuc > u.BatDau);

    INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
    SELECT m.MaSuatChieu, g.MaGhe, 0
    FROM @Moi m JOIN dbo.GHE g ON g.MaPhong = m.MaPhong;

    COMMIT TRANSACTION;
    SELECT COUNT(*) AS SoSuatDaThem FROM @Moi;
END;
GO
EXEC quay.sp_BoSungSuatDemoQuay;
GO

/*  Khach hang + the uu dai (TV2/TV3) */
INSERT dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT v.HoTen, v.NgaySinh, v.GioiTinh, v.DienThoai, v.Email, v.TenDangNhap, v.MatKhau, v.TrangThai
FROM (VALUES
 (N'Nguyễn Văn An',   CAST('2004-05-12' AS DATE), N'Nam', '0911000001', 'kh.an01@example.com',   'kh.an01',
  'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Hoạt động'),
 (N'Trần Thị Bình',   CAST('1995-09-20' AS DATE), N'Nữ',  '0911000002', 'kh.binh02@example.com', 'kh.binh02',
  'AQAAAAIAAYagAAAAEJPWEIOCHtLr/GPE276q8YvN0eNYHC9s36Bjjw1kSSp7hd7II2AGPoNS1MKBZ3xM5Q==', N'Hoạt động'),
 (N'Phạm Minh Khoa',  CAST('2003-01-08' AS DATE), N'Nam', '0911000003', 'kh.khoa03@example.com', 'kh.khoa03',
  'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Khóa'),
 (N'Lê Minh Chi',     CAST('2010-03-02' AS DATE), N'Nữ',  '0911000004', 'kh.chi04@example.com',  'kh.chi04',
  'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Hoạt động')
) v (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhau, TrangThai)
WHERE NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG k WHERE k.TenDangNhap = v.TenDangNhap OR k.DienThoai = v.DienThoai);

INSERT dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
SELECT k.MaKhachHang, lt.MaLoaiThe, v.TuNgay, v.DenNgay, v.TrangThai
FROM (VALUES
 ('0911000001', N'Sinh viên',  CAST('2026-01-01' AS DATE), CAST('2027-12-31' AS DATE), N'Còn hiệu lực'),
 ('0911000002', N'Thành viên', CAST('2026-01-01' AS DATE), CAST('2027-12-31' AS DATE), N'Còn hiệu lực'),
 ('0911000002', N'Học sinh',   CAST('2025-01-01' AS DATE), CAST('2025-12-31' AS DATE), N'Hết hạn'),
 ('0911000003', N'Sinh viên',  CAST('2026-01-01' AS DATE), CAST('2027-12-31' AS DATE), N'Còn hiệu lực'),
 ('0911000004', N'Học sinh',   CAST('2026-01-01' AS DATE), CAST('2027-12-31' AS DATE), N'Còn hiệu lực')
) v (DienThoai, TenLoaiThe, TuNgay, DenNgay, TrangThai)
JOIN dbo.KHACH_HANG k ON k.DienThoai = v.DienThoai
JOIN dbo.LOAI_THE lt ON lt.TenLoaiThe = v.TenLoaiThe
WHERE NOT EXISTS (SELECT 1 FROM dbo.THE_UU_DAI t WHERE t.MaKhachHang = k.MaKhachHang AND t.MaLoaiThe = lt.MaLoaiThe);
GO

/* Mon mua kem + ton kho tai TP.HCM (TV4) */
INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia, TrangThai)
SELECT v.Ten, v.Loai, v.Dvt, v.Gia, N'Đang bán'
FROM (VALUES (N'Bắp rang bơ (L)', N'Bắp', N'hộp', 69000), (N'Bắp phô mai (L)', N'Bắp', N'hộp', 79000),
             (N'Pepsi 32oz', N'Nước', N'ly', 39000),       (N'Nước suối', N'Nước', N'chai', 20000)) v (Ten, Loai, Dvt, Gia)
WHERE NOT EXISTS (SELECT 1 FROM dbo.SAN_PHAM s WHERE s.TenSanPham = v.Ten);

INSERT dbo.COMBO (TenCombo, GiaCombo, MoTa, TrangThai)
SELECT v.Ten, v.Gia, v.MoTa, N'Đang bán'
FROM (VALUES (N'Combo Solo', 99000, N'1 bắp rang bơ (L) + 1 Pepsi 32oz'),
             (N'Combo Đôi', 149000, N'1 bắp phô mai (L) + 2 Pepsi 32oz')) v (Ten, Gia, MoTa)
WHERE NOT EXISTS (SELECT 1 FROM dbo.COMBO c WHERE c.TenCombo = v.Ten);

INSERT dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong)
SELECT c.MaCombo, s.MaSanPham, v.SoLuong
FROM (VALUES (N'Combo Solo', N'Bắp rang bơ (L)', 1), (N'Combo Solo', N'Pepsi 32oz', 1),
             (N'Combo Đôi', N'Bắp phô mai (L)', 1), (N'Combo Đôi', N'Pepsi 32oz', 2)) v (Combo, SanPham, SoLuong)
JOIN dbo.COMBO c ON c.TenCombo = v.Combo
JOIN dbo.SAN_PHAM s ON s.TenSanPham = v.SanPham
WHERE NOT EXISTS (SELECT 1 FROM dbo.CHI_TIET_COMBO x WHERE x.MaCombo = c.MaCombo AND x.MaSanPham = s.MaSanPham);

DECLARE @Rap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax TP.HCM');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
DECLARE @Moi TABLE (MaSanPham INT PRIMARY KEY, SoLuong INT);

INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon, MucTonToiThieu)
OUTPUT INSERTED.MaSanPham, INSERTED.SoLuongTon INTO @Moi
SELECT s.MaSanPham, @Rap, 100, 10
FROM dbo.SAN_PHAM s
WHERE s.TenSanPham IN (N'Bắp rang bơ (L)', N'Bắp phô mai (L)', N'Pepsi 32oz', N'Nước suối')
  AND NOT EXISTS (SELECT 1 FROM dbo.TON_KHO k WHERE k.MaSanPham = s.MaSanPham AND k.MaCumRap = @Rap);

INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, MaChiTiet, LoaiBienDong, SoLuong, GhiChu)
SELECT MaSanPham, @Rap, @QuanLy, NULL, N'Nhập đầu kỳ', SoLuong, N'Bản ghi mẫu demo bán vé (TV3)'
FROM @Moi WHERE SoLuong > 0;
GO

PRINT N'quay/mau/02: da nap ban ghi mau ban ve.';
GO

-- Quầy (TV3): BV5 thu QR dùng chung cơ chế chống trùng với cổng (quay.sp_KhoaMaGiaoDich) và
-- chỉ tiếp nhận hoàn trễ (quay.sp_TiepNhanHoanGiaoDichTre) sau khi dọn phiếu thành công.
-- QR: @MaGiaoDich và @SoTienDaThu là kết quả cổng thanh toán giả lập (backend truyền vào), ở đây giả bằng mã CI-*.
-- Tự dựng rạp, nhân viên, suất, món riêng (hậu tố ngẫu nhiên nên chạy lại được) rồi gọi đúng thủ tục thật.
-- Các bước BV5 rollback giao tác (mã khác OK) không bắt được bằng INSERT ... EXEC: in nhãn bước rồi
-- EXEC thẳng, file .test.mjs đọc mã kết quả ngay sau nhãn. Sai ở bước nào thì THROW nêu tên bước.
-- Cuối file in dòng DONG_THOI để file .test.mjs chạy hai giao tác đồng thời.
-- Chỉ chạy trên database thử: dữ liệu được ghi thật.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
DECLARE @Hau VARCHAR(8) = RIGHT(CONCAT('00000000', ABS(CHECKSUM(NEWID())) % 100000000), 8);

/* ===== Dựng dữ liệu ===== */
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', CONCAT(N'CI QR quầy ', @Hau), N'TP.HCM', N'Rạp thử QR quầy');
DECLARE @Rap INT = SCOPE_IDENTITY();

DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản lý', N'CI QR quản lý', '20000101', N'Khác', CONCAT('0781', @Hau), CONCAT('081', LEFT(@Hau, 7)), 8000000, CONCAT('ci.qr.ql', @Hau), @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI QR bán vé', '20000101', N'Khác', CONCAT('0782', @Hau), CONCAT('082', LEFT(@Hau, 7)), 8000000, CONCAT('ci.qr.bv', @Hau), @MatKhau, N'Hoạt động');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.qr.ql', @Hau));
DECLARE @BanVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.qr.bv', @Hau));

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.Ma, @QuanLy, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM (VALUES (@QuanLy), (@BanVe)) nv (Ma)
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


INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (CONCAT(N'Phim CI QR ', @Hau), 100);
DECLARE @Phim INT = SCOPE_IDENTITY();
INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
VALUES (N'IMAX', N'Suất tối', N'Ngày thường', 90000, '20000101');
DECLARE @Gia INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@Rap, N'CI QR 1', N'IMAX');
DECLARE @Phong INT = SCOPE_IDENTITY();
INSERT dbo.GHE (MaPhong, Hang, Cot)
SELECT @Phong, 'A', c.Cot FROM (VALUES (1), (2), (3), (4), (5), (6), (7), (8), (9), (10), (11), (12), (13), (14)) c (Cot);

DECLARE @BatDau DATETIME2(0) = DATEADD(HOUR, 3, @LucNay);
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @QuanLy, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
DECLARE @Suat INT = SCOPE_IDENTITY();
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe) SELECT @Suat, MaGhe, 0 FROM dbo.GHE WHERE MaPhong = @Phong;

INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia) VALUES (CONCAT(N'CI QR bắp ', @Hau), N'Bắp', N'Phần', 50000);
DECLARE @Bap INT = SCOPE_IDENTITY();
INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon) VALUES (@Bap, @Rap, 20);
INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia) VALUES (CONCAT(N'CI QR nước ', @Hau), N'Nước', N'Ly', 30000);
DECLARE @Nuoc INT = SCOPE_IDENTITY();
INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon) VALUES (@Nuoc, @Rap, 10);

DECLARE @Ghe quay.DanhSachMa, @GheDat datve.DanhSachGheDat, @Mon dv.ChiTietLapPhieuDichVu;
DECLARE @KqDv TABLE (MaDonHang INT NULL, MaKetQua VARCHAR(32) NOT NULL);
DECLARE @KqQuay TABLE (MaKetQua VARCHAR(32), MaHoaDon INT, MaThanhToan INT, TongThanhToan DECIMAL(18,2),
                       TienThoi DECIMAL(18,2), ChiTiet NVARCHAR(500), MaGiaoDich VARCHAR(50), KetQuaHoan VARCHAR(32));
DECLARE @KtQr TABLE (MaKetQua VARCHAR(32), MaHoaDon INT, TongThanhToan DECIMAL(18,2), ThoiGianHetHan DATETIME2(0));
DECLARE @Kq VARCHAR(32), @MaTT INT, @Ton INT, @SoDon INT, @SoGhe INT;

/* Phiếu quầy: Q1 (cột 1, có 2 bắp), Q2..Q5 (cột 2..5), Q6..Q11 (cột 9..14); phiếu Online ở cột 6..8 */
DECLARE @Q TABLE (STT INT PRIMARY KEY, Hd INT, Ghe INT);
DECLARE @STT INT = 1;
WHILE @STT <= 11
BEGIN
    DELETE @Ghe;
    INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong AND Cot = CASE WHEN @STT <= 5 THEN @STT ELSE @STT + 3 END;
    EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @Suat, @DanhSachGhe = @Ghe;
    INSERT @Q (STT, Hd, Ghe)
    SELECT @STT, MAX(d.MaHoaDon), (SELECT Ma FROM @Ghe) FROM dbo.DAT_VE d WHERE d.MaNhanVien = @BanVe;
    SET @STT += 1;
END;
DECLARE @Q1 INT = (SELECT Hd FROM @Q WHERE STT = 1), @Q2 INT = (SELECT Hd FROM @Q WHERE STT = 2),
        @Q3 INT = (SELECT Hd FROM @Q WHERE STT = 3), @Q4 INT = (SELECT Hd FROM @Q WHERE STT = 4),
        @Q5 INT = (SELECT Hd FROM @Q WHERE STT = 5), @Q6 INT = (SELECT Hd FROM @Q WHERE STT = 6),
        @Q7 INT = (SELECT Hd FROM @Q WHERE STT = 7), @Q8 INT = (SELECT Hd FROM @Q WHERE STT = 8),
        @Q9 INT = (SELECT Hd FROM @Q WHERE STT = 9), @Q10 INT = (SELECT Hd FROM @Q WHERE STT = 10),
        @Q11 INT = (SELECT Hd FROM @Q WHERE STT = 11);
IF (SELECT COUNT(DISTINCT Hd) FROM @Q) <> 11 THROW 50400, N'Chuẩn bị: không lập được đủ 11 phiếu quầy.', 1;

-- Ví dụ nghiệp vụ: vé 90.000 + bắp nước 100.000 = 190.000.
INSERT @Mon VALUES (@Bap, NULL, 2);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @Q1, @ChiTiet = @Mon;
IF (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @Q1) <> 190000
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 18
    THROW 50401, N'Chuẩn bị: phiếu Q1 phải có tổng 190.000 và trừ 2 bắp khỏi kho.', 1;

/* Phiếu Online: O1, O2 (có 2 bắp, gắn món như luồng Online), O3 (cột 6..8) */
DECLARE @O TABLE (STT INT PRIMARY KEY, Kh INT, Hd INT, Dv INT, Ghe INT);
DECLARE @Kh INT;
SET @STT = 1;
WHILE @STT <= 3
BEGIN
    INSERT dbo.KHACH_HANG (HoTen) VALUES (CONCAT(N'Khách CI QR ', @Hau, N' ', @STT));
    SET @Kh = SCOPE_IDENTITY();
    DELETE @GheDat;
    INSERT @GheDat SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong AND Cot = 5 + @STT;
    EXEC datve.sp_TaoPhieuDat @KenhDat = N'Online', @MaKhachHang = @Kh, @MaSuatChieu = @Suat, @DanhSachGhe = @GheDat;
    INSERT @O (STT, Kh, Hd, Dv, Ghe)
    SELECT @STT, @Kh, d.MaHoaDon, d.MaDatVe, (SELECT MaGhe FROM @GheDat)
    FROM dbo.DAT_VE d WHERE d.MaKhachHang = @Kh AND d.KenhDat = N'Online' AND d.TrangThai = N'Đang giữ chỗ';
    IF @@ROWCOUNT <> 1 THROW 50402, N'Chuẩn bị: không lập được phiếu Online.', 1;

    IF @STT <= 2
    BEGIN
        DELETE @KqDv;
        INSERT @KqDv EXEC dv.sp_TaoDonDichVu @MaCumRap = @Rap, @MaNhanVien = NULL, @MaKhachHang = @Kh, @ChiTiet = @Mon;
        IF (SELECT MaKetQua FROM @KqDv) <> 'OK' THROW 50403, N'Chuẩn bị: không lập được đơn món cho phiếu Online.', 1;
        DECLARE @MaDon INT = (SELECT MaDonHang FROM @KqDv), @MaHdO INT = (SELECT Hd FROM @O WHERE STT = @STT);
        UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon = @MaHdO WHERE MaDonHang = @MaDon;
        UPDATE h SET TongTienGoc = h.TongTienGoc + d.TongTien, TongThanhToan = h.TongThanhToan + d.TongTien
        FROM dbo.HOA_DON h JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon = h.MaHoaDon
        WHERE h.MaHoaDon = @MaHdO AND d.MaDonHang = @MaDon;
    END;
    SET @STT += 1;
END;
DECLARE @O1 INT = (SELECT Hd FROM @O WHERE STT = 1), @O2 INT = (SELECT Hd FROM @O WHERE STT = 2),
        @O3 INT = (SELECT Hd FROM @O WHERE STT = 3);
IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 14
    THROW 50404, N'Chuẩn bị: hai phiếu Online phải trừ thêm 4 bắp.', 1;

DECLARE @MaQ1 VARCHAR(50) = CONCAT('CI-Q1-', @Hau), @MaQ2 VARCHAR(50) = CONCAT('CI-Q2-', @Hau),
        @MaO2 VARCHAR(50) = CONCAT('CI-O2-', @Hau), @MaO3 VARCHAR(50) = CONCAT('CI-O3-', @Hau);
DECLARE @MaQ1Thuong VARCHAR(50) = LOWER(@MaQ1), @MaQ2Thuong VARCHAR(50) = LOWER(@MaQ2);
DECLARE @MaQ3Sai VARCHAR(50) = CONCAT('CI-Q3S-', @Hau), @MaQ2Moi VARCHAR(50) = CONCAT('CI-Q2B-', @Hau),
        @MaQ6 VARCHAR(50) = CONCAT('CI-Q6-', @Hau), @MaQ7 VARCHAR(50) = CONCAT('CI-Q7-', @Hau),
        @MaQ8 VARCHAR(50) = CONCAT('CI-Q8-', @Hau), @MaQ9 VARCHAR(50) = CONCAT('CI-Q9-', @Hau);
DECLARE @Tong DECIMAL(18,2);

/* ===== 4a. Khóa mã giao dịch: chữ thường và chữ HOA là cùng một khóa ===== */
BEGIN TRANSACTION;
EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = '  ci-khoa-thu  ';
IF APPLOCK_MODE('public', N'CineMax.MaGiaoDich:CI-KHOA-THU', 'Transaction') <> 'Exclusive'
BEGIN
    ROLLBACK TRANSACTION;
    THROW 50410, N'4a: khóa mã giao dịch phải đưa mã về chữ HOA (bỏ khoảng trắng hai đầu).', 1;
END;
ROLLBACK TRANSACTION;

/* ===== 4b. QR quầy khi phiếu quá hạn nhưng trả ghế thất bại: chưa ghi hoàn ===== */
UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, quay.fn_BayGio()) WHERE MaHoaDon = @Q1;
UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 2
WHERE MaSuatChieu = @Suat AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 1);   -- giả lập ghế lệch trạng thái
PRINT 'BUOC_4B';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q1, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ1, @SoTienDaThu = 190000;
IF EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaQ1 OR MaHoaDon = @Q1)
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q1)
   OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
                  WHERE d.MaHoaDon = @Q1 AND d.TrangThai = N'Đang giữ chỗ' AND h.TrangThai = N'Chờ thanh toán')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Q1 AND v.TrangThai <> N'Chưa xuất')
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @Q1) <> N'Chờ thanh toán'
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 14
    THROW 50411, N'4b: trả ghế lỗi thì không ghi hoàn, không thu; phiếu, vé, món, kho giữ nguyên.', 1;

/* ===== 4c. Gửi lại cùng mã sau khi ghế đã đúng: BV5 dọn phiếu rồi mới tiếp nhận hoàn ===== */
UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 1
WHERE MaSuatChieu = @Suat AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 1);
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q1, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ1, @SoTienDaThu = 190000;
IF (SELECT MaKetQua FROM @KqQuay) <> 'PHIEU_HET_HAN'
   OR (SELECT ChiTiet FROM @KqQuay) NOT LIKE N'Đã ghi nhận giao dịch ' + @MaQ1 + N'%'
   OR (SELECT KetQuaHoan FROM @KqQuay) <> 'OK' OR (SELECT MaGiaoDich FROM @KqQuay) <> @MaQ1
    THROW 50412, N'4c: dọn xong phải trả PHIEU_HET_HAN và báo đã ghi nhận hoàn.', 1;
DELETE @KqQuay;
IF NOT EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE
               WHERE MaGiaoDich = @MaQ1 AND MaHoaDon = @Q1 AND PhuongThuc = N'QR' AND SoTienDaThu = 190000
                 AND TrangThai = N'Chờ duyệt')
   OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
                  WHERE d.MaHoaDon = @Q1 AND d.TrangThai = N'Hết hạn' AND h.TrangThai = N'Đã hủy')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Q1 AND v.TrangThai <> N'Đã hủy')
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat
       AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 1)) <> 0
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @Q1) <> N'Đã hủy'
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 16
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q1)
    THROW 50413, N'4c: phải dọn phiếu (vé, ghế, món, kho) rồi ghi một yêu cầu Chờ duyệt 190.000.', 1;

/* ===== 4d. Mã đã đưa đi hoàn ===== */
-- Cùng phiếu, cùng mã (cả chữ thường): DA_CHUYEN_HOAN, không tạo thêm yêu cầu.
PRINT 'BUOC_4D1';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q1, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ1, @SoTienDaThu = 190000;
PRINT 'BUOC_4D2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q1, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ1Thuong, @SoTienDaThu = 190000;
-- Phiếu khác còn hạn dùng mã đã đưa đi hoàn: GIAO_DICH_KHONG_KHOP, không thu.
PRINT 'BUOC_4D3';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ1Thuong, @SoTienDaThu = 190000;
IF (SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon = @Q1) <> 1
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon IN (@Q1, @Q2))
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @Q2) <> N'Đang giữ chỗ'
    THROW 50414, N'4d: mã đã đưa đi hoàn không được dùng để thu hay tạo thêm yêu cầu.', 1;

/* ===== 4e. Gửi lại cùng mã sau khi đã thu: trả kết quả cũ, không xuất vé lần nữa ===== */
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ2, @SoTienDaThu = 90000;
SELECT @MaTT = MaThanhToan FROM @KqQuay WHERE MaKetQua = 'OK';
DELETE @KqQuay;
IF @MaTT IS NULL THROW 50415, N'4e: lần đầu thu QR phiếu còn hạn phải OK.', 1;
DECLARE @XuatLanDau DATETIME2(0) = (SELECT MAX(v.ThoiGianXuat) FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
                                    WHERE d.MaHoaDon = @Q2);
PRINT CONCAT('MA_TT_Q2 ', @MaTT);
PRINT 'BUOC_4E1';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ2, @SoTienDaThu = 90000;
PRINT 'BUOC_4E2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ2Thuong, @SoTienDaThu = 90000;
-- Cùng mã cho hóa đơn khác.
PRINT 'BUOC_4E3';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ2Thuong, @SoTienDaThu = 90000;
IF (SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q2) <> 1
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q3)
   OR (SELECT MAX(v.ThoiGianXuat) FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe WHERE d.MaHoaDon = @Q2) <> @XuatLanDau
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @Q3) <> N'Đang giữ chỗ'
    THROW 50416, N'4e: gửi lại không ghi thêm thanh toán, không xuất vé lại; hóa đơn khác không thu được.', 1;

/* ===== 4f. Phiếu Online có món: thu tiền mặt tại quầy ===== */
SET @Tong = (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @O1);
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @O1, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 500000;
IF (SELECT MaKetQua FROM @KqQuay) <> 'OK' OR (SELECT TienThoi FROM @KqQuay) <> 500000 - @Tong
    THROW 50417, N'4f: thu phiếu Online có món phải OK và thối đúng tiền.', 1;
DELETE @KqQuay;
IF @Tong <> 190000
   OR NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @O1 AND SoTien = @Tong AND MaNhanVien = @BanVe
                    AND TrangThai = N'Thành công')
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @O1) <> N'Đã thanh toán'
   OR (SELECT KenhDat FROM dbo.DAT_VE WHERE MaHoaDon = @O1) <> N'Online'
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 16
    THROW 50418, N'4f: phải thu đủ vé + món, chốt đơn món, giữ kênh Online, không đổi kho.', 1;

/* ===== 4g. Phiếu Online có món quá hạn, khách quét QR: dọn (hủy món, hoàn kho) rồi ghi hoàn vé + món ===== */
UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, quay.fn_BayGio()) WHERE MaHoaDon = @O2;
SET @Tong = (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @O2);
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @O2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaO2, @SoTienDaThu = @Tong;
IF (SELECT MaKetQua FROM @KqQuay) <> 'PHIEU_HET_HAN' THROW 50419, N'4g: phiếu Online quá hạn phải trả PHIEU_HET_HAN.', 1;
DELETE @KqQuay;
IF NOT EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE
               WHERE MaGiaoDich = @MaO2 AND MaHoaDon = @O2 AND SoTienDaThu = @Tong AND TrangThai = N'Chờ duyệt')
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @O2) <> N'Đã hủy'
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 18
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @O2) <> N'Hết hạn'
    THROW 50420, N'4g: phải hủy món, hoàn kho, ghi yêu cầu hoàn đúng số tiền vé + món.', 1;

/* ===== 4h. Cổng (F3) và quầy dùng chung một cơ chế chống trùng ===== */
-- Cổng đã ghi nhận mã này cho O3; nhân viên bấm xác nhận QR cùng mã: trả kết quả cũ.
SET @Tong = (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @O3);
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @O3, @PhuongThuc = N'QR', @SoTien = @Tong,
     @MaGiaoDich = @MaO3, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
IF @Kq <> 'OK'
BEGIN
    ROLLBACK TRANSACTION;
    THROW 50421, N'4h: cổng ghi nhận QR cho phiếu Online phải OK.', 1;
END;
COMMIT TRANSACTION;
PRINT CONCAT('MA_TT_O3 ', @MaTT);
PRINT 'BUOC_4H';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @O3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaO3, @SoTienDaThu = @Tong;
IF (SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = @O3) <> 1
    THROW 50422, N'4h: quầy không được ghi thêm thanh toán cho mã cổng đã ghi.', 1;

/* ===== 4i. QR phải có mã giao dịch + số tiền do cổng cấp; SQL không còn tự sinh mã QR-QUAY-<MaHoaDon> ===== */
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR';
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = 'CI-THIEU-TIEN';
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @SoTienDaThu = 90000;
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = 'CI-TIEN-0', @SoTienDaThu = 0;
IF (SELECT COUNT(*) FROM @KqQuay WHERE MaKetQua = 'THANH_TOAN_KHONG_HOP_LE') <> 4
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q3)
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN t JOIN @Q q ON q.Hd = t.MaHoaDon WHERE t.MaGiaoDich LIKE 'QR-QUAY-%')
    THROW 50430, N'4i: QR thiếu mã hoặc số tiền cổng phải THANH_TOAN_KHONG_HOP_LE, không tự sinh mã.', 1;
DELETE @KqQuay;

/* ===== 4j. Số tiền và chống trùng ===== */
-- Cổng báo thu khác tổng hóa đơn: SAI_SO_TIEN, không ghi gì (phiếu giữ nguyên, giao dịch được backend giữ lại).
PRINT 'BUOC_4J1';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ3Sai, @SoTienDaThu = 89000;
-- Cùng mã đã thu cho Q2 nhưng khác số tiền: GIAO_DICH_KHONG_KHOP.
PRINT 'BUOC_4J2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ2, @SoTienDaThu = 12345;
-- Mã giao dịch thứ hai cho hóa đơn đã thu: PHIEU_DA_THANH_TOAN (không có khoản thu thứ hai).
PRINT 'BUOC_4J3';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ2Moi, @SoTienDaThu = 90000;
-- Cùng mã nhưng khác phương thức (cổng ghi Thẻ): GIAO_DICH_KHONG_KHOP.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Q2, @PhuongThuc = N'Thẻ', @SoTien = 90000,
     @MaGiaoDich = @MaQ2Thuong, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
ROLLBACK TRANSACTION;
IF @Kq <> 'GIAO_DICH_KHONG_KHOP'
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q3 OR MaGiaoDich IN (@MaQ3Sai, @MaQ2Moi))
   OR (SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q2) <> 1
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @Q3) <> N'Đang giữ chỗ'
    THROW 50431, N'4j: sai số tiền / trùng mã / mã thứ hai không được ghi thêm thanh toán.', 1;

/* ===== 4k. Kiểm tra trước khi yêu cầu cổng thu (quay.sp_KiemTraTruocThuQr) ===== */
-- Phiếu còn hạn: trả đúng tổng tiền backend sẽ yêu cầu cổng thu.
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q4, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT MaKetQua FROM @KtQr) <> 'OK' OR (SELECT TongThanhToan FROM @KtQr) <> 90000
    THROW 50432, N'4k: phiếu còn hạn phải OK và trả tổng 90.000.', 1;
DELETE @KtQr;
-- Đã thanh toán: không cho thu khoản mới.
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q2, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT MaKetQua FROM @KtQr) <> 'PHIEU_DA_THANH_TOAN' THROW 50433, N'4k: phiếu đã thu phải PHIEU_DA_THANH_TOAN.', 1;
DELETE @KtQr;
-- Hết hạn trước khi bắt đầu thu: dọn phiếu ngay, không thu.
UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, quay.fn_BayGio()) WHERE MaHoaDon = @Q3;
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT MaKetQua FROM @KtQr) <> 'PHIEU_HET_HAN'
   OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
                  WHERE d.MaHoaDon = @Q3 AND d.TrangThai = N'Hết hạn' AND h.TrangThai = N'Đã hủy')
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat
       AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 3)) <> 0
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q3)
   OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon = @Q3)
    THROW 50434, N'4k: hết hạn trước khi thu phải dọn phiếu, không thu, không ghi hoàn.', 1;
DELETE @KtQr;
-- Phiếu đã hủy / hết hạn: không cho thu khoản mới.
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q3, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT MaKetQua FROM @KtQr) <> 'PHIEU_HET_HAN' THROW 50435, N'4k: phiếu đã dọn vẫn phải PHIEU_HET_HAN.', 1;
DELETE @KtQr;

/* ===== 4l. Phiếu không có vé hợp lệ: không được để hóa đơn "Đã thanh toán" mà vé chưa xuất ===== */
UPDATE v SET TrangThai = N'Đã hủy'
FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe WHERE d.MaHoaDon = @Q6;
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q6, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT MaKetQua FROM @KtQr) <> 'PHIEU_KHONG_CO_VE_HOP_LE' THROW 50436, N'4l: kiểm tra trước khi thu phải chặn phiếu không có vé.', 1;
DELETE @KtQr;
PRINT 'BUOC_4L1';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q6, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 500000;
PRINT 'BUOC_4L2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q6, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ6, @SoTienDaThu = 90000;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q6)
   OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
                  WHERE d.MaHoaDon = @Q6 AND d.TrangThai = N'Đang giữ chỗ' AND h.TrangThai = N'Chờ thanh toán')
    THROW 50437, N'4l: phiếu không có vé hợp lệ phải rollback, không ghi thanh toán.', 1;

/* ===== 4m. Cổng đã thu nhưng bán ghế lỗi: rollback toàn bộ; xử lý lại bằng CÙNG mã giao dịch ===== */
UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 0
WHERE MaSuatChieu = @Suat AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 7);   -- ghế lệch: không còn "đang giữ"
PRINT 'BUOC_4M1';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q7, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ7, @SoTienDaThu = 90000;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q7 OR MaGiaoDich = @MaQ7)
   OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
                  WHERE d.MaHoaDon = @Q7 AND d.TrangThai = N'Đang giữ chỗ' AND h.TrangThai = N'Chờ thanh toán')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Q7 AND (v.TrangThai <> N'Chưa xuất' OR v.ThoiGianXuat IS NOT NULL))
    THROW 50438, N'4m: bán ghế lỗi phải rollback THANH_TOAN, HOA_DON, DAT_VE, VE.', 1;
UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 1
WHERE MaSuatChieu = @Suat AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 7);
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q7, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ7, @SoTienDaThu = 90000;
IF (SELECT MaKetQua FROM @KqQuay) <> 'OK'
   OR NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q7 AND MaGiaoDich = @MaQ7 AND SoTien = 90000
                    AND PhuongThuc = N'QR' AND MaNhanVien = @BanVe)
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat
       AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 7)) <> 2
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Q7 AND (v.TrangThai <> N'Đã xuất' OR v.ThoiGianXuat IS NULL))
    THROW 50439, N'4m: xử lý lại cùng mã phải OK, xuất vé, bán ghế.', 1;
SET @MaTT = (SELECT MaThanhToan FROM @KqQuay);
DELETE @KqQuay;
-- Lần trước đã COMMIT nhưng API mất phản hồi: gửi lại trả kết quả cũ.
PRINT CONCAT('MA_TT_Q7 ', @MaTT);
PRINT 'BUOC_4M2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q7, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ7, @SoTienDaThu = 90000;
IF (SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q7) <> 1
    THROW 50440, N'4m: gửi lại sau khi đã commit không được ghi thêm.', 1;

/* ===== 4n. Tổng tiền đổi sau khi backend đọc (thêm món đồng thời) + đơn món sai trạng thái ===== */
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q8, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
DECLARE @TongDocQ8 DECIMAL(18,2) = (SELECT TongThanhToan FROM @KtQr);
DELETE @KtQr;
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @Q8, @ChiTiet = @Mon;   -- +2 bắp
IF @TongDocQ8 <> 90000 OR (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @Q8) <> 190000
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 16
    THROW 50441, N'4n: chuẩn bị tổng tiền đổi 90.000 -> 190.000 sai.', 1;
PRINT 'BUOC_4N1';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q8, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ8, @SoTienDaThu = @TongDocQ8;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q8)
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @Q8) <> N'Chờ thanh toán'
    THROW 50442, N'4n: cổng thu theo tổng cũ phải SAI_SO_TIEN, không ghi nhận.', 1;
-- Đơn món gắn hóa đơn chưa thu lại ở trạng thái "Đã giao": dữ liệu sai, không chốt thanh toán.
UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã giao' WHERE MaHoaDon = @Q8;
INSERT @KtQr EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Q8, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT MaKetQua FROM @KtQr) <> 'DON_MON_KHONG_HOP_LE' THROW 50443, N'4n: kiểm tra trước khi thu phải chặn đơn món sai.', 1;
DELETE @KtQr;
PRINT 'BUOC_4N2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q8, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 500000;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q8)
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @Q8) <> N'Đang giữ chỗ'
    THROW 50444, N'4n: đơn món sai trạng thái phải rollback toàn bộ.', 1;
UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Chờ thanh toán' WHERE MaHoaDon = @Q8;
-- Tiền mặt dư: thu đủ vé + món, thối đúng, chốt đơn món, không trừ kho lần hai.
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q8, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 500000;
IF (SELECT MaKetQua FROM @KqQuay) <> 'OK' OR (SELECT TienThoi FROM @KqQuay) <> 310000
   OR (SELECT MaGiaoDich FROM @KqQuay) IS NOT NULL
   OR NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q8 AND SoTien = 190000 AND MaGiaoDich IS NULL
                    AND PhuongThuc = N'Tiền mặt')
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @Q8) <> N'Đã thanh toán'
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 16
    THROW 50445, N'4n: tiền mặt phải OK, thối 310.000, chốt món, không trừ kho lần hai.', 1;
DELETE @KqQuay;

/* ===== 4o. Đúng thời điểm hết hạn sau khi cổng đã thu, hoàn kho lỗi: chưa ghi hoàn; sửa kho rồi xử lý lại =====
   (Không xóa được dòng TON_KHO vì BIEN_DONG_KHO tham chiếu; giả lập lỗi hoàn kho bằng tràn số khi cộng lại kho.) */
DECLARE @MonNuoc dv.ChiTietLapPhieuDichVu;
INSERT @MonNuoc VALUES (@Nuoc, NULL, 1);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @Q9, @ChiTiet = @MonNuoc;   -- 90.000 + 30.000
IF (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @Q9) <> 120000
    THROW 50446, N'4o: chuẩn bị tổng Q9 phải 120.000.', 1;
UPDATE dbo.TON_KHO SET SoLuongTon = 2147483647 WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap;   -- cộng thêm sẽ tràn INT
UPDATE dbo.DAT_VE SET ThoiGianHetHan = quay.fn_BayGio() WHERE MaHoaDon = @Q9;   -- đúng thời điểm hết hạn
DECLARE @LoiHoanKho INT = NULL;
BEGIN TRY
    EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q9, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
         @PhuongThuc = N'QR', @MaGiaoDich = @MaQ9, @SoTienDaThu = 120000;
END TRY
BEGIN CATCH
    SET @LoiHoanKho = ERROR_NUMBER();
END CATCH;
PRINT CONCAT('LOI_HOAN_KHO ', @LoiHoanKho);
IF @LoiHoanKho IS NULL OR @@TRANCOUNT <> 0
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap) <> 2147483647
   OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaQ9 OR MaHoaDon = @Q9)
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q9)
   OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
                  WHERE d.MaHoaDon = @Q9 AND d.TrangThai = N'Đang giữ chỗ' AND h.TrangThai = N'Chờ thanh toán')
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @Q9) <> N'Chờ thanh toán'
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat
       AND MaGhe = (SELECT Ghe FROM @Q WHERE STT = 9)) <> 1
    THROW 50447, N'4o: hoàn kho lỗi phải rollback việc dọn phiếu và chưa ghi hoàn.', 1;
UPDATE dbo.TON_KHO SET SoLuongTon = 9 WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap;
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q9, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ9, @SoTienDaThu = 120000;
IF (SELECT MaKetQua FROM @KqQuay) <> 'PHIEU_HET_HAN' OR (SELECT KetQuaHoan FROM @KqQuay) <> 'OK'
   OR NOT EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaQ9 AND MaHoaDon = @Q9
                    AND SoTienDaThu = 120000 AND TrangThai = N'Chờ duyệt')
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap) <> 10
   OR (SELECT TrangThai FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @Q9) <> N'Đã hủy'
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @Q9) <> N'Hết hạn'
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Q9 AND v.TrangThai <> N'Đã hủy')
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Q9 OR MaGiaoDich = @MaQ9)
    THROW 50448, N'4o: xử lý lại phải dọn xong (hoàn kho 1 lần) rồi ghi Chờ duyệt đúng 120.000 (vé + món).', 1;
DELETE @KqQuay;
PRINT 'BUOC_4O2';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Q9, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @MaQ9, @SoTienDaThu = 120000;
IF (SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon = @Q9) <> 1
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap) <> 10
    THROW 50449, N'4o: gửi lại không tạo thêm yêu cầu, không hoàn kho lần hai.', 1;

/* ===== Dữ liệu cho hai giao tác đồng thời (file .test.mjs) ===== */
PRINT CONCAT('DONG_THOI ', @Q4, ' ', @Q5, ' ', @BanVe, ' ', @Rap, ' ', @Hau, ' ', @Q10, ' ', @Q11);
PRINT 'THANH_TOAN_QR_QUAY_OK';

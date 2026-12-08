-- Quầy (TV3): hủy suất / chuyển phòng có món kèm và xác nhận hoàn tiền.
-- Tự dựng rạp, nhân viên, suất riêng rồi gọi đúng thủ tục thật. Sai ở bước nào thì THROW nêu tên bước.
-- Chỉ chạy trên database thử: dữ liệu được ghi thật.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
INSERT dbo.CUM_RAP (TenCumRap, ThanhPho, DiaChi) VALUES (N'CineMax CI Quầy', N'TP.HCM', N'Rạp thử quầy vé');
DECLARE @Rap INT = SCOPE_IDENTITY();

DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản lý', N'CI quản lý quầy', '20000101', N'Khác', '079000009031', '0900009031', 8000000, 'ci.quay.ql', @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI bán vé quầy', '20000101', N'Khác', '079000009032', '0900009032', 8000000, 'ci.quay.bv', @MatKhau, N'Hoạt động');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.quay.ql');
DECLARE @BanVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.quay.bv');

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.Ma, @QuanLy, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM (VALUES (@QuanLy), (@BanVe)) nv (Ma)
CROSS JOIN dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (N'Phim CI quầy', 100);
DECLARE @Phim INT = SCOPE_IDENTITY();
INSERT dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
VALUES (N'IMAX', N'Suất tối', N'Ngày thường', 90000, '20000101');
DECLARE @Gia INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@Rap, N'CI Quầy 1', N'IMAX');
DECLARE @Phong1 INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@Rap, N'CI Quầy 2', N'IMAX');
DECLARE @Phong2 INT = SCOPE_IDENTITY();
INSERT dbo.GHE (MaPhong, Hang, Cot)
SELECT p.Ma, 'A', c.Cot FROM (VALUES (@Phong1), (@Phong2)) p (Ma) CROSS JOIN (VALUES (1), (2), (3), (4)) c (Cot);

-- Ba suất cùng phòng 1: hủy suất, chuyển phòng, hủy vé lẻ.
DECLARE @Suat TABLE (STT INT PRIMARY KEY, Ma INT);
DECLARE @STT INT = 1, @BatDau DATETIME2(0);
WHILE @STT <= 3
BEGIN
    SET @BatDau = DATEADD(HOUR, 3 * @STT, @LucNay);
    INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
    VALUES (@Phim, @Phong1, @Gia, @QuanLy, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
    INSERT @Suat VALUES (@STT, SCOPE_IDENTITY());
    SET @STT += 1;
END;
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
SELECT s.Ma, g.MaGhe, 0 FROM @Suat s CROSS JOIN dbo.GHE g WHERE g.MaPhong = @Phong1;

DECLARE @SuatHuy INT = (SELECT Ma FROM @Suat WHERE STT = 1);
DECLARE @SuatChuyen INT = (SELECT Ma FROM @Suat WHERE STT = 2);
DECLARE @SuatHoan INT = (SELECT Ma FROM @Suat WHERE STT = 3);

INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia) VALUES (N'CI Quầy bắp', N'Bắp', N'Phần', 50000);
DECLARE @Bap INT = SCOPE_IDENTITY();
INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon) VALUES (@Bap, @Rap, 20);

DECLARE @Ghe quay.DanhSachMa, @Mon dv.ChiTietLapPhieuDichVu;
DECLARE @HdChuaThu INT, @HdDaThu INT, @HdChuyen INT, @HdHoan INT;

/* ===== 1. Hủy suất: một phiếu chưa thu (3 bắp), một phiếu đã thu (2 bắp) ===== */
INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot = 1;
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @DanhSachGhe = @Ghe;
SET @HdChuaThu = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
INSERT @Mon VALUES (@Bap, NULL, 3);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @HdChuaThu, @ChiTiet = @Mon;

DELETE @Ghe; INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot = 2;
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @DanhSachGhe = @Ghe;
SET @HdDaThu = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
DELETE @Mon; INSERT @Mon VALUES (@Bap, NULL, 2);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @HdDaThu, @ChiTiet = @Mon;
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @HdDaThu, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 15
    THROW 50001, N'1a: tồn trước khi hủy suất phải là 15.', 1;

EXEC rap.sp_HuySuat @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @LyDo = N'CI mất điện';

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 18
    THROW 50002, N'1b: hủy suất phải hoàn đúng 3 bắp của phiếu chưa thu.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.HOA_DON h JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon = h.MaHoaDon
               JOIN dbo.DAT_VE d ON d.MaHoaDon = h.MaHoaDon
               WHERE h.MaHoaDon = @HdChuaThu AND h.TrangThai = N'Đã hủy' AND m.TrangThai = N'Đã hủy' AND d.TrangThai = N'Đã hủy')
    THROW 50003, N'1c: phiếu chưa thu phải hủy cả hóa đơn, phiếu món và phiếu đặt.', 1;
IF EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
           WHERE d.MaHoaDon = @HdChuaThu AND v.TrangThai <> N'Đã hủy')
    THROW 50012, N'Ve chua thu phai duoc huy.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.HOA_DON h JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon = h.MaHoaDon
               WHERE h.MaHoaDon = @HdDaThu AND h.TrangThai = N'Đã thanh toán' AND m.TrangThai = N'Đã thanh toán')
    THROW 50004, N'1d: hóa đơn và món đã thu phải giữ nguyên.', 1;
IF (SELECT COUNT(*) FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe WHERE v.MaSuatChieu = @SuatHuy) <> 1
   OR NOT EXISTS (SELECT 1 FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
                  WHERE d.MaHoaDon = @HdDaThu AND v.TrangThai = N'Chờ hoàn tiền/Đổi suất' AND ht.LoaiHuy = N'Hủy suất (sự cố)' AND ht.TienPhat = 0
                    AND ht.TienHoan = v.TienThucTra AND ht.TrangThai = N'Chờ hoàn tiền')
    THROW 50005, N'1e: chỉ vé đã thu có yêu cầu hoàn đủ tiền, không phạt.', 1;

-- Chạy lại mọi đường có thể hủy: tồn chỉ được cộng một lần.
EXEC rap.sp_HuySuat @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @LyDo = N'CI bấm lại';
EXEC quay.sp_HuyPhieuChuaThanhToan @MaHoaDon = @HdChuaThu, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
EXEC quay.sp_TuHuyPhieuQuaHan;
BEGIN TRANSACTION;
EXEC quay.sp_XuLyHuySuat @MaSuatChieu = @SuatHuy, @MaNhanVien = @QuanLy;
COMMIT TRANSACTION;

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 18
   OR (SELECT SUM(SoLuong) FROM dbo.BIEN_DONG_KHO WHERE MaSanPham = @Bap AND LoaiBienDong = N'Hoàn trả') <> 3
   OR (SELECT COUNT(*) FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe WHERE v.MaSuatChieu = @SuatHuy) <> 1
    THROW 50006, N'1f: chạy lại không được cộng tồn hay ghi hoàn tiền lần hai.', 1;

/* ===== 2. Chuyển phòng cũng đi qua cùng xử lý ===== */
DELETE @Ghe; INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot = 1;
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatChuyen, @DanhSachGhe = @Ghe;
SET @HdChuyen = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
DELETE @Mon; INSERT @Mon VALUES (@Bap, NULL, 4);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @HdChuyen, @ChiTiet = @Mon;

EXEC rap.sp_ChuyenPhong @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatChuyen,
     @MaPhongMoi = @Phong2, @LyDo = N'CI hỏng máy chiếu';

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 18
   OR NOT EXISTS (SELECT 1 FROM dbo.HOA_DON WHERE MaHoaDon = @HdChuyen AND TrangThai = N'Đã hủy')
    THROW 50007, N'2: chuyển phòng phải hủy hóa đơn chưa thu và hoàn đủ bắp.', 1;

/* ===== 3. Khoản hoàn mới xuất hiện giữa lúc mở phiếu và lúc xác nhận ===== */
DELETE @Ghe; INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot IN (3, 4);
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatHoan, @DanhSachGhe = @Ghe;
SET @HdHoan = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @HdHoan, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;

DECLARE @Ve TABLE (STT INT IDENTITY PRIMARY KEY, MaVe INT);
INSERT @Ve (MaVe) SELECT v.MaVe FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe WHERE d.MaHoaDon = @HdHoan ORDER BY v.MaVe;

DECLARE @HuyVe quay.DanhSachMa, @KhoanA quay.DanhSachMa, @KhoanB quay.DanhSachMa, @CaHai quay.DanhSachMa;
INSERT @HuyVe SELECT MaVe FROM @Ve WHERE STT = 1;
EXEC quay.sp_HuyVeTaiQuay @MaHoaDon = @HdHoan, @DanhSachVe = @HuyVe, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
-- Quầy 1 mở phiếu: chỉ thấy khoản A.
INSERT @KhoanA SELECT ht.MaHoanTien FROM dbo.HOAN_TIEN ht JOIN @Ve v ON v.MaVe = ht.MaVe WHERE v.STT = 1;
DECLARE @TienA DECIMAL(18,2) = (SELECT TienHoan FROM dbo.HOAN_TIEN WHERE MaHoanTien = (SELECT Ma FROM @KhoanA));
-- Quầy 2 hủy thêm vé B.
DELETE @HuyVe; INSERT @HuyVe SELECT MaVe FROM @Ve WHERE STT = 2;
EXEC quay.sp_HuyVeTaiQuay @MaHoaDon = @HdHoan, @DanhSachVe = @HuyVe, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
INSERT @KhoanB SELECT ht.MaHoanTien FROM dbo.HOAN_TIEN ht JOIN @Ve v ON v.MaVe = ht.MaVe WHERE v.STT = 2;
DECLARE @TienB DECIMAL(18,2) = (SELECT TienHoan FROM dbo.HOAN_TIEN WHERE MaHoanTien = (SELECT Ma FROM @KhoanB));

DECLARE @Kq TABLE (MaKetQua VARCHAR(32), SoDong INT, TongTien DECIMAL(18,2));
INSERT @Kq EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdHoan, @DanhSachHoanTien = @KhoanA,
     @TongTienDaDoiChieu = @TienA, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF NOT EXISTS (SELECT 1 FROM @Kq WHERE MaKetQua = 'OK' AND SoDong = 1 AND TongTien = @TienA)
   OR NOT EXISTS (SELECT 1 FROM dbo.HOAN_TIEN WHERE MaHoanTien = (SELECT Ma FROM @KhoanB) AND TrangThai = N'Chờ hoàn tiền')
    THROW 50008, N'3a: chỉ khoản A được xác nhận, khoản B vẫn chờ hoàn.', 1;

-- Bấm lại khoản đã hoàn.
DELETE @Kq;
INSERT @Kq EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdHoan, @DanhSachHoanTien = @KhoanA,
     @TongTienDaDoiChieu = @TienA, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF NOT EXISTS (SELECT 1 FROM @Kq WHERE MaKetQua = 'OK' AND SoDong = 0)
    THROW 50009, N'3b: bấm lại phải trả OK, 0 dòng.', 1;

-- Danh sách có khoản quầy khác đã hoàn, và tổng tiền lệch: đều từ chối, không ghi gì.
INSERT @CaHai SELECT Ma FROM @KhoanA UNION ALL SELECT Ma FROM @KhoanB;
DECLARE @TongAB DECIMAL(18,2) = @TienA + @TienB;
DELETE @Kq;
INSERT @Kq EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdHoan, @DanhSachHoanTien = @CaHai,
     @TongTienDaDoiChieu = @TongAB, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
INSERT @Kq EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdHoan, @DanhSachHoanTien = @KhoanB,
     @TongTienDaDoiChieu = @TongAB, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
INSERT @Kq EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdDaThu, @DanhSachHoanTien = @KhoanB,
     @TongTienDaDoiChieu = @TienB, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF (SELECT COUNT(*) FROM @Kq WHERE MaKetQua = 'KHOAN_HOAN_DA_THAY_DOI' AND SoDong = 0) <> 3
   OR NOT EXISTS (SELECT 1 FROM dbo.HOAN_TIEN WHERE MaHoanTien = (SELECT Ma FROM @KhoanB) AND TrangThai = N'Chờ hoàn tiền')
    THROW 50010, N'3c: khoản đã đổi, sai tổng hoặc sai hóa đơn phải bị từ chối.', 1;

DELETE @Kq;
INSERT @Kq EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdHoan, @DanhSachHoanTien = @KhoanB,
     @TongTienDaDoiChieu = @TienB, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
IF NOT EXISTS (SELECT 1 FROM @Kq WHERE MaKetQua = 'OK' AND SoDong = 1 AND TongTien = @TienB)
    THROW 50011, N'3d: khoản B xác nhận được với đúng số tiền.', 1;

PRINT 'QUAY_OK';

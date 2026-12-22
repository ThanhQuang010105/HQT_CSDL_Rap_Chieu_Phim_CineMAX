-- Quầy (TV3): hủy suất / chuyển phòng có món kèm và xác nhận hoàn tiền.
-- Tự dựng rạp, nhân viên, suất riêng rồi gọi đúng thủ tục thật. Sai ở bước nào thì THROW nêu tên bước.
-- Chỉ chạy trên database thử: dữ liệu được ghi thật.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax CI Quầy', N'TP.HCM', N'Rạp thử quầy vé');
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

-- Quản lý thử nghiệm được phân công vào cụm rạp của ca, như hồ sơ vận hành thật.
UPDATE n SET MaCumRapQuanLy=q.MaCumRap
FROM dbo.NHAN_VIEN n JOIN (
    SELECT MaNhanVien,MIN(MaCumRap) MaCumRap FROM dbo.PHAN_CONG_CA
    WHERE TrangThai<>N'Hủy' GROUP BY MaNhanVien HAVING COUNT(DISTINCT MaCumRap)=1
) q ON q.MaNhanVien=n.MaNhanVien
WHERE n.LoaiNV=N'Quản lý' AND n.MaCumRapQuanLy IS NULL;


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
DECLARE @HdChuaThu INT, @HdDaThu INT, @HdDaGiao INT, @HdChuyen INT, @HdHoan INT;

/* ===== 1. Hủy suất: phiếu chưa thu (3 bắp), đã thu chưa giao (2 bắp), đã thu đã giao (1 bắp) ===== */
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

DELETE @Ghe; INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot = 3;
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @DanhSachGhe = @Ghe;
SET @HdDaGiao = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
DELETE @Mon; INSERT @Mon VALUES (@Bap, NULL, 1);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @HdDaGiao, @ChiTiet = @Mon;
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @HdDaGiao, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
EXEC dv.sp_XuLyGiaoMon @MaHoaDon = @HdDaGiao, @MaCumRap = @Rap, @XacNhan = 1;
DECLARE @LucGiaoTruocHuy DATETIME2(7) =
    (SELECT ThoiDiemGiao FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @HdDaGiao AND TrangThai = N'Đã giao');

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 14
   OR @LucGiaoTruocHuy IS NULL
    THROW 50001, N'1a: trước khi hủy suất tồn phải là 14 và phiếu thứ ba đã giao.', 1;

EXEC rap.sp_HuySuat @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @LyDo = N'CI mất điện';

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 17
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
IF NOT EXISTS (SELECT 1 FROM dbo.HOA_DON h JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon = h.MaHoaDon
               WHERE h.MaHoaDon = @HdDaGiao AND h.TrangThai = N'Đã thanh toán' AND m.TrangThai = N'Đã giao'
                 AND m.ThoiDiemGiao = @LucGiaoTruocHuy)
    THROW 50013, N'1d: món đã giao phải giữ nguyên trạng thái Đã giao.', 1;
-- Mỗi hóa đơn đã thu: 90.000 tiền vé, không hoàn tiền món.
IF (SELECT COUNT(*) FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe WHERE v.MaSuatChieu = @SuatHuy) <> 2
   OR (SELECT SUM(ht.TienHoan) FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe WHERE v.MaSuatChieu = @SuatHuy) <> 180000
   OR NOT EXISTS (SELECT 1 FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
                  WHERE d.MaHoaDon = @HdDaGiao AND ht.TienPhat = 0 AND ht.TienHoan = v.TienThucTra)
   OR NOT EXISTS (SELECT 1 FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
                  WHERE d.MaHoaDon = @HdDaThu AND v.TrangThai = N'Chờ hoàn tiền/Đổi suất' AND ht.LoaiHuy = N'Hủy suất (sự cố)' AND ht.TienPhat = 0
                    AND ht.TienHoan = v.TienThucTra AND ht.TrangThai = N'Chờ hoàn tiền')
    THROW 50005, N'1e: chỉ vé đã thu có yêu cầu hoàn đủ tiền vé, không phạt.', 1;

-- Chạy lại mọi đường có thể hủy: tồn chỉ được cộng một lần.
EXEC rap.sp_HuySuat @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatHuy, @LyDo = N'CI bấm lại';
EXEC quay.sp_HuyPhieuChuaThanhToan @MaHoaDon = @HdChuaThu, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
EXEC quay.sp_TuHuyPhieuQuaHan;
BEGIN TRANSACTION;
EXEC quay.sp_XuLyHuySuat @MaSuatChieu = @SuatHuy, @MaNhanVien = @QuanLy;
COMMIT TRANSACTION;

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 17
   OR (SELECT SUM(SoLuong) FROM dbo.BIEN_DONG_KHO WHERE MaSanPham = @Bap AND LoaiBienDong = N'Hoàn trả') <> 3
   OR (SELECT COUNT(*) FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe WHERE v.MaSuatChieu = @SuatHuy) <> 2
   OR (SELECT COUNT(*) FROM dbo.DON_HANG_DICH_VU WHERE (MaHoaDon = @HdDaThu AND TrangThai = N'Đã thanh toán')
                                                    OR (MaHoaDon = @HdDaGiao AND TrangThai = N'Đã giao')) <> 2
    THROW 50006, N'1f: chạy lại không được cộng tồn, ghi hoàn tiền lần hai hay đổi phiếu món.', 1;

-- Khách nhận lại tiền vé xong vẫn dùng mã hóa đơn cũ nhận món tại đúng rạp.
DECLARE @KhoanSuCo quay.DanhSachMa;
DECLARE @KqSuCo TABLE (MaKetQua VARCHAR(32), SoDong INT, TongTien DECIMAL(18,2));
INSERT @KhoanSuCo SELECT ht.MaHoanTien FROM dbo.HOAN_TIEN ht JOIN dbo.VE v ON v.MaVe = ht.MaVe
    JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe WHERE d.MaHoaDon = @HdDaThu;
INSERT @KqSuCo EXEC quay.sp_XacNhanDaHoanTien @MaHoaDon = @HdDaThu, @DanhSachHoanTien = @KhoanSuCo,
     @TongTienDaDoiChieu = 90000, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
EXEC dv.sp_XuLyGiaoMon @MaHoaDon = @HdDaThu, @MaCumRap = @Rap, @XacNhan = 1;

IF NOT EXISTS (SELECT 1 FROM @KqSuCo WHERE MaKetQua = 'OK' AND SoDong = 1 AND TongTien = 90000)
   OR NOT EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @HdDaThu AND TrangThai = N'Đã giao' AND ThoiDiemGiao IS NOT NULL)
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 17
    THROW 50014, N'1g: sau khi hoàn tiền vé, khách phải nhận được món bằng hóa đơn cũ, tồn không đổi.', 1;

-- Bấm giao lần hai trên cùng mã: giữ nguyên thời điểm giao và tồn.
DECLARE @LucGiaoLanDau DATETIME2(0) = (SELECT ThoiDiemGiao FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @HdDaThu);
WAITFOR DELAY '00:00:01.100';   -- ThoiDiemGiao chỉ lưu tới giây: phải qua giây khác mới lộ việc ghi đè.
EXEC dv.sp_XuLyGiaoMon @MaHoaDon = @HdDaThu, @MaCumRap = @Rap, @XacNhan = 1;

IF NOT EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU
               WHERE MaHoaDon = @HdDaThu AND TrangThai = N'Đã giao' AND ThoiDiemGiao = @LucGiaoLanDau)
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 17
    THROW 50015, N'1h: giao lần hai không được đổi thời điểm giao hay tồn kho.', 1;

/* ===== 2. Chuyển phòng cũng đi qua cùng xử lý ===== */
DELETE @Ghe; INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot = 1;
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatChuyen, @DanhSachGhe = @Ghe;
SET @HdChuyen = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
DELETE @Mon; INSERT @Mon VALUES (@Bap, NULL, 4);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @HdChuyen, @ChiTiet = @Mon;

EXEC rap.sp_ChuyenPhong @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatChuyen,
     @MaPhongMoi = @Phong2, @LyDo = N'CI hỏng máy chiếu';

IF (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> 17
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

/* ===== 4. Hủy suất khi chưa hoàn được kho món của phiếu chưa thu: báo lỗi, rollback cả giao tác ===== */
-- Đơn món "Đã giao" gắn với hóa đơn chưa thu (dữ liệu sai): quay.sp_HuyDonMonKemVe từ chối hoàn kho.
-- (Thiếu dòng TON_KHO không dựng được vì FK_BDK_TON_KHO; cùng nhánh báo lỗi @BaoLoiHoanKho = 1.)
SET @BatDau = DATEADD(HOUR, 12, @LucNay);
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong1, @Gia, @QuanLy, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
DECLARE @SuatLech INT = SCOPE_IDENTITY();
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
SELECT @SuatLech, MaGhe, 0 FROM dbo.GHE WHERE MaPhong = @Phong1;

DELETE @Ghe; INSERT @Ghe SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong1 AND Cot = 1;
EXEC quay.sp_LapPhieuTaiQuay @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaSuatChieu = @SuatLech, @DanhSachGhe = @Ghe;
DECLARE @HdLech INT = (SELECT MAX(MaHoaDon) FROM dbo.DAT_VE WHERE MaNhanVien = @BanVe);
DELETE @Mon; INSERT @Mon VALUES (@Bap, NULL, 2);
EXEC quay.sp_ThemMonKemVe @MaNhanVien = @BanVe, @MaCumRap = @Rap, @MaHoaDon = @HdLech, @ChiTiet = @Mon;
UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã giao' WHERE MaHoaDon = @HdLech;
DECLARE @TonLech INT = (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap);

-- 4a. BV6 / BV7 (sp_XuLyHuyPhieu): không hủy phiếu khi đơn món sai trạng thái.
DECLARE @KqHuyLech VARCHAR(32);
EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @HdLech, @MaNhanVien = @BanVe, @LyDo = N'Đã hủy', @MaKetQua = @KqHuyLech OUTPUT;
IF @KqHuyLech <> 'DON_MON_KHONG_HOP_LE'
   OR NOT EXISTS (SELECT 1 FROM dbo.HOA_DON h JOIN dbo.DAT_VE d ON d.MaHoaDon = h.MaHoaDon
                  WHERE h.MaHoaDon = @HdLech AND h.TrangThai = N'Chờ thanh toán' AND d.TrangThai = N'Đang giữ chỗ')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @HdLech AND v.TrangThai <> N'Chưa xuất')
   OR EXISTS (SELECT 1 FROM dbo.TRANG_THAI_GHE t JOIN @Ghe g ON g.Ma = t.MaGhe
              WHERE t.MaSuatChieu = @SuatLech AND t.TrangThaiGhe <> 1)
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> @TonLech
    THROW 50016, N'4a: hủy phiếu có đơn món sai trạng thái phải trả DON_MON_KHONG_HOP_LE và giữ nguyên phiếu, vé, ghế, tồn.', 1;

-- 4b. Hủy suất: quay.sp_XuLyHuySuat báo lỗi 51010, rap.sp_HuySuat rollback toàn bộ.
DECLARE @LoiHuySuat INT = NULL;
BEGIN TRY
    EXEC rap.sp_HuySuat @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatLech, @LyDo = N'CI hoàn kho lỗi';
END TRY
BEGIN CATCH
    SET @LoiHuySuat = ERROR_NUMBER();
END CATCH;
IF @@TRANCOUNT <> 0 ROLLBACK TRANSACTION;
IF ISNULL(@LoiHuySuat, 0) <> 51010
   OR NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaSuatChieu = @SuatLech AND TrangThai = N'Mở bán')
   OR NOT EXISTS (SELECT 1 FROM dbo.HOA_DON WHERE MaHoaDon = @HdLech AND TrangThai = N'Chờ thanh toán')
   OR NOT EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @HdLech AND TrangThai = N'Đã giao')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @HdLech AND v.TrangThai <> N'Chưa xuất')
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> @TonLech
   OR EXISTS (SELECT 1 FROM dbo.LICH_SU_SUAT_CHIEU WHERE MaSuatChieu = @SuatLech)
    THROW 50017, N'4b: hủy suất khi chưa hoàn được kho phải báo lỗi 51010 và không đổi suất, hóa đơn, vé, tồn.', 1;

-- 4c. Sửa dữ liệu món rồi hủy lại: hủy suất thành công, hoàn đúng 2 bắp một lần.
UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Chờ thanh toán' WHERE MaHoaDon = @HdLech;
EXEC rap.sp_HuySuat @MaNhanVien = @QuanLy, @MaCumRap = @Rap, @MaSuatChieu = @SuatLech, @LyDo = N'CI hủy lại';
IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaSuatChieu = @SuatLech AND TrangThai = N'Đã hủy')
   OR NOT EXISTS (SELECT 1 FROM dbo.HOA_DON h JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon = h.MaHoaDon
                  WHERE h.MaHoaDon = @HdLech AND h.TrangThai = N'Đã hủy' AND m.TrangThai = N'Đã hủy')
   OR (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap) <> @TonLech + 2
    THROW 50018, N'4c: sau khi sửa đơn món, hủy suất phải hủy hóa đơn và hoàn đúng 2 bắp.', 1;

PRINT 'QUAY_OK';

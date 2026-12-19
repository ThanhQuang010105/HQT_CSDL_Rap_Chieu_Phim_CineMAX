-- Quầy (TV3): quay.sp_GhiNhanThanhToan, quay.sp_TiepNhanHoanGiaoDichTre và BV5 thu phiếu Online tại quầy.
-- Tự dựng rạp, nhân viên, suất, khách riêng (hậu tố ngẫu nhiên nên chạy lại được) rồi gọi đúng thủ tục thật.
-- Sai ở bước nào thì THROW nêu tên bước. Chỉ chạy trên database thử: dữ liệu được ghi thật.
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
DECLARE @Hau VARCHAR(8) = RIGHT(CONCAT('00000000', ABS(CHECKSUM(NEWID())) % 100000000), 8);

/* ===== Dựng dữ liệu ===== */
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', CONCAT(N'CI TT cổng 1 ', @Hau), N'TP.HCM', N'Rạp thử thanh toán');
DECLARE @Rap INT = SCOPE_IDENTITY();
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', CONCAT(N'CI TT cổng 2 ', @Hau), N'TP.HCM', N'Rạp thử thanh toán');
DECLARE @Rap2 INT = SCOPE_IDENTITY();

DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản lý', N'CI TT quản lý', '20000101', N'Khác', CONCAT('0791', @Hau), CONCAT('091', LEFT(@Hau, 7)), 8000000, CONCAT('ci.tt.ql', @Hau), @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI TT bán vé', '20000101', N'Khác', CONCAT('0792', @Hau), CONCAT('092', LEFT(@Hau, 7)), 8000000, CONCAT('ci.tt.bv', @Hau), @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI TT ngoài ca', '20000101', N'Khác', CONCAT('0793', @Hau), CONCAT('093', LEFT(@Hau, 7)), 8000000, CONCAT('ci.tt.nc', @Hau), @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI TT bán vé rạp 2', '20000101', N'Khác', CONCAT('0794', @Hau), CONCAT('094', LEFT(@Hau, 7)), 8000000, CONCAT('ci.tt.b2', @Hau), @MatKhau, N'Hoạt động');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.tt.ql', @Hau));
DECLARE @BanVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.tt.bv', @Hau));
DECLARE @NgoaiCa INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.tt.nc', @Hau));
DECLARE @BanVeRap2 INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.tt.b2', @Hau));

-- Mỗi rạp một nhân viên bán vé đang trực; nhân viên "ngoài ca" không có ca nào.
INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.Ma, @QuanLy, nv.Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM (VALUES (@QuanLy, @Rap), (@BanVe, @Rap), (@BanVeRap2, @Rap2)) nv (Ma, Rap)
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


DECLARE @Gia INT, @LoaiPhong NVARCHAR(20);
SELECT TOP (1) @Gia = MaGia, @LoaiPhong = LoaiPhong FROM dbo.BANG_GIA ORDER BY MaGia;
INSERT dbo.PHIM (TenPhim, ThoiLuong) VALUES (CONCAT(N'Phim CI TT ', @Hau), 100);
DECLARE @Phim INT = SCOPE_IDENTITY();
INSERT dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong) VALUES (@Rap, N'CI TT 1', @LoaiPhong);
DECLARE @Phong INT = SCOPE_IDENTITY();
INSERT dbo.GHE (MaPhong, Hang, Cot) SELECT @Phong, 'A', c.Cot FROM (VALUES (1), (2), (3), (4), (5), (6), (7), (8), (9)) c (Cot);

DECLARE @BatDau DATETIME2(0) = DATEADD(HOUR, 3, @LucNay);
INSERT dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
VALUES (@Phim, @Phong, @Gia, @QuanLy, @BatDau, DATEADD(MINUTE, 115, @BatDau), DATEADD(MINUTE, -15, @BatDau));
DECLARE @Suat INT = SCOPE_IDENTITY();
INSERT dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe) SELECT @Suat, MaGhe, 0 FROM dbo.GHE WHERE MaPhong = @Phong;

/* Chín phiếu Online, mỗi phiếu một khách, một ghế (cột = STT). */
DECLARE @P TABLE (STT INT PRIMARY KEY, Kh INT, Hd INT, Dv INT, Ghe INT, Tong DECIMAL(18,2));
DECLARE @STT INT = 1, @Kh INT, @GheDat datve.DanhSachGheDat;
WHILE @STT <= 9
BEGIN
    INSERT dbo.KHACH_HANG (HoTen) VALUES (CONCAT(N'Khách CI TT ', @Hau, N' ', @STT));
    SET @Kh = SCOPE_IDENTITY();
    DELETE @GheDat;
    INSERT @GheDat SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @Phong AND Cot = @STT;
    EXEC datve.sp_TaoPhieuDat @KenhDat = N'Online', @MaKhachHang = @Kh, @MaSuatChieu = @Suat, @DanhSachGhe = @GheDat;
    INSERT @P (STT, Kh, Hd, Dv, Ghe, Tong)
    SELECT @STT, @Kh, d.MaHoaDon, d.MaDatVe, (SELECT MaGhe FROM @GheDat), h.TongThanhToan
    FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    WHERE d.MaKhachHang = @Kh AND d.KenhDat = N'Online' AND d.TrangThai = N'Đang giữ chỗ';
    IF @@ROWCOUNT <> 1 THROW 50100, N'Chuẩn bị: không lập được phiếu Online.', 1;
    SET @STT += 1;
END;

DECLARE @Hd1 INT, @Hd2 INT, @Hd3 INT, @Hd4 INT, @Hd5 INT, @Hd6 INT, @Hd7 INT, @Hd8 INT, @Hd9 INT,
        @Tong1 DECIMAL(18,2), @Tong2 DECIMAL(18,2), @Tong4 DECIMAL(18,2), @Tong8 DECIMAL(18,2);
SELECT @Hd1 = Hd, @Tong1 = Tong FROM @P WHERE STT = 1;
SELECT @Hd2 = Hd, @Tong2 = Tong FROM @P WHERE STT = 2;
SELECT @Hd3 = Hd FROM @P WHERE STT = 3;
SELECT @Hd4 = Hd, @Tong4 = Tong FROM @P WHERE STT = 4;
SELECT @Hd5 = Hd FROM @P WHERE STT = 5;
SELECT @Hd6 = Hd FROM @P WHERE STT = 6;
SELECT @Hd7 = Hd FROM @P WHERE STT = 7;
SELECT @Hd8 = Hd, @Tong8 = Tong FROM @P WHERE STT = 8;
SELECT @Hd9 = Hd FROM @P WHERE STT = 9;

DECLARE @Kq VARCHAR(32), @MaTT INT, @MaTT2 INT, @SoLoi INT;
DECLARE @Ma1 VARCHAR(50) = CONCAT('CI-GD1-', @Hau), @Ma2 VARCHAR(50) = CONCAT('CI-GD2-', @Hau),
        @Ma3 VARCHAR(50) = CONCAT('CI-GD3-', @Hau), @Ma8 VARCHAR(50) = CONCAT('CI-GD8-', @Hau),
        @MaMoi VARCHAR(50) = CONCAT('CI-GDM-', @Hau);

/* ===== 1. quay.sp_GhiNhanThanhToan ===== */
-- 1a. Không có giao tác của bên gọi: báo lỗi hợp đồng.
SET @SoLoi = NULL;
BEGIN TRY
    EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử', @SoTien = @Tong1,
         @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
END TRY
BEGIN CATCH
    SET @SoLoi = ERROR_NUMBER();
END CATCH;
IF ISNULL(@SoLoi, 0) <> 51002 THROW 50101, N'1a: gọi ngoài giao tác phải báo lỗi 51002.', 1;

-- 1b. Tiền mặt không đi qua hợp đồng cổng.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Tiền mặt', @SoTien = @Tong1,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
ROLLBACK TRANSACTION;
IF @Kq <> 'DU_LIEU_KHONG_HOP_LE' THROW 50102, N'1b: Tiền mặt phải trả DU_LIEU_KHONG_HOP_LE.', 1;

-- 1c. Sai số tiền: không ghi gì.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử', @SoTien = 1000,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'SAI_SO_TIEN' OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd1)
    THROW 50103, N'1c: sai số tiền phải trả SAI_SO_TIEN và không ghi THANH_TOAN.', 1;

-- 1d. Ghi được rồi bên gọi rollback (ví dụ bán ghế lỗi): không còn dấu vết, mã dùng lại được.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử', @SoTien = @Tong1,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
IF @Kq <> 'OK' OR @MaTT IS NULL
   OR (SELECT TrangThai FROM dbo.HOA_DON WHERE MaHoaDon = @Hd1) <> N'Đã thanh toán'
BEGIN
    ROLLBACK TRANSACTION;
    THROW 50104, N'1d: trong giao tác, thu đúng tiền phải OK và hóa đơn Đã thanh toán.', 1;
END;
ROLLBACK TRANSACTION;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaGiaoDich = @Ma1)
   OR (SELECT TrangThai FROM dbo.HOA_DON WHERE MaHoaDon = @Hd1) <> N'Chờ thanh toán'
    THROW 50105, N'1d: rollback phải xóa THANH_TOAN và trả hóa đơn về Chờ thanh toán.', 1;

-- 1e. Thu đúng tiền, commit.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử', @SoTien = @Tong1,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'OK' OR NOT EXISTS (
        SELECT 1 FROM dbo.THANH_TOAN t JOIN dbo.HOA_DON h ON h.MaHoaDon = t.MaHoaDon
        WHERE t.MaThanhToan = @MaTT AND t.MaGiaoDich = @Ma1 AND t.MaNhanVien IS NULL AND t.SoTien = @Tong1
          AND t.TrangThai = N'Thành công' AND h.TrangThai = N'Đã thanh toán' AND h.NgayXuat IS NOT NULL)
    THROW 50106, N'1e: thu đúng tiền phải ghi THANH_TOAN (MaNhanVien NULL) và chốt hóa đơn.', 1;

-- 1f. Cổng báo lại cùng mã, cùng dữ liệu: trả kết quả cũ.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử', @SoTien = @Tong1,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'DA_GHI_NHAN' OR @MaTT2 <> @MaTT OR (SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd1) <> 1
    THROW 50107, N'1f: báo lại cùng mã phải trả DA_GHI_NHAN với MaThanhToan cũ.', 1;

-- 1g. Cùng mã nhưng khác số tiền / phương thức.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử', @SoTien = 1000,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'GIAO_DICH_KHONG_KHOP' THROW 50108, N'1g: cùng mã khác số tiền phải trả GIAO_DICH_KHONG_KHOP.', 1;
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'Thẻ', @SoTien = @Tong1,
     @MaGiaoDich = @Ma1, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'GIAO_DICH_KHONG_KHOP' THROW 50109, N'1g: cùng mã khác phương thức phải trả GIAO_DICH_KHONG_KHOP.', 1;

-- 1h. Mã mới trên phiếu đã thanh toán.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd1, @PhuongThuc = N'QR', @SoTien = @Tong1,
     @MaGiaoDich = @MaMoi, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'PHIEU_DA_THANH_TOAN' THROW 50110, N'1h: mã mới trên phiếu đã thu phải trả PHIEU_DA_THANH_TOAN.', 1;

-- 1i. Đúng mốc hết hạn (giờ máy chủ >= hạn): không thu.
UPDATE dbo.DAT_VE SET ThoiGianHetHan = quay.fn_BayGio() WHERE MaHoaDon = @Hd2;
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd2, @PhuongThuc = N'QR', @SoTien = @Tong2,
     @MaGiaoDich = @Ma2, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'PHIEU_HET_HAN' OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd2)
    THROW 50111, N'1i: phiếu đúng mốc hết hạn phải trả PHIEU_HET_HAN và không ghi THANH_TOAN.', 1;

-- 1j. Hóa đơn không có phiếu.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = -1, @PhuongThuc = N'QR', @SoTien = 1000,
     @MaGiaoDich = @MaMoi, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'KHONG_TIM_THAY_HOA_DON' THROW 50112, N'1j: hóa đơn không tồn tại phải trả KHONG_TIM_THAY_HOA_DON.', 1;

/* ===== 2. quay.sp_TiepNhanHoanGiaoDichTre ===== */
-- 2a. Phiếu 2 đã tới hạn nhưng chưa dọn: không nhận hoàn, chờ xử lý lại.
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma2, @MaHoaDon = @Hd2, @PhuongThuc = N'QR',
     @SoTienDaThu = @Tong2, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'PHIEU_CHUA_DON_XONG' OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @Ma2)
    THROW 50201, N'2a: phiếu chưa dọn phải trả PHIEU_CHUA_DON_XONG và không ghi yêu cầu.', 1;

-- 2b. Dọn xong (luồng Online của TV2) rồi tiếp nhận: Chờ duyệt với số tiền cổng thực thu.
DECLARE @Dv2 INT = (SELECT Dv FROM @P WHERE STT = 2), @SoDon INT, @SoGhe INT;
EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe = @Dv2, @SoPhieuDaXuLy = @SoDon OUTPUT, @SoGheDaTra = @SoGhe OUTPUT;
IF @SoDon <> 1 THROW 50202, N'2b: chuẩn bị dọn phiếu 2 thất bại.', 1;
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma2, @MaHoaDon = @Hd2, @PhuongThuc = N'QR',
     @SoTienDaThu = @Tong2, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'OK' OR NOT EXISTS (
        SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE
        WHERE MaGiaoDich = @Ma2 AND MaHoaDon = @Hd2 AND PhuongThuc = N'QR' AND SoTienDaThu = @Tong2
          AND TrangThai = N'Chờ duyệt' AND MaNguoiDuyet IS NULL AND ThoiGianDuyet IS NULL AND ThoiGianHoan IS NULL)
    THROW 50203, N'2b: phiếu đã dọn phải ghi yêu cầu Chờ duyệt.', 1;

-- 2c. Cổng báo lại: không tạo thêm yêu cầu.
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma2, @MaHoaDon = @Hd2, @PhuongThuc = N'QR',
     @SoTienDaThu = @Tong2, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'DA_TIEP_NHAN' OR (SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon = @Hd2) <> 1
    THROW 50204, N'2c: báo lại phải trả DA_TIEP_NHAN và giữ một yêu cầu.', 1;

-- 2d. Cùng mã khác số tiền.
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma2, @MaHoaDon = @Hd2, @PhuongThuc = N'QR',
     @SoTienDaThu = 1000, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'GIAO_DICH_KHONG_KHOP' THROW 50205, N'2d: cùng mã khác số tiền phải trả GIAO_DICH_KHONG_KHOP.', 1;

-- 2e. Ghi thanh toán bằng mã đã đưa đi hoàn: trả DA_CHUYEN_HOAN, không xuất vé.
BEGIN TRANSACTION;
EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @Hd2, @PhuongThuc = N'QR', @SoTien = @Tong2,
     @MaGiaoDich = @Ma2, @MaKetQua = @Kq OUTPUT, @MaThanhToan = @MaTT2 OUTPUT;
COMMIT TRANSACTION;
IF @Kq <> 'DA_CHUYEN_HOAN' OR @MaTT2 IS NOT NULL OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaGiaoDich = @Ma2)
    THROW 50206, N'2e: mã đã đưa đi hoàn phải trả DA_CHUYEN_HOAN và không ghi THANH_TOAN.', 1;

-- 2f. Mã đã là thanh toán hợp lệ: không đưa đi hoàn.
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma1, @MaHoaDon = @Hd1, @PhuongThuc = N'Ví điện tử',
     @SoTienDaThu = @Tong1, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'DA_GHI_NHAN_THANH_TOAN' OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @Ma1)
    THROW 50207, N'2f: mã đã thanh toán phải trả DA_GHI_NHAN_THANH_TOAN.', 1;

-- 2g. Ca nhóm chưa chốt: phiếu còn hạn, phiếu đã thanh toán (mã mới) không nhận hoàn tự động.
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma3, @MaHoaDon = @Hd3, @PhuongThuc = N'Thẻ',
     @SoTienDaThu = 1000, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'PHIEU_CON_HAN' THROW 50208, N'2g: phiếu còn hạn phải trả PHIEU_CON_HAN.', 1;
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @MaMoi, @MaHoaDon = @Hd1, @PhuongThuc = N'QR',
     @SoTienDaThu = @Tong1, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'PHIEU_DA_THANH_TOAN' OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaMoi)
    THROW 50209, N'2g: thu thêm trên phiếu đã thanh toán chưa nhận hoàn tự động.', 1;

-- 2h. Gọi trong giao tác bên gọi rồi rollback: không để lại yêu cầu.
UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, quay.fn_BayGio()) WHERE MaHoaDon = @Hd8;
DECLARE @Dv8 INT = (SELECT Dv FROM @P WHERE STT = 8);
EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe = @Dv8, @SoPhieuDaXuLy = @SoDon OUTPUT, @SoGheDaTra = @SoGhe OUTPUT;
BEGIN TRANSACTION;
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @Ma8, @MaHoaDon = @Hd8, @PhuongThuc = N'Thẻ',
     @SoTienDaThu = @Tong8, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'OK' OR @@TRANCOUNT <> 1
BEGIN
    ROLLBACK TRANSACTION;
    THROW 50210, N'2h: trong giao tác bên gọi phải OK và không tự commit.', 1;
END;
ROLLBACK TRANSACTION;
IF EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @Ma8)
    THROW 50211, N'2h: rollback của bên gọi phải xóa yêu cầu.', 1;

/* ===== 3. BV5 thu phiếu Online tại quầy ===== */
DECLARE @KqQuay TABLE (MaKetQua VARCHAR(32), MaHoaDon INT, MaThanhToan INT, TongThanhToan DECIMAL(18,2),
                       TienThoi DECIMAL(18,2), ChiTiet NVARCHAR(500), MaGiaoDich VARCHAR(50), KetQuaHoan VARCHAR(32));
DECLARE @KtQr TABLE (STT INT IDENTITY PRIMARY KEY, MaKetQua VARCHAR(32), MaHoaDon INT, TongThanhToan DECIMAL(18,2),
                     ThoiGianHetHan DATETIME2(0));
DECLARE @HetHan4 DATETIME2(0) = (SELECT ThoiGianHetHan FROM dbo.DAT_VE WHERE MaHoaDon = @Hd4);

-- 3a. Ngoài ca: không có quyền.
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd4, @MaNhanVien = @NgoaiCa, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
IF (SELECT TOP (1) MaKetQua FROM @KqQuay) <> 'KHONG_CO_QUYEN' THROW 50301, N'3a: nhân viên ngoài ca phải bị KHONG_CO_QUYEN.', 1;
DELETE @KqQuay;

-- 3b. Đang trực nhưng ở cụm rạp khác phiếu: không thấy phiếu (giao tác rollback, in mã ra output).
PRINT 'BUOC_3B';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd4, @MaNhanVien = @BanVeRap2, @MaCumRap = @Rap2,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd4) THROW 50302, N'3b: sai cụm rạp không được thu.', 1;

-- 3c. Đúng rạp, đúng ca: thu được phiếu Online, giữ kênh và hạn gốc, ghi người thu, xuất vé, bán ghế.
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd4, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
IF (SELECT TOP (1) MaKetQua FROM @KqQuay) <> 'OK' THROW 50303, N'3c: thu phiếu Online tại quầy phải OK.', 1;
DELETE @KqQuay;
IF NOT EXISTS (
        SELECT 1 FROM dbo.DAT_VE d
        JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
        JOIN dbo.THANH_TOAN t ON t.MaHoaDon = h.MaHoaDon AND t.TrangThai = N'Thành công'
        WHERE d.MaHoaDon = @Hd4 AND d.KenhDat = N'Online' AND d.ThoiGianHetHan = @HetHan4
          AND d.TrangThai = N'Đã thanh toán' AND h.TrangThai = N'Đã thanh toán'
          AND t.MaNhanVien = @BanVe AND t.SoTien = @Tong4)
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Hd4 AND (v.TrangThai <> N'Đã xuất' OR v.ThoiGianXuat IS NULL))
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat
       AND MaGhe = (SELECT Ghe FROM @P WHERE STT = 4)) <> 2
    THROW 50304, N'3c: phải giữ kênh Online và hạn gốc, ghi người thu, xuất vé, bán ghế.', 1;

-- 3d. Phiếu Online quá hạn: dọn bằng luồng Online, commit phần dọn, từ chối thu.
UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, quay.fn_BayGio()) WHERE MaHoaDon = @Hd5;
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd5, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
IF (SELECT TOP (1) MaKetQua FROM @KqQuay) <> 'PHIEU_HET_HAN' THROW 50305, N'3d: phiếu Online quá hạn phải trả PHIEU_HET_HAN.', 1;
DELETE @KqQuay;
IF NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
               WHERE d.MaHoaDon = @Hd5 AND d.TrangThai = N'Hết hạn' AND h.TrangThai = N'Đã hủy')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Hd5 AND v.TrangThai <> N'Đã hủy')
   OR (SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu = @Suat
       AND MaGhe = (SELECT Ghe FROM @P WHERE STT = 5)) <> 0
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd5)
    THROW 50306, N'3d: phải dọn phiếu (Hết hạn, hủy hóa đơn, hủy vé, trả ghế) và không thu.', 1;

-- 3e. Phiếu Online quá hạn nhưng trả ghế lỗi: từ chối thu, phiếu giữ nguyên để xử lý lại.
UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, quay.fn_BayGio()) WHERE MaHoaDon = @Hd6;
UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 2
WHERE MaSuatChieu = @Suat AND MaGhe = (SELECT Ghe FROM @P WHERE STT = 6);   -- giả lập ghế lệch trạng thái
PRINT 'BUOC_3E';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd6, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
IF NOT EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
               WHERE d.MaHoaDon = @Hd6 AND d.TrangThai = N'Đang giữ chỗ' AND h.TrangThai = N'Chờ thanh toán')
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Hd6 AND v.TrangThai <> N'Chưa xuất')
   OR EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd6)
    THROW 50307, N'3e: trả ghế lỗi phải giữ nguyên phiếu, hóa đơn, vé và không thu.', 1;
-- Phiếu này chưa dọn xong nên chưa được nhận hoàn trễ.
EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @MaMoi, @MaHoaDon = @Hd6, @PhuongThuc = N'QR',
     @SoTienDaThu = 1000, @MaKetQua = @Kq OUTPUT;
IF @Kq <> 'PHIEU_CHUA_DON_XONG' THROW 50308, N'3e: phiếu dọn lỗi phải trả PHIEU_CHUA_DON_XONG.', 1;

-- 3f. Phiếu Online chưa gắn khách (vãng lai): chưa thu tại quầy.
UPDATE dbo.DAT_VE SET MaKhachHang = NULL WHERE MaHoaDon = @Hd7;
PRINT 'BUOC_3F';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd7, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 1000000;
IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd7)
   OR (SELECT TrangThai FROM dbo.DAT_VE WHERE MaHoaDon = @Hd7) <> N'Đang giữ chỗ'
    THROW 50309, N'3f: phiếu Online chưa có khách không được thu.', 1;

-- Kiểm tra trước khi yêu cầu cổng thu (quay.sp_KiemTraTruocThuQr): không có quyền / sai cụm thì không lộ tổng tiền.
INSERT @KtQr (MaKetQua, MaHoaDon, TongThanhToan, ThoiGianHetHan) EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Hd9, @MaNhanVien = @NgoaiCa, @MaCumRap = @Rap;
INSERT @KtQr (MaKetQua, MaHoaDon, TongThanhToan, ThoiGianHetHan) EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Hd9, @MaNhanVien = @BanVeRap2, @MaCumRap = @Rap2;
INSERT @KtQr (MaKetQua, MaHoaDon, TongThanhToan, ThoiGianHetHan) EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Hd7, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
INSERT @KtQr (MaKetQua, MaHoaDon, TongThanhToan, ThoiGianHetHan) EXEC quay.sp_KiemTraTruocThuQr @MaHoaDon = @Hd9, @MaNhanVien = @BanVe, @MaCumRap = @Rap;
DECLARE @Tong9 DECIMAL(18,2) = (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @Hd9);
IF (SELECT STRING_AGG(CONCAT(MaKetQua, ':', ISNULL(CONVERT(VARCHAR(20), TongThanhToan), 'NULL')), ',')
        WITHIN GROUP (ORDER BY STT) FROM @KtQr)
   <> CONCAT('KHONG_CO_QUYEN:NULL,KHONG_TIM_THAY_PHIEU:NULL,PHIEU_ONLINE_CHUA_CO_KHACH:',
             (SELECT TongThanhToan FROM dbo.HOA_DON WHERE MaHoaDon = @Hd7), ',OK:', @Tong9)
    THROW 50311, N'3g: kiểm tra trước khi thu QR sai (quyền, cụm rạp, khách Online, tổng tiền).', 1;
DELETE @KtQr;

-- 3g. QR tại quầy cho phiếu Online còn hạn: mã giao dịch và số tiền do cổng cấp qua backend.
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd9, @MaNhanVien = @BanVe, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @Ma3, @SoTienDaThu = @Tong9;
IF (SELECT TOP (1) MaKetQua FROM @KqQuay) <> 'OK'
   OR NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd9 AND MaGiaoDich = @Ma3 AND MaNhanVien = @BanVe
                    AND SoTien = @Tong9)
   OR (SELECT KenhDat FROM dbo.DAT_VE WHERE MaHoaDon = @Hd9) <> N'Online'
   OR EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
              WHERE d.MaHoaDon = @Hd9 AND v.TrangThai <> N'Đã xuất')
    THROW 50310, N'3g: QR tại quầy cho phiếu Online phải OK, ghi mã giao dịch, xuất vé.', 1;
DELETE @KqQuay;

-- 3h. Nhân viên cụm rạp khác gửi lại đúng mã đã thu: chỉ nhận KHONG_TIM_THAY_PHIEU, mọi cột thông tin NULL
-- (không lộ mã thanh toán, số tiền, mã giao dịch, trạng thái hoàn của hóa đơn ngoài phạm vi).
PRINT 'BUOC_3H';
EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd9, @MaNhanVien = @BanVeRap2, @MaCumRap = @Rap2,
     @PhuongThuc = N'QR', @MaGiaoDich = @Ma3, @SoTienDaThu = @Tong9;
-- Nhân viên ngoài ca gửi lại: KHONG_CO_QUYEN, không lộ gì (không mở giao tác nên bắt được result set).
INSERT @KqQuay EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = @Hd9, @MaNhanVien = @NgoaiCa, @MaCumRap = @Rap,
     @PhuongThuc = N'QR', @MaGiaoDich = @Ma3, @SoTienDaThu = @Tong9;
IF NOT EXISTS (SELECT 1 FROM @KqQuay WHERE MaKetQua = 'KHONG_CO_QUYEN' AND MaThanhToan IS NULL
                 AND TongThanhToan IS NULL AND ChiTiet IS NULL AND MaGiaoDich IS NULL AND KetQuaHoan IS NULL)
   OR (SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = @Hd9) <> 1
    THROW 50312, N'3h: gửi lại ngoài phạm vi quyền không được lộ thông tin hay ghi thêm.', 1;
DELETE @KqQuay;

PRINT 'GHI_NHAN_THANH_TOAN_OK';

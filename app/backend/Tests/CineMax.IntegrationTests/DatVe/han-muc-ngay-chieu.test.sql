-- Chạy bằng sqlcmd -b trên CineMaxDB thử nghiệm mới nạp docker-init.sql.
-- Chỉ dùng giao tác ngoài để có thể hoàn tác cả dữ liệu Quầy do SP dùng chung tạo.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 5000;
IF @@TRANCOUNT <> 0 OR DB_NAME() <> N'CineMaxDB' THROW 51062, N'Cần phiên thử nghiệm độc lập.', 1;
BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @now DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @d DATE = DATEADD(DAY, 1, CONVERT(DATE, @now));
    DECLARE @phong INT = (SELECT p.MaPhong FROM dbo.PHONG_CHIEU p JOIN dbo.CUM_RAP c ON c.MaCumRap = p.MaCumRap
                          WHERE p.TenPhong = N'Phòng 01' AND c.TenCumRap = N'CineMax TP.HCM');
    DECLARE @a INT, @b INT, @c INT;
    SELECT @a = MIN(MaSuatChieu), @b = MAX(MaSuatChieu) FROM dbo.SUAT_CHIEU
    WHERE MaPhong = @phong AND CONVERT(DATE, ThoiGianBatDau) = @d AND TrangThai = N'Mở bán';
    SELECT @c = MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU
    WHERE MaPhong = @phong AND CONVERT(DATE, ThoiGianBatDau) = DATEADD(DAY, 1, @d) AND TrangThai = N'Mở bán';
    DECLARE @kh INT = (SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap = 'kh.an01');
    DECLARE @nv INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin');
    IF @a IS NULL OR @a = @b OR @c IS NULL OR @kh IS NULL OR @nv IS NULL
        THROW 51063, N'Thiếu suất hoặc tài khoản mẫu.', 1;

    DECLARE @nam datve.DanhSachGheDat, @mot datve.DanhSachGheDat, @hai datve.DanhSachGheDat;
    INSERT @nam SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @phong AND ((Hang = 'A' AND Cot BETWEEN 1 AND 4) OR (Hang = 'C' AND Cot = 1));
    INSERT @mot SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @phong AND Hang = 'A' AND Cot = 5;
    INSERT @hai SELECT MaGhe FROM dbo.GHE WHERE MaPhong = @phong AND Hang = 'B' AND Cot IN (1, 2);
    IF (SELECT COUNT(*) FROM @nam) <> 5 OR (SELECT COUNT(*) FROM @mot) <> 1 OR (SELECT COUNT(*) FROM @hai) <> 2
        THROW 51064, N'Thiếu ghế mẫu.', 1;

    -- Năm vé Online (có ghế đôi), nhân viên thu QR. Mô phỏng lần mua từ ngày trước.
    EXEC datve.sp_TaoPhieuDat @MaKhachHang = @kh, @MaSuatChieu = @a, @DanhSachGhe = @nam;
    DECLARE @phieu INT, @hd INT, @tong DECIMAL(18,2), @kq VARCHAR(32), @tt INT;
    SELECT @phieu = d.MaDatVe, @hd = d.MaHoaDon, @tong = h.TongThanhToan
    FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    WHERE d.MaKhachHang = @kh AND d.KenhDat = N'Online' AND d.TrangThai = N'Đang giữ chỗ'
      AND EXISTS (SELECT 1 FROM dbo.VE v WHERE v.MaDatVe = d.MaDatVe AND v.MaSuatChieu = @a);
    IF @@ROWCOUNT <> 1 THROW 51065, N'Không xác định được phiếu nền.', 1;
    DECLARE @gd VARCHAR(50) = CONCAT('F1-', NEWID());
    EXEC quay.sp_GhiNhanThanhToan @hd, N'QR', @tong, @gd, @nv, @kq OUTPUT, @tt OUTPUT;
    IF @kq <> 'OK' THROW 51066, N'Lỗi ghi nhận khoản thu của nhân viên.', 1;
    EXEC datve.sp_CapNhatTrangThaiDatVe @phieu, N'Đã thanh toán', @kq OUTPUT;
    IF @kq <> 'OK' THROW 51067, N'Lỗi xuất vé.', 1;
    DECLARE @ban rap.DanhSachGheGiu;
    INSERT @ban SELECT MaGhe FROM @nam;
    EXEC rap.sp_BanGhe @a, @ban, @kq OUTPUT, @TraVeResultSet = 0;
    IF @kq <> 'OK' THROW 51068, N'Lỗi bán ghế.', 1;
    UPDATE dbo.DAT_VE SET ThoiGianDat = DATEADD(DAY, -1, ThoiGianDat)
    WHERE MaDatVe = @phieu AND KenhDat = N'Online' AND TrangThai = N'Đã thanh toán';

    EXEC datve.sp_TaoPhieuDat @MaKhachHang = @kh, @MaSuatChieu = @b, @DanhSachGhe = @hai;
    IF EXISTS (SELECT 1 FROM dbo.VE WHERE MaSuatChieu = @b AND MaGhe IN (SELECT MaGhe FROM @hai) AND TrangThai = N'Chưa xuất')
        THROW 51069, N'Đặt khác ngày cho cùng ngày chiếu đã vượt 6.', 1;
    EXEC datve.sp_TaoPhieuDat @KenhDat = N'Quầy', @MaKhachHang = @kh, @MaNhanVien = @nv, @MaSuatChieu = @a, @DanhSachGhe = @mot;
    IF NOT EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE KenhDat = N'Quầy' AND MaKhachHang = @kh AND TrangThai = N'Đang giữ chỗ')
        THROW 51070, N'Thiếu phiếu Quầy đối chứng.', 1;
    EXEC datve.sp_TaoPhieuDat @MaKhachHang = @kh, @MaSuatChieu = @b, @DanhSachGhe = @mot;
    DECLARE @n INT;
    EXEC datve.sp_DemVeHopLeTrongNgay @kh, @d, @now, NULL, @n OUTPUT;
    IF @n <> 6 THROW 51071, N'Phải tính phiếu Online thu tại quầy và loại phiếu do Quầy lập.', 1;
    EXEC datve.sp_TaoPhieuDat @MaKhachHang = @kh, @MaSuatChieu = @c, @DanhSachGhe = @nam;
    DECLARE @d2 DATE = DATEADD(DAY, 1, @d);
    EXEC datve.sp_DemVeHopLeTrongNgay @kh, @d2, @now, NULL, @n OUTPUT;
    IF @n <> 5 THROW 51072, N'Ngày chiếu D+1 phải có hạn mức riêng.', 1;
    EXEC datve.sp_TaoPhieuDat @MaKhachHang = @kh, @MaSuatChieu = @c, @DanhSachGhe = @mot;
    EXEC datve.sp_DemVeHopLeTrongNgay @kh, @d2, @now, NULL, @n OUTPUT;
    IF @n <> 6 THROW 51077, N'Phải được đặt đủ 6 vé ở từng ngày chiếu.', 1;
    DECLARE @p6 INT, @hetHan DATETIME2(0);
    SELECT @p6 = d.MaDatVe, @hetHan = d.ThoiGianHetHan FROM dbo.DAT_VE d
    JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
    WHERE d.KenhDat = N'Online' AND d.MaKhachHang = @kh AND d.TrangThai = N'Đang giữ chỗ'
      AND v.MaSuatChieu = @c AND v.MaGhe IN (SELECT MaGhe FROM @mot);
    IF @@ROWCOUNT <> 1 THROW 51078, N'Không tìm thấy phiếu thứ hai của D+1.', 1;
    EXEC datve.sp_DemVeHopLeTrongNgay @kh, @d2, @hetHan, NULL, @n OUTPUT;
    IF @n <> 0 THROW 51079, N'Đúng hạn phải loại cả hai phiếu giữ chỗ dù job chưa dọn.', 1;
    EXEC datve.sp_DemVeHopLeTrongNgay @kh, @d, @hetHan, NULL, @n OUTPUT;
    IF @n <> 5 THROW 51080, N'Vé đã thanh toán vẫn tính sau hạn giữ.', 1;
    EXEC datve.sp_HuyPhieuOnline @p6, @kh;
    EXEC datve.sp_DemVeHopLeTrongNgay @kh, @d2, @now, NULL, @n OUTPUT;
    IF @n <> 5 THROW 51081, N'Phiếu đã hủy không được tính.', 1;

    -- Hai lần lưu chính phiếu vãng lai ở D không nhân đôi. D+1 vẫn nhận thêm hai vé.
    DECLARE @h1 VARBINARY(32) = HASHBYTES('SHA2_256', CRYPT_GEN_RANDOM(32)),
            @h2 VARBINARY(32) = HASHBYTES('SHA2_256', CRYPT_GEN_RANDOM(32)), @p1 INT, @p2 INT;
    EXEC datve.sp_TaoPhieuDat @MaSuatChieu = @b, @DanhSachGhe = @nam, @MaBiMatPhienHash = @h1;
    EXEC datve.sp_TaoPhieuDat @MaSuatChieu = @c, @DanhSachGhe = @hai, @MaBiMatPhienHash = @h2;
    SELECT @p1 = MaDatVe FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaBiMatHash = @h1;
    SELECT @p2 = MaDatVe FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaBiMatHash = @h2;
    IF @p1 IS NULL OR @p2 IS NULL THROW 51073, N'Thiếu phiếu vãng lai.', 1;
    EXEC datve.sp_CapNhatKhachVangLaiPhieuDat @p1, N'F1 Lần đầu', '0900654321', NULL, @h2;
    IF EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaDatVe = @p1 AND MaKhachHang IS NOT NULL)
        THROW 51074, N'Chấp nhận nhầm token của phiếu khác.', 1;
    EXEC datve.sp_CapNhatKhachVangLaiPhieuDat @p1, N'F1 Lần đầu', '0900654321', NULL, @h1;
    EXEC datve.sp_CapNhatKhachVangLaiPhieuDat @p1, N'F1 Lưu lại', '0900654321', NULL, @h1;
    IF NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE DienThoai = '0900654321' AND HoTen = N'F1 Lưu lại' AND TenDangNhap IS NULL)
        THROW 51075, N'Lưu lại phiếu đã đếm trùng.', 1;
    EXEC datve.sp_CapNhatKhachVangLaiPhieuDat @p2, N'F1 Lần hai', '0900654321', NULL, @h2;
    IF (SELECT COUNT(*) FROM dbo.DAT_VE d JOIN dbo.KHACH_HANG k ON d.MaKhachHang = k.MaKhachHang
        WHERE d.MaDatVe IN (@p1, @p2) AND k.DienThoai = '0900654321' AND d.KenhDat = N'Online') <> 2
        THROW 51076, N'Bước 3 đã tính gộp hai ngày chiếu.', 1;
    ROLLBACK TRANSACTION;
    PRINT 'PASS F1 - ngay chieu, kenh dat, ghe doi, thanh vien, vang lai, token, luu lai';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

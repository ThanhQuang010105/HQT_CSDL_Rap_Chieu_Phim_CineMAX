-- Lap phieu voi mot the tren hoa don. Tien giam chi tinh tren ve.
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
-- Noi bo: doc ty le giam cua the con hieu luc; khoa S (HOLDLOCK) giu den het giao tac cua ben goi.
-- Chi doc MOT lan nen tien hoa don va tien ve luon cung ty le. The khong hop le: OUTPUT giu nguyen (NULL).
CREATE OR ALTER PROCEDURE quay.sp_DocTyLeGiamThe
    @MaThe INT,
    @MaKhachHang INT,
    @HomNay DATE,
    @TyLeHoaDon DECIMAL(4,2) OUTPUT,
    @TyLeVe DECIMAL(4,2) OUTPUT,
    @TenLoaiThe NVARCHAR(30) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT @TyLeHoaDon = l.TyLeGiam, @TenLoaiThe = l.TenLoaiThe
    FROM dbo.THE_UU_DAI t WITH (HOLDLOCK)
    JOIN dbo.LOAI_THE l WITH (HOLDLOCK) ON l.MaLoaiThe = t.MaLoaiThe
    WHERE t.MaThe = @MaThe AND t.MaKhachHang = @MaKhachHang
      AND t.TrangThai = N'Còn hiệu lực' AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc;
    SET @TyLeVe = @TyLeHoaDon;
END;
GO

CREATE OR ALTER PROCEDURE quay.sp_LapPhieuTaiQuay
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaSuatChieu INT,
    @DanhSachGhe quay.DanhSachMa READONLY,
    @MaKhachHang INT = NULL,
    @MaThe INT = NULL,
    @TyLeGiamDaBao DECIMAL(4,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @HomNay DATE = CAST(@LucNay AS DATE);
    DECLARE @SoGhe INT = (SELECT COUNT(*) FROM @DanhSachGhe);
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @ChiTiet NVARCHAR(500) = NULL;
    DECLARE @MaHoaDon INT = NULL, @MaDatVe INT = NULL, @HanThanhToan DATETIME2(0) = NULL;
    DECLARE @LoaiUuDaiDoi NVARCHAR(30) = NULL, @TyLeMoi DECIMAL(4,2) = NULL,
            @TyLeVe DECIMAL(4,2) = NULL;

    IF @MaSuatChieu IS NULL OR @SoGhe = 0
       OR (@MaThe IS NOT NULL AND @MaKhachHang IS NULL)
       OR (@MaThe IS NULL AND @TyLeGiamDaBao IS NOT NULL)
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF @SoGhe > 10
        SET @MaKetQua = 'QUA_NHIEU_GHE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN TRY
        BEGIN TRANSACTION;

        /* 1. Suat chieu: khoa S (HOLDLOCK) de gia, trang thai, gio chieu khong doi trong giao tac. */
        DECLARE @MaCumRapSuat INT, @TrangThaiSuat NVARCHAR(20), @TrangThaiPhong NVARCHAR(20),
                @BatDau DATETIME2(0), @HetHanDangKy DATETIME2(0), @GiaCoBan DECIMAL(18,2);
        SELECT @MaCumRapSuat = pc.MaCumRap, @TrangThaiSuat = sc.TrangThai, @TrangThaiPhong = pc.TrangThai,
               @BatDau = sc.ThoiGianBatDau, @HetHanDangKy = sc.ThoiGianHetHanDangKy, @GiaCoBan = bg.GiaVe
        FROM dbo.SUAT_CHIEU sc WITH (HOLDLOCK)
        JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
        JOIN dbo.BANG_GIA bg WITH (HOLDLOCK) ON bg.MaGia = sc.MaGia
        WHERE sc.MaSuatChieu = @MaSuatChieu;

        DECLARE @MocDongBan DATETIME2(0) = quay.fn_MocDongBan(@BatDau, @HetHanDangKy);
        IF @MaCumRapSuat IS NULL OR @MaCumRapSuat <> @MaCumRap SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
        ELSE IF @TrangThaiSuat <> N'Mở bán' SET @MaKetQua = 'SUAT_DA_HUY';
        ELSE IF @TrangThaiPhong = N'Bảo trì' SET @MaKetQua = 'PHONG_BAO_TRI';
        ELSE IF @LucNay >= @MocDongBan SET @MaKetQua = 'SUAT_DA_DONG_BAN';

        /* 2. Thanh vien cua luot mua (neu co). Khach le: MaKhachHang = NULL. */
        IF @MaKetQua = 'OK' AND @MaKhachHang IS NOT NULL
        BEGIN
            DECLARE @TrangThaiTK NVARCHAR(20) =
                (SELECT TrangThaiTaiKhoan FROM dbo.KHACH_HANG WITH (HOLDLOCK) WHERE MaKhachHang = @MaKhachHang);
            IF @TrangThaiTK IS NULL SET @MaKetQua = 'KHONG_TIM_THAY_KHACH_HANG';
            ELSE IF @TrangThaiTK <> N'Hoạt động' SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
        END;

        IF @MaKetQua = 'OK' AND @MaThe IS NOT NULL
        BEGIN
            EXEC quay.sp_DocTyLeGiamThe @MaThe = @MaThe, @MaKhachHang = @MaKhachHang, @HomNay = @HomNay,
                 @TyLeHoaDon = @TyLeMoi OUTPUT, @TyLeVe = @TyLeVe OUTPUT, @TenLoaiThe = @LoaiUuDaiDoi OUTPUT;
            IF @TyLeMoi IS NULL SET @MaKetQua = 'THE_UU_DAI_KHONG_HOP_LE';
            ELSE IF @TyLeGiamDaBao <> @TyLeMoi SET @MaKetQua = 'TY_LE_GIAM_DA_DOI';
        END;

        /* 3. Giu ghe qua hop dong TV1 (khoa ghe theo MaGhe tang dan, tat ca hoac khong). */
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @GheGiu rap.DanhSachGheGiu;
            INSERT @GheGiu (MaGhe) SELECT Ma FROM @DanhSachGhe;
            EXEC rap.sp_GiuGhe @MaSuatChieu = @MaSuatChieu, @DanhSachGhe = @GheGiu,
                 @MaKetQua = @MaKetQua OUTPUT, @DanhSachGheTrung = @ChiTiet OUTPUT, @TraVeResultSet = 0;
        END;

        /* 4. Tinh gia tung ve va ghi hoa don, phieu dat, ve (bap nuoc them sau bang GT2). */
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @Ve TABLE (MaGhe INT PRIMARY KEY, GiaGoc DECIMAL(18,2), TienGiam DECIMAL(18,2));
            INSERT @Ve (MaGhe, GiaGoc, TienGiam)
            SELECT g.MaGhe, gia.GiaGoc, ROUND(gia.GiaGoc * COALESCE(@TyLeMoi, 0), 0)
            FROM @DanhSachGhe d
            JOIN dbo.GHE g ON g.MaGhe = d.Ma
            CROSS APPLY (VALUES (quay.fn_GiaGheTheoLoai(@GiaCoBan, g.LoaiGhe))) gia (GiaGoc);

            -- Han thanh toan thong nhat: min(lap + ThoiGianGiuGhe, moc dong ban).
            SET @HanThanhToan = DATEADD(MINUTE, CAST(quay.fn_ThamSo('ThoiGianGiuGhe', 10) AS INT), @LucNay);
            IF @HanThanhToan > @MocDongBan SET @HanThanhToan = @MocDongBan;

            DECLARE @TongGoc DECIMAL(18,2), @TongGiam DECIMAL(18,2);
            SELECT @TongGoc = SUM(GiaGoc), @TongGiam = SUM(TienGiam) FROM @Ve;

            INSERT dbo.HOA_DON (MaThe, TongTienGoc, TongGiam, TongThanhToan, NgayLap, NgayXuat, TrangThai)
            VALUES (@MaThe, @TongGoc, @TongGiam, @TongGoc - @TongGiam, @LucNay, NULL, N'Chờ thanh toán');
            SET @MaHoaDon = CONVERT(INT, SCOPE_IDENTITY());

            INSERT dbo.DAT_VE (MaKhachHang, MaNhanVien, MaHoaDon, ThoiGianDat, KenhDat, TrangThai, ThoiGianHetHan)
            VALUES (@MaKhachHang, @MaNhanVien, @MaHoaDon, @LucNay, N'Quầy', N'Đang giữ chỗ', @HanThanhToan);
            SET @MaDatVe = CONVERT(INT, SCOPE_IDENTITY());

            INSERT dbo.VE (MaDatVe, MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, TrangThai, ThoiGianXuat)
            SELECT @MaDatVe, @MaSuatChieu, MaGhe, GiaGoc, GiaGoc - ROUND(GiaGoc * COALESCE(@TyLeVe, 0), 0), N'Chưa xuất', NULL
            FROM @Ve ORDER BY MaGhe;
        END;

        -- Ma loi chi phat sinh truoc khi ghi phieu nen MaHoaDon, MaDatVe van NULL.
        IF @MaKetQua = 'OK' COMMIT TRANSACTION;
        ELSE ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        -- Loi khac (ke ca deadlock 1205, het cho khoa 1222) nem len; API tu thu lai.
        IF ERROR_NUMBER() NOT IN (2601, 2627) OR ERROR_MESSAGE() NOT LIKE N'%UX_VE_Suat_Ghe_ConHieuLuc%' THROW;
        SELECT @MaKetQua = 'GHE_DA_CO_NGUOI', @MaHoaDon = NULL, @MaDatVe = NULL, @HanThanhToan = NULL,
               @ChiTiet = NULL, @LoaiUuDaiDoi = NULL, @TyLeMoi = NULL;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon, @MaDatVe AS MaDatVe,
           @HanThanhToan AS ThoiGianHetHan, @ChiTiet AS ChiTiet,
           @LoaiUuDaiDoi AS LoaiUuDaiDoi, @TyLeMoi AS TyLeGiamApDung;
END;
GO

/* GT2: them mon mua kem vao phieu dang giu 
   Thu tu khoa giong thanh toan va huy: SUAT_CHIEU -> HOA_DON -> DAT_VE -> (TV4: SAN_PHAM/COMBO -> TON_KHO).
   Mon kem dung chung hoa don cua phieu (DON_HANG_DICH_VU.MaHoaDon), khong giam gia the.
   Ma ket qua: OK, DU_LIEU_KHONG_HOP_LE, KHONG_CO_QUYEN, KHONG_TIM_THAY_PHIEU, PHIEU_HET_HAN,
     PHIEU_KHONG_CHO_THANH_TOAN, DA_CO_MON_KEM, KHONG_DU_TON.
   Tra 1 dong: MaKetQua, MaDonHang, TienMon, ChiTiet (ten mon thieu khi KHONG_DU_TON).
   Khong du ton chi hoan tac mon, phieu ve giu nguyen. XACT_ABORT tu rollback khi loi; loi khoa nem len de API thu lai. */
CREATE OR ALTER PROCEDURE quay.sp_ThemMonKemVe
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaHoaDon INT,
    @ChiTiet dv.ChiTietLapPhieuDichVu READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaDonHang INT = NULL, @TienMon DECIMAL(18,2) = NULL,
            @MonThieu NVARCHAR(1000) = NULL;

    IF NOT EXISTS (SELECT 1 FROM @ChiTiet)
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN
        BEGIN TRANSACTION;

        DECLARE @TrangThaiHD NVARCHAR(20), @TrangThaiDV NVARCHAR(30), @HetHan DATETIME2(0),
                @KenhDat NVARCHAR(10), @MaKhachHang INT, @MaCumRapPhieu INT;

        -- Thu tu khoa chung: SUAT_CHIEU -> HOA_DON -> DAT_VE (cung thu tu voi rap.sp_HuySuat).
        DECLARE @SuatKhoa INT;
        SELECT @SuatKhoa = MIN(v.MaSuatChieu)
        FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        WHERE d.MaHoaDon = @MaHoaDon;
        IF @SuatKhoa IS NOT NULL
            SELECT @SuatKhoa = MaSuatChieu FROM dbo.SUAT_CHIEU WITH (HOLDLOCK)
            WHERE MaSuatChieu = @SuatKhoa;

        SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT @TrangThaiDV = dv.TrangThai, @HetHan = dv.ThoiGianHetHan, @KenhDat = dv.KenhDat,
               @MaKhachHang = dv.MaKhachHang
        FROM dbo.DAT_VE dv WITH (UPDLOCK, HOLDLOCK) WHERE dv.MaHoaDon = @MaHoaDon;
        SELECT TOP (1) @MaCumRapPhieu = pc.MaCumRap
        FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
        JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE d.MaHoaDon = @MaHoaDon;

        -- Lay gio SAU khi da giu khoa phieu (nhu luc thanh toan): thoi gian cho khoa khong lam sai ket qua xet han.
        SET @LucNay = quay.fn_BayGio();

        IF @TrangThaiDV IS NULL OR @KenhDat <> N'Quầy' OR @MaCumRapPhieu <> @MaCumRap
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @TrangThaiDV = N'Đang giữ chỗ' AND @LucNay >= @HetHan
            SET @MaKetQua = 'PHIEU_HET_HAN';
        ELSE IF @TrangThaiDV <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán'
            SET @MaKetQua = 'PHIEU_KHONG_CHO_THANH_TOAN';
        ELSE IF EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon)
            SET @MaKetQua = 'DA_CO_MON_KEM';

        IF @MaKetQua = 'OK'
        BEGIN
            -- Dung thu tuc lap phieu cua TV4 (kiem tra gia, khoa ton theo MaSanPham, tru kho, ghi bien dong).
            DECLARE @KetQuaDV TABLE (MaDonHang INT NULL, MaKetQua VARCHAR(32) NOT NULL);
            INSERT @KetQuaDV (MaDonHang, MaKetQua)
            EXEC dv.sp_TaoDonDichVu @MaCumRap = @MaCumRap, @MaNhanVien = @MaNhanVien,
                 @MaKhachHang = @MaKhachHang, @ChiTiet = @ChiTiet;
            SELECT @MaDonHang = MaDonHang, @MaKetQua = MaKetQua FROM @KetQuaDV;
        END;

        -- Bao ro mon nao thieu (combo duoc ra thanh tung mon le), doc ton truoc khi hoan tac.
        IF @MaKetQua = 'KHONG_DU_TON'
            SELECT @MonThieu = STRING_AGG(CONCAT(sp.TenSanPham, N' (cần ', n.SoLuong,
                                                 N', còn ', ISNULL(k.SoLuongTon, 0), N')'), N', ')
            FROM (SELECT x.MaSanPham, SUM(x.SoLuong) AS SoLuong
                  FROM (SELECT MaSanPham, SoLuong FROM @ChiTiet WHERE MaSanPham IS NOT NULL
                        UNION ALL
                        SELECT c.MaSanPham, d.SoLuong * c.SoLuong
                        FROM @ChiTiet d JOIN dbo.CHI_TIET_COMBO c ON c.MaCombo = d.MaCombo) x
                  GROUP BY x.MaSanPham) n
            JOIN dbo.SAN_PHAM sp ON sp.MaSanPham = n.MaSanPham
            LEFT JOIN dbo.TON_KHO k ON k.MaCumRap = @MaCumRap AND k.MaSanPham = n.MaSanPham
            WHERE ISNULL(k.SoLuongTon, 0) < n.SoLuong;

        IF @MaKetQua = 'OK'
        BEGIN
            -- Gan don vao hoa don chung cua phieu va cong tien mon (mon khong giam gia the).
            UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon = @MaHoaDon WHERE MaDonHang = @MaDonHang;
            SELECT @TienMon = TongTien FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang = @MaDonHang;
            UPDATE dbo.HOA_DON
            SET TongTienGoc = TongTienGoc + @TienMon, TongThanhToan = TongThanhToan + @TienMon
            WHERE MaHoaDon = @MaHoaDon;

            COMMIT TRANSACTION;
        END
        ELSE
        BEGIN
            SET @MaDonHang = NULL;
            ROLLBACK TRANSACTION;
        END;
    END;

    SELECT @MaKetQua AS MaKetQua, @MaDonHang AS MaDonHang, @TienMon AS TienMon, @MonThieu AS ChiTiet;
END;
GO

/* Doc chi tiet phieu theo hoa don
   Ket qua 1: MaKetQua + thong tin phieu/hoa don/thanh toan.
   Ket qua 2: ve (kem du kien phat neu huy luc nay va thong tin hoan tien neu da huy).
   Ket qua 3: mon mua kem. */
CREATE OR ALTER PROCEDURE quay.sp_DocPhieuTaiQuay
    @MaHoaDon INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();

    IF NOT EXISTS (
        SELECT 1 FROM dbo.DAT_VE d
        JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE d.MaHoaDon = @MaHoaDon AND pc.MaCumRap = @MaCumRap)
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua;
        RETURN;
    END;

    SELECT TOP (1) 'OK' AS MaKetQua, h.MaHoaDon, d.MaDatVe, d.KenhDat, d.TrangThai AS TrangThaiDatVe,
           h.TrangThai AS TrangThaiHoaDon, d.ThoiGianDat, d.ThoiGianHetHan, h.NgayLap, h.NgayXuat,
           h.TongTienGoc, h.TongGiam, h.TongThanhToan,
           d.MaKhachHang, kh.HoTen AS TenKhachHang, kh.DienThoai,
           h.MaThe, lt.TenLoaiThe,
           sc.MaSuatChieu, p.TenPhim, p.GioiHanTuoi, pc.TenPhong, pc.LoaiPhong, sc.ThoiGianBatDau,
           sc.TrangThai AS TrangThaiSuat,
           cr.TenCumRap, nv.HoTen AS TenNhanVienLap,
           tt.MaThanhToan, tt.PhuongThuc, tt.SoTien AS SoTienDaThu, tt.MaGiaoDich, tt.ThoiGianThanhToan,
           nvtt.HoTen AS TenNhanVienThu,
           CAST(CASE WHEN d.TrangThai = N'Đang giữ chỗ' AND @LucNay < d.ThoiGianHetHan THEN 1 ELSE 0 END AS BIT) AS CoTheThanhToan,
           @LucNay AS GioMayChu   -- man hinh dem nguoc theo gio may chu, khong theo dong ho may quay.
    FROM dbo.HOA_DON h
    JOIN dbo.DAT_VE d ON d.MaHoaDon = h.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = d.MaKhachHang
    LEFT JOIN dbo.THE_UU_DAI t ON t.MaThe = h.MaThe
    LEFT JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
    LEFT JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien
    LEFT JOIN dbo.THANH_TOAN tt ON tt.MaHoaDon = h.MaHoaDon AND tt.TrangThai = N'Thành công'
    LEFT JOIN dbo.NHAN_VIEN nvtt ON nvtt.MaNhanVien = tt.MaNhanVien
    WHERE h.MaHoaDon = @MaHoaDon;

    SELECT v.MaVe, v.MaGhe, CONCAT(g.Hang, g.Cot) AS TenGhe, g.LoaiGhe, g.Hang, g.Cot,
           v.GiaVeApDung, v.TienThucTra, v.GiaVeApDung - v.TienThucTra AS TienGiam,
           ltv.TenLoaiThe AS LoaiUuDai,
           v.TrangThai, v.ThoiGianXuat,
           phat.LoaiHuy AS LoaiHuyDuKien, phat.TienPhat AS TienPhatDuKien, phat.TienHoan AS TienHoanDuKien,
           CAST(CASE WHEN v.TrangThai = N'Đã xuất' AND phat.CoTheHuy = 1 THEN 1 ELSE 0 END AS BIT) AS CoTheHuy,
           ht.MaHoanTien, ht.LoaiHuy, ht.TienPhat, ht.TienHoan, ht.TrangThai AS TrangThaiHoan,
           ht.ThoiGianHuy, ht.ThoiGianHoan
    FROM dbo.VE v
    JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
    JOIN dbo.GHE g ON g.MaGhe = v.MaGhe
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
    CROSS APPLY quay.fn_TinhPhatHuyVe(v.TienThucTra, sc.ThoiGianBatDau, @LucNay) phat
    LEFT JOIN dbo.HOAN_TIEN ht ON ht.MaVe = v.MaVe
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = d.MaHoaDon
    LEFT JOIN dbo.THE_UU_DAI t ON t.MaThe = hd.MaThe
    LEFT JOIN dbo.LOAI_THE ltv ON ltv.MaLoaiThe = t.MaLoaiThe
    WHERE d.MaHoaDon = @MaHoaDon
    ORDER BY g.Hang, g.Cot;

    SELECT dh.MaDonHang, dh.TrangThai AS TrangThaiDon, c.MaChiTiet,
           COALESCE(sp.TenSanPham, cb.TenCombo) AS TenMon,
           CAST(CASE WHEN c.MaCombo IS NULL THEN 0 ELSE 1 END AS BIT) AS LaCombo,
           c.SoLuong, c.DonGia, c.ThanhTien
    FROM dbo.DON_HANG_DICH_VU dh
    JOIN dbo.CHI_TIET_DON_HANG c ON c.MaDonHang = dh.MaDonHang
    LEFT JOIN dbo.SAN_PHAM sp ON sp.MaSanPham = c.MaSanPham
    LEFT JOIN dbo.COMBO cb ON cb.MaCombo = c.MaCombo
    WHERE dh.MaHoaDon = @MaHoaDon
    ORDER BY c.MaChiTiet;
END;
GO

/* Tra cuu phieu theo ma in tren phieu: 'HD-12' (hoa don), 'PD-5' (phieu dat) hoac so 
   Phieu quay da qua han ma job chua quet thi huy ngay truoc khi doc (khong de nhan vien thu tien phieu het han). */
CREATE OR ALTER PROCEDURE quay.sp_TraCuuPhieuTaiQuay
    @MaTraCuu VARCHAR(30),
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Ma VARCHAR(30) = UPPER(REPLACE(LTRIM(RTRIM(@MaTraCuu)), ' ', ''));
    DECLARE @MaHoaDon INT = NULL;

    IF @Ma LIKE 'PD-%' OR @Ma LIKE 'PD[0-9]%'
        SELECT @MaHoaDon = MaHoaDon FROM dbo.DAT_VE
        WHERE MaDatVe = TRY_CONVERT(INT, REPLACE(SUBSTRING(@Ma, 3, 30), '-', ''));
    ELSE IF @Ma LIKE 'HD-%' OR @Ma LIKE 'HD[0-9]%'
        SET @MaHoaDon = TRY_CONVERT(INT, REPLACE(SUBSTRING(@Ma, 3, 30), '-', ''));
    ELSE
        SET @MaHoaDon = TRY_CONVERT(INT, @Ma);

    IF @MaHoaDon IS NULL
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua;
        RETURN;
    END;

    IF EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaHoaDon = @MaHoaDon AND KenhDat = N'Quầy'
               AND TrangThai = N'Đang giữ chỗ' AND ThoiGianHetHan <= quay.fn_BayGio())
    BEGIN
        DECLARE @KetQuaHuy VARCHAR(32);
        BEGIN TRY
            EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @MaHoaDon, @MaNhanVien = NULL, @LyDo = N'Hết hạn',
                 @MaKetQua = @KetQuaHuy OUTPUT;
        END TRY
        BEGIN CATCH
            -- Khong huy duoc luc nay (vd. dang bi khoa): van doc phieu; job BV7 se xu ly sau.
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        END CATCH;
    END;

    EXEC quay.sp_DocPhieuTaiQuay @MaHoaDon = @MaHoaDon, @MaCumRap = @MaCumRap;
END;
GO

/*  Danh sach phieu quay dang cho thanh toan tai cum rap (cot trai man thanh toan)- */
CREATE OR ALTER PROCEDURE quay.sp_LayPhieuChoThanhToan
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();

    SELECT d.MaHoaDon, d.MaDatVe, d.ThoiGianDat, d.ThoiGianHetHan, h.TongThanhToan,
           kh.HoTen AS TenKhachHang, x.TenPhim, x.ThoiGianBatDau, x.TenPhong, x.SoVe, x.DanhSachGhe
    FROM dbo.DAT_VE d
    JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = d.MaKhachHang
    CROSS APPLY (
        SELECT MIN(p.TenPhim) AS TenPhim, MIN(sc.ThoiGianBatDau) AS ThoiGianBatDau, MIN(pc.TenPhong) AS TenPhong,
               MIN(pc.MaCumRap) AS MaCumRap, COUNT(*) AS SoVe,
               STRING_AGG(CAST(CONCAT(g.Hang, g.Cot) AS NVARCHAR(10)), N', ') WITHIN GROUP (ORDER BY g.Hang, g.Cot) AS DanhSachGhe
        FROM dbo.VE v
        JOIN dbo.GHE g ON g.MaGhe = v.MaGhe
        JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
        WHERE v.MaDatVe = d.MaDatVe
    ) x
    WHERE d.KenhDat = N'Quầy' AND d.TrangThai = N'Đang giữ chỗ'
      AND d.ThoiGianHetHan > @LucNay AND x.MaCumRap = @MaCumRap
    ORDER BY d.ThoiGianHetHan;
END;
GO

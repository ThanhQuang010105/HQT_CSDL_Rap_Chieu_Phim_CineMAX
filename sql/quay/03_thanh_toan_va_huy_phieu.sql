USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* Noi bo: huy don mon mua kem cua mot hoa don va hoan kho DUNG MOT LAN
   Chi xu ly don "Chờ thanh toán"; don da huy -> khong lam gi (goi lai an toan).
   So luong hoan = (Bán - Hoàn trả) da ghi theo tung dong don, ke ca khi cong thuc combo da doi.
   Chi duoc goi ben trong giao tac cua sp_XuLyHuyPhieu hoac sp_XuLyHuySuat: ben goi commit / rollback.
   @BaoLoiHoanKho = 1 (sp_XuLyHuyPhieu, sp_XuLyHuySuat): KHONG huy don, KHONG ghi bien dong, ben goi hoan tac khi
     - thieu dong TON_KHO de hoan -> @MaKetQua = HOAN_KHO_THAT_BAI;
     - don mon "Đã thanh toán"/"Đã giao" gan voi hoa don chua thu (du lieu khong nhat quan:
       khong duoc huy phieu ma de mon o trang thai da thu) -> @MaKetQua = DON_MON_KHONG_HOP_LE.
   @BaoLoiHoanKho = 0 (mac dinh): giu cach xu ly cu (bo qua ca hai truong hop tren). */
CREATE OR ALTER PROCEDURE quay.sp_HuyDonMonKemVe
    @MaHoaDon INT,
    @MaNhanVien INT = NULL,
    @BaoLoiHoanKho BIT = 0,
    @MaKetQua VARCHAR(32) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @MaKetQua = 'OK';

    DECLARE @MaDonHang INT, @TrangThai NVARCHAR(20), @MaCumRap INT;
    DECLARE @CanHoan TABLE (MaChiTiet INT NOT NULL, MaSanPham INT NOT NULL, SoLuong INT NOT NULL,
                            PRIMARY KEY (MaChiTiet, MaSanPham));

    SELECT @MaDonHang = MaDonHang, @TrangThai = TrangThai, @MaCumRap = MaCumRap
    FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK)
    WHERE MaHoaDon = @MaHoaDon;

    -- Chi goi cho hoa don "Chờ thanh toán": don mon da thu / da giao la trang thai khong nhat quan.
    IF @BaoLoiHoanKho = 1 AND @MaDonHang IS NOT NULL AND @TrangThai NOT IN (N'Chờ thanh toán', N'Đã hủy')
    BEGIN
        SET @MaKetQua = 'DON_MON_KHONG_HOP_LE';
        RETURN;
    END;

    IF @MaDonHang IS NOT NULL AND @TrangThai = N'Chờ thanh toán'
    BEGIN
        INSERT @CanHoan (MaChiTiet, MaSanPham, SoLuong)
        SELECT b.MaChiTiet, b.MaSanPham,
               SUM(CASE WHEN b.LoaiBienDong = N'Bán' THEN b.SoLuong ELSE -b.SoLuong END)
        FROM dbo.BIEN_DONG_KHO b
        JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet = b.MaChiTiet
        WHERE c.MaDonHang = @MaDonHang AND b.MaCumRap = @MaCumRap
          AND b.LoaiBienDong IN (N'Bán', N'Hoàn trả')
        GROUP BY b.MaChiTiet, b.MaSanPham
        HAVING SUM(CASE WHEN b.LoaiBienDong = N'Bán' THEN b.SoLuong ELSE -b.SoLuong END) > 0;

        -- Khoa dong ton theo MaSanPham tang dan: cung thu tu voi thu tuc lap phieu cua TV4.
        DECLARE @MaSanPham INT = (SELECT MIN(MaSanPham) FROM @CanHoan), @Ton INT, @ThieuDongTon BIT = 0;
        WHILE @MaSanPham IS NOT NULL
        BEGIN
            SET @Ton = NULL;
            SELECT @Ton = SoLuongTon FROM dbo.TON_KHO WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @MaCumRap AND MaSanPham = @MaSanPham;
            IF @Ton IS NULL SET @ThieuDongTon = 1;
            SELECT @MaSanPham = MIN(MaSanPham) FROM @CanHoan WHERE MaSanPham > @MaSanPham;
        END;

        -- Khong co dong ton de cong lai: chua huy don, bao ben goi hoan tac (hoan kho dung mot lan hoac khong lan nao).
        IF @ThieuDongTon = 1 AND @BaoLoiHoanKho = 1
        BEGIN
            SET @MaKetQua = 'HOAN_KHO_THAT_BAI';
            RETURN;
        END;

        DECLARE @ThoiGian DATETIME2(0) = quay.fn_BayGio();
        UPDATE k SET SoLuongTon = k.SoLuongTon + h.SoLuong, NgayCapNhat = @ThoiGian
        FROM dbo.TON_KHO k
        JOIN (SELECT MaSanPham, SUM(SoLuong) AS SoLuong FROM @CanHoan GROUP BY MaSanPham) h
          ON h.MaSanPham = k.MaSanPham
        WHERE k.MaCumRap = @MaCumRap;

        INSERT dbo.BIEN_DONG_KHO (MaSanPham, MaCumRap, MaNhanVien, MaChiTiet, LoaiBienDong, SoLuong, ThoiGian, GhiChu)
        SELECT MaSanPham, @MaCumRap, @MaNhanVien, MaChiTiet, N'Hoàn trả', SoLuong, @ThoiGian,
               CONCAT(N'Hủy món kèm vé của hóa đơn HD-', @MaHoaDon)
        FROM @CanHoan;

        UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã hủy' WHERE MaDonHang = @MaDonHang;
    END;
END;
GO

/* ---------- Noi bo: khoa HOA_DON -> DAT_VE cua mot phieu ----------
   Goi TRONG giao tac cua ben goi, SAU khi ben goi da khoa SUAT_CHIEU. Khoa giu den het giao tac do.
   Khong tim thay phieu: tham so OUTPUT giu nguyen gia tri ben goi truyen vao (NULL). */
-- Dung khi thu tien (quay.sp_XacNhanThanhToanQuay).
CREATE OR ALTER PROCEDURE quay.sp_KhoaPhieuThuTien
    @MaHoaDon INT,
    @TrangThaiHD NVARCHAR(20) OUTPUT,
    @TongHoaDon DECIMAL(18,2) OUTPUT,
    @MaDatVe INT OUTPUT,
    @TrangThaiDV NVARCHAR(30) OUTPUT,
    @HetHan DATETIME2(0) OUTPUT,
    @Kenh NVARCHAR(10) OUTPUT,
    @MaKhachHang INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT @TrangThaiHD = TrangThai, @TongHoaDon = TongThanhToan
    FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
    SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan, @Kenh = KenhDat,
           @MaKhachHang = MaKhachHang
    FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
END;
GO

-- Dung khi huy phieu hoac phieu het han (quay.sp_XuLyHuyPhieu).
CREATE OR ALTER PROCEDURE quay.sp_KhoaPhieuHuy
    @MaHoaDon INT,
    @TrangThaiHD NVARCHAR(20) OUTPUT,
    @MaDatVe INT OUTPUT,
    @TrangThaiDV NVARCHAR(30) OUTPUT,
    @HetHan DATETIME2(0) OUTPUT,
    @Kenh NVARCHAR(10) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
    SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan, @Kenh = KenhDat
    FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
END;
GO

/* ---------- Noi bo: huy mot phieu quay chua thanh toan (nhan vien huy hoac het han) ----------
   Mot giao tac: HOA_DON + DAT_VE -> @LyDo, VE -> "Đã hủy", tra ghe 1 -> 0, huy mon kem + hoan kho.
   Khong tra result set (de goi long trong thu tuc khac). @MaKetQua:
     OK, DA_XU_LY (phieu da huy/het han truoc do), KHONG_TIM_THAY_PHIEU, KHONG_PHAI_PHIEU_QUAY,
     PHIEU_DA_THANH_TOAN, CHUA_HET_HAN, DU_LIEU_KHONG_HOP_LE,
     TRA_GHE_THAT_BAI (rap.sp_TraGhe khong tra OK hoac tra thieu ghe: hoan tac, phieu giu nguyen),
     HOAN_KHO_THAT_BAI (khong co dong TON_KHO de hoan mon kem: hoan tac, phieu giu nguyen),
     DON_MON_KHONG_HOP_LE (don mon da thu/da giao tren hoa don chua thu: hoan tac, phieu giu nguyen).
   Loi khoa (1205/1222) nem len cho ben goi. */
CREATE OR ALTER PROCEDURE quay.sp_XuLyHuyPhieu
    @MaHoaDon INT,
    @MaNhanVien INT = NULL,
    @LyDo NVARCHAR(10),
    @MaKetQua VARCHAR(32) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    SET @MaKetQua = 'OK';

    IF @LyDo IS NULL OR @LyDo NOT IN (N'Đã hủy', N'Hết hạn')
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        RETURN;
    END;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    DECLARE @TrangThaiHD NVARCHAR(20), @MaDatVe INT, @TrangThaiDV NVARCHAR(30), @HetHan DATETIME2(0), @Kenh NVARCHAR(10);

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION; ELSE SAVE TRANSACTION quay_XuLyHuy_Save;

        -- Thu tu khoa chung: SUAT_CHIEU -> HOA_DON -> DAT_VE (C-02: cung thu tu voi rap.sp_HuySuat).
        DECLARE @SuatKhoa INT;
        SELECT @SuatKhoa = MIN(v.MaSuatChieu)
        FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        WHERE d.MaHoaDon = @MaHoaDon;
        IF @SuatKhoa IS NOT NULL
            SELECT @SuatKhoa = MaSuatChieu FROM dbo.SUAT_CHIEU WITH (HOLDLOCK)
            WHERE MaSuatChieu = @SuatKhoa;
        EXEC quay.sp_KhoaPhieuHuy @MaHoaDon = @MaHoaDon, @TrangThaiHD = @TrangThaiHD OUTPUT,
             @MaDatVe = @MaDatVe OUTPUT, @TrangThaiDV = @TrangThaiDV OUTPUT, @HetHan = @HetHan OUTPUT,
             @Kenh = @Kenh OUTPUT;

        -- Lay gio SAU khi da giu du khoa: thoi gian cho khoa khong lam sai ket qua xet han.
        SET @LucNay = quay.fn_BayGio();

        -- Da toi han thi phieu la "Hết hạn", ke ca khi nhan vien bam Huy phieu.
        IF @LucNay >= @HetHan SET @LyDo = N'Hết hạn';

        IF @MaDatVe IS NULL SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @Kenh <> N'Quầy' SET @MaKetQua = 'KHONG_PHAI_PHIEU_QUAY';
        ELSE IF @TrangThaiDV IN (N'Đã hủy', N'Hết hạn') SET @MaKetQua = 'DA_XU_LY';
        ELSE IF @TrangThaiDV <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán' SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE IF @LyDo = N'Hết hạn' AND @LucNay < @HetHan SET @MaKetQua = 'CHUA_HET_HAN';

        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @GheTra rap.DanhSachGheGiu;
            UPDATE dbo.VE SET TrangThai = N'Đã hủy'
            OUTPUT INSERTED.MaGhe INTO @GheTra (MaGhe)
            WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';

            -- Tra ghe qua hop dong TV1 (chi ghe dang giu 1 -> 0); mot phieu quay chi thuoc mot suat.
            -- Phai tra OK va DU so ghe cua phieu; neu khong thi khong hoan kho, khong huy phieu.
            IF EXISTS (SELECT 1 FROM @GheTra)   -- rap.sp_TraGhe tu choi danh sach rong.
            BEGIN
                DECLARE @MaSuat INT = (SELECT TOP (1) MaSuatChieu FROM dbo.VE WHERE MaDatVe = @MaDatVe);
                DECLARE @KqGhe VARCHAR(32), @SoTra INT;
                EXEC rap.sp_TraGhe @MaSuatChieu = @MaSuat, @DanhSachGhe = @GheTra, @TrangThaiHopLe = 1,
                     @MaKetQua = @KqGhe OUTPUT, @SoGheDaTra = @SoTra OUTPUT, @TraVeResultSet = 0;
                IF ISNULL(@KqGhe, '') <> 'OK' OR ISNULL(@SoTra, 0) <> (SELECT COUNT(*) FROM @GheTra)
                    SET @MaKetQua = 'TRA_GHE_THAT_BAI';
            END;

            IF @MaKetQua = 'OK'
            BEGIN
                DECLARE @KqMon VARCHAR(32) = 'OK';
                EXEC quay.sp_HuyDonMonKemVe @MaHoaDon = @MaHoaDon, @MaNhanVien = @MaNhanVien,
                     @BaoLoiHoanKho = 1, @MaKetQua = @KqMon OUTPUT;
                IF ISNULL(@KqMon, '') <> 'OK'
                    SET @MaKetQua = CASE WHEN @KqMon = 'DON_MON_KHONG_HOP_LE' THEN @KqMon ELSE 'HOAN_KHO_THAT_BAI' END;
            END;

            IF @MaKetQua = 'OK'
            BEGIN
                UPDATE dbo.DAT_VE SET TrangThai = @LyDo WHERE MaDatVe = @MaDatVe;
                UPDATE dbo.HOA_DON SET TrangThai = N'Đã hủy' WHERE MaHoaDon = @MaHoaDon;
            END;
        END;

        IF @MaKetQua IN ('TRA_GHE_THAT_BAI', 'HOAN_KHO_THAT_BAI', 'DON_MON_KHONG_HOP_LE')
        BEGIN
            -- Hoan tac phan da lam (VE -> "Đã hủy", ghe da tra); phieu giu nguyen de xu ly lai.
            IF @TuMoGiaoTac = 1 ROLLBACK TRANSACTION; ELSE ROLLBACK TRANSACTION quay_XuLyHuy_Save;
        END
        ELSE IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF @TuMoGiaoTac = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION quay_XuLyHuy_Save;
        THROW;
    END CATCH;
END;
GO

/* ---------- BV6: nhan vien ban ve huy phieu chua thanh toan ---------- */
CREATE OR ALTER PROCEDURE quay.sp_HuyPhieuChuaThanhToan
    @MaHoaDon INT,
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @MaKetQua VARCHAR(32) = 'OK';

    IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE d.MaHoaDon = @MaHoaDon AND pc.MaCumRap = @MaCumRap)
        SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
    ELSE
        EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @MaHoaDon, @MaNhanVien = @MaNhanVien,
             @LyDo = N'Đã hủy', @MaKetQua = @MaKetQua OUTPUT;

    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon;
END;
GO

/* ---------- Noi bo (BV5 va kiem tra truoc khi thu QR): don phieu da toi han ----------
   Goi TRONG giao tac cua ben goi, sau khi ben goi da khoa SUAT_CHIEU -> HOA_DON -> DAT_VE.
     Phieu Quay:   quay.sp_XuLyHuyPhieu (nhu BV7).
     Phieu Online: datve.sp_DonDepGiuChoHetHan theo @MaDatVe (luong cua TV2).
   Ca hai tu hoan tac phan da lam bang diem luu neu tra ghe / hoan kho that bai.
   @MaKetQua: OK (da don xong, ke ca da don tu truoc), TRA_GHE_THAT_BAI, HOAN_KHO_THAT_BAI,
              DON_MON_KHONG_HOP_LE (phieu Quay; chua don xong: phieu giu nguyen, job don lai sau). */
CREATE OR ALTER PROCEDURE quay.sp_DonPhieuQuaHan
    @MaHoaDon INT,
    @MaDatVe INT,
    @KenhDat NVARCHAR(10),
    @MaKetQua VARCHAR(32) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @MaKetQua = 'OK';

    IF @@TRANCOUNT = 0
        THROW 51003, N'quay.sp_DonPhieuQuaHan phải được gọi trong giao tác của bên gọi.', 1;

    -- Phieu da don truoc do (job, tra cuu): khong lam gi them.
    IF NOT EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND TrangThai = N'Đang giữ chỗ')
        RETURN;

    IF @KenhDat = N'Quầy'
    BEGIN
        EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @MaHoaDon, @MaNhanVien = NULL, @LyDo = N'Hết hạn',
             @MaKetQua = @MaKetQua OUTPUT;
        IF @MaKetQua = 'DA_XU_LY' SET @MaKetQua = 'OK';
        ELSE IF @MaKetQua NOT IN ('OK', 'HOAN_KHO_THAT_BAI', 'DON_MON_KHONG_HOP_LE') SET @MaKetQua = 'TRA_GHE_THAT_BAI';
    END
    ELSE
    BEGIN
        DECLARE @SoPhieuDaDon INT = 0, @SoGheDaDon INT = 0;
        EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe = @MaDatVe,
             @SoPhieuDaXuLy = @SoPhieuDaDon OUTPUT, @SoGheDaTra = @SoGheDaDon OUTPUT, @TraVeResultSet = 0;
        -- Thu tuc TV2 khong tra ma loi: kiem tra lai bang trang thai phieu.
        IF @SoPhieuDaDon <> 1
           OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe AND TrangThai = N'Hết hạn')
            SET @MaKetQua = 'TRA_GHE_THAT_BAI';
    END;
END;
GO

/* ---------- BV5 (QR): kiem tra truoc khi backend yeu cau cong thu tien ----------
   Backend goi thu tuc nay TRUOC khi goi cong thanh toan gia lap va KHONG giu giao tac / khoa
   trong luc cho cong phan hoi. Ket qua chi la anh chup: sp_XacNhanThanhToanQuay kiem tra lai
   tat ca (trang thai, han, so tien) sau khi khoa.
   Muc dich: khong tao khoan thu moi cho phieu khong con thu duoc (da thanh toan, da huy, het han,
   sai cum rap, nhan vien ngoai ca, ho so phieu loi).
   Phieu da toi han ma con giu cho: don ngay (cung thu tu khoa SUAT_CHIEU -> HOA_DON -> DAT_VE) roi tra PHIEU_HET_HAN.
   Tra 1 dong: MaKetQua, MaHoaDon, TongThanhToan (so tien backend se yeu cau cong thu), ThoiGianHetHan.
   Ma ket qua: OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_PHIEU, PHIEU_DA_THANH_TOAN, PHIEU_DA_HUY, PHIEU_HET_HAN,
     PHIEU_ONLINE_CHUA_CO_KHACH, PHIEU_KHONG_CO_VE_HOP_LE, DON_MON_KHONG_HOP_LE, TONG_TIEN_KHONG_KHOP,
     TRA_GHE_THAT_BAI, HOAN_KHO_THAT_BAI. */
CREATE OR ALTER PROCEDURE quay.sp_KiemTraTruocThuQr
    @MaHoaDon INT,
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @TrangThaiHD NVARCHAR(20), @Tong DECIMAL(18,2), @MaDatVe INT, @TrangThaiDV NVARCHAR(30),
            @HetHan DATETIME2(0), @Kenh NVARCHAR(10), @MaKhachHang INT, @MaCumRapPhieu INT;

    IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';
    ELSE
    BEGIN
        SELECT @TrangThaiHD = h.TrangThai, @Tong = h.TongThanhToan, @MaDatVe = d.MaDatVe,
               @TrangThaiDV = d.TrangThai, @HetHan = d.ThoiGianHetHan, @Kenh = d.KenhDat, @MaKhachHang = d.MaKhachHang
        FROM dbo.HOA_DON h JOIN dbo.DAT_VE d ON d.MaHoaDon = h.MaHoaDon
        WHERE h.MaHoaDon = @MaHoaDon;
        SELECT TOP (1) @MaCumRapPhieu = pc.MaCumRap
        FROM dbo.VE v JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE v.MaDatVe = @MaDatVe;

        DECLARE @TienVe DECIMAL(18,2), @SoVeChuaXuat INT, @SoVeLoi INT, @TienMon DECIMAL(18,2), @SoDonSai INT;
        SELECT @SoVeChuaXuat = SUM(CASE WHEN TrangThai = N'Chưa xuất' THEN 1 ELSE 0 END),
               @SoVeLoi = SUM(CASE WHEN TrangThai = N'Đã xuất'
                                    OR (TrangThai = N'Chưa xuất' AND TienThucTra IS NULL) THEN 1 ELSE 0 END),
               @TienVe = SUM(CASE WHEN TrangThai = N'Chưa xuất' THEN ISNULL(TienThucTra, 0) ELSE 0 END)
        FROM dbo.VE WHERE MaDatVe = @MaDatVe;
        SELECT @TienMon = SUM(CASE WHEN TrangThai = N'Chờ thanh toán' THEN TongTien ELSE 0 END),
               @SoDonSai = SUM(CASE WHEN TrangThai IN (N'Đã thanh toán', N'Đã giao') THEN 1 ELSE 0 END)
        FROM dbo.DON_HANG_DICH_VU WHERE MaHoaDon = @MaHoaDon;

        -- Lay lai gio SAU khi doc du lieu (cac lenh doc co the phai cho khoa): xet han theo gio hien tai,
        -- khong theo gio luc bat dau goi thu tuc.
        SET @LucNay = quay.fn_BayGio();

        IF @MaDatVe IS NULL OR @MaCumRapPhieu IS NULL OR @MaCumRapPhieu <> @MaCumRap
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @TrangThaiDV = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán'
            SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE IF @TrangThaiDV = N'Đã hủy'
            SET @MaKetQua = 'PHIEU_DA_HUY';
        ELSE IF @TrangThaiDV = N'Hết hạn' OR (@TrangThaiDV = N'Đang giữ chỗ' AND @LucNay >= @HetHan)
            SET @MaKetQua = 'PHIEU_HET_HAN';
        ELSE IF @TrangThaiDV <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán'
            SET @MaKetQua = 'PHIEU_DA_HUY';
        ELSE IF @Kenh = N'Online' AND @MaKhachHang IS NULL
            SET @MaKetQua = 'PHIEU_ONLINE_CHUA_CO_KHACH';
        ELSE IF ISNULL(@SoVeChuaXuat, 0) = 0 OR ISNULL(@SoVeLoi, 0) > 0
            SET @MaKetQua = 'PHIEU_KHONG_CO_VE_HOP_LE';
        ELSE IF ISNULL(@SoDonSai, 0) > 0
            SET @MaKetQua = 'DON_MON_KHONG_HOP_LE';
        ELSE IF @Tong IS NULL OR @Tong <= 0 OR @TienVe + ISNULL(@TienMon, 0) <> @Tong
            SET @MaKetQua = 'TONG_TIEN_KHONG_KHOP';

        -- Het han truoc khi bat dau thu: don phieu ngay (nhu BV5), khong yeu cau cong thu.
        IF @MaKetQua = 'PHIEU_HET_HAN' AND @TrangThaiDV = N'Đang giữ chỗ'
        BEGIN TRY
            BEGIN TRANSACTION;
            -- C-02: khoa SUAT_CHIEU truoc HOA_DON, vi sp_XuLyHuyPhieu goi ben duoi cung khoa suat.
            DECLARE @SuatKhoa INT;
            SELECT @SuatKhoa = MIN(v.MaSuatChieu)
            FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
            WHERE d.MaHoaDon = @MaHoaDon;
            IF @SuatKhoa IS NOT NULL
                SELECT @SuatKhoa = MaSuatChieu FROM dbo.SUAT_CHIEU WITH (HOLDLOCK)
                WHERE MaSuatChieu = @SuatKhoa;
            SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
            SELECT @TrangThaiDV = TrangThai FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaDatVe = @MaDatVe;

            DECLARE @KqDon VARCHAR(32) = 'OK';
            IF @TrangThaiDV = N'Đang giữ chỗ' AND @TrangThaiHD = N'Chờ thanh toán'
                EXEC quay.sp_DonPhieuQuaHan @MaHoaDon = @MaHoaDon, @MaDatVe = @MaDatVe, @KenhDat = @Kenh,
                     @MaKetQua = @KqDon OUTPUT;
            ELSE IF @TrangThaiDV = N'Đã thanh toán'
                SET @KqDon = 'PHIEU_DA_THANH_TOAN';   -- vua duoc thu bang cach khac
            COMMIT TRANSACTION;
            IF @KqDon <> 'OK' SET @MaKetQua = @KqDon;
        END TRY
        BEGIN CATCH
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            THROW;
        END CATCH;
    END;

    -- Khong lo thong tin hoa don ngoai pham vi quyen.
    IF @MaKetQua IN ('KHONG_CO_QUYEN', 'KHONG_TIM_THAY_PHIEU') SELECT @Tong = NULL, @HetHan = NULL;
    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon, @Tong AS TongThanhToan, @HetHan AS ThoiGianHetHan;
END;
GO

/* ---------- BV5: xac nhan thanh toan tai quay ----------
   @PhuongThuc:
     'Tiền mặt': bat buoc @SoTienKhachDua >= tong; @MaGiaoDich, @SoTienDaThu bi bo qua.
     'QR':       @MaGiaoDich va @SoTienDaThu la ket qua CONG THANH TOAN GIA LAP tra cho backend
                 (cong tu cap ma, thu dung tong backend doc tu CSDL). Thu tuc KHONG tu tao ma.
   Mot giao tac: THANH_TOAN "Thành công"; HOA_DON + DAT_VE "Đã thanh toán"; VE "Đã xuất" (ThoiGianXuat);
   ghe 1 -> 2 (rap.sp_BanGhe); don mon kem "Đã thanh toán" (khong tru kho lan hai). Loi o bat ky buoc nao -> ROLLBACK ca.
   Thu duoc ca phieu lap Online (tai dung cum rap): giu KenhDat va han goc, THANH_TOAN.MaNhanVien = nguoi thu.

   Thu tu khoa: (QR) ma giao dich -> SUAT_CHIEU -> HOA_DON -> DAT_VE -> VE / TRANG_THAI_GHE -> DON_HANG_DICH_VU.
   Kiem tra cum rap NGAY SAU khi khoa, TRUOC moi ket qua khac (ke ca gui lai cung ma):
     nhan vien cum rap khac chi nhan KHONG_TIM_THAY_PHIEU, khong thay so tien, ma thanh toan, trang thai hoan.
   QR dung CHUNG chong trung voi luong cong: goi quay.sp_GhiNhanThanhToan (tra ket qua cu theo ma truoc
     khi xet han; kiem tra so tien cong thu = HOA_DON.TongThanhToan sau khi khoa).
   Truoc khi COMMIT kiem tra ho so phieu: co ve "Chưa xuất", mot suat, xuat du so ve, ban du ghe,
     khong co don mon sai trang thai, tong tien ve + mon = HOA_DON.TongThanhToan.

   Phieu da toi han luc khoa: don phieu trong cung giao tac roi COMMIT phan don, tra PHIEU_HET_HAN.
     QR: chi sau khi don xong moi goi quay.sp_TiepNhanHoanGiaoDichTre voi @SoTienDaThu (so tien cong thuc thu),
     KetQuaHoan cho biet da tiep nhan hoan chua. Don chua xong (TRA_GHE_THAT_BAI / HOAN_KHO_THAT_BAI) -> chua ghi hoan.
   Ma ket qua: OK, DA_GHI_NHAN (cung ma da thu cho phieu nay: tra MaThanhToan cu, khong ghi, khong xuat ve lai),
     DA_CHUYEN_HOAN, GIAO_DICH_KHONG_KHOP, SAI_SO_TIEN, THANH_TOAN_KHONG_HOP_LE, KHONG_CO_QUYEN,
     KHONG_TIM_THAY_PHIEU, PHIEU_DA_THANH_TOAN, PHIEU_DA_HUY, PHIEU_HET_HAN, TIEN_KHACH_DUA_KHONG_DU,
     MA_GIAO_DICH_TRUNG, PHIEU_ONLINE_CHUA_CO_KHACH (phieu Online cua khach vang lai: cho hop dong TV2),
     PHIEU_KHONG_CO_VE_HOP_LE, DON_MON_KHONG_HOP_LE, TONG_TIEN_KHONG_KHOP, ma loi cua rap.sp_BanGhe
     (GHE_CHUA_GIU, SUAT_DA_HUY, PHONG_BAO_TRI, GHE_KHONG_HOP_LE), TRA_GHE_THAT_BAI, HOAN_KHO_THAT_BAI.
   Loi khoa (1205/1222, 51205/51222 cua khoa ma giao dich) nem len de API thu lai CUNG ma giao dich. */
CREATE OR ALTER PROCEDURE quay.sp_XacNhanThanhToanQuay
    @MaHoaDon INT,
    @MaNhanVien INT,
    @MaCumRap INT,
    @PhuongThuc NVARCHAR(20),
    @SoTienKhachDua DECIMAL(18,2) = NULL,
    @MaGiaoDich VARCHAR(50) = NULL,
    @SoTienDaThu DECIMAL(18,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaThanhToan INT = NULL, @TienThoi DECIMAL(18,2) = NULL,
            @TongThanhToan DECIMAL(18,2) = NULL, @ChiTiet NVARCHAR(500) = NULL, @KetQuaHoan VARCHAR(32) = NULL;
    DECLARE @TrangThaiHD NVARCHAR(20), @TongHoaDon DECIMAL(18,2), @MaDatVe INT, @TrangThaiDV NVARCHAR(30),
            @HetHan DATETIME2(0), @Kenh NVARCHAR(10), @MaCumRapPhieu INT, @MaKhachHang INT;

    SET @MaGiaoDich = NULLIF(LTRIM(RTRIM(@MaGiaoDich)), '');
    IF @PhuongThuc = N'Tiền mặt' SELECT @MaGiaoDich = NULL, @SoTienDaThu = NULL;
    IF @PhuongThuc = N'QR' SET @SoTienKhachDua = NULL;

    IF @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Tiền mặt', N'QR')
       OR (@PhuongThuc = N'Tiền mặt' AND (@SoTienKhachDua IS NULL OR @SoTienKhachDua <= 0))
       -- QR: ma giao dich va so tien da thu phai do cong cap qua backend.
       OR (@PhuongThuc = N'QR' AND (@MaGiaoDich IS NULL OR @SoTienDaThu IS NULL OR @SoTienDaThu <= 0))
        SET @MaKetQua = 'THANH_TOAN_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN TRY
        BEGIN TRANSACTION;

        /* 1. QR: khoa ma giao dich TRUOC HOA_DON / DAT_VE (cung thu tu voi sp_GhiNhanThanhToan). */
        IF @PhuongThuc = N'QR'
            EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = @MaGiaoDich;

        /* 2. Khoa theo thu tu chung SUAT_CHIEU -> HOA_DON -> DAT_VE
              (C-02: khong deadlock voi rap.sp_HuySuat; HOA_DON truoc DAT_VE: khong deadlock voi job het han). */
        DECLARE @SuatKhoa INT;
        SELECT @SuatKhoa = MIN(v.MaSuatChieu)
        FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        WHERE d.MaHoaDon = @MaHoaDon;
        IF @SuatKhoa IS NOT NULL
            SELECT @SuatKhoa = MaSuatChieu FROM dbo.SUAT_CHIEU WITH (HOLDLOCK)
            WHERE MaSuatChieu = @SuatKhoa;
        EXEC quay.sp_KhoaPhieuThuTien @MaHoaDon = @MaHoaDon, @TrangThaiHD = @TrangThaiHD OUTPUT,
             @TongHoaDon = @TongHoaDon OUTPUT, @MaDatVe = @MaDatVe OUTPUT, @TrangThaiDV = @TrangThaiDV OUTPUT,
             @HetHan = @HetHan OUTPUT, @Kenh = @Kenh OUTPUT, @MaKhachHang = @MaKhachHang OUTPUT;
        SELECT TOP (1) @MaCumRapPhieu = pc.MaCumRap
        FROM dbo.VE v JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE v.MaDatVe = @MaDatVe;

        -- Xet han theo gio SAU khi giu du khoa (khong dung gio luc bam nut).
        SET @LucNay = quay.fn_BayGio();

        /* 3. Pham vi cum rap truoc moi ket qua khac (ke ca ket qua cu cua ma giao dich). */
        IF @MaDatVe IS NULL OR @MaCumRapPhieu IS NULL OR @MaCumRapPhieu <> @MaCumRap
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @PhuongThuc = N'QR'
        BEGIN
            -- Ma da khoa o buoc 1 nen sp_GhiNhanThanhToan lay lai khoa ngay; HOA_DON, DAT_VE da khoa dung thu tu.
            DECLARE @KqGhi VARCHAR(32);
            EXEC quay.sp_GhiNhanThanhToan @MaHoaDon = @MaHoaDon, @PhuongThuc = N'QR', @SoTien = @SoTienDaThu,
                 @MaGiaoDich = @MaGiaoDich, @MaNhanVien = @MaNhanVien,
                 @MaKetQua = @KqGhi OUTPUT, @MaThanhToan = @MaThanhToan OUTPUT;
            SELECT @MaKetQua = CASE @KqGhi WHEN 'KHONG_TIM_THAY_HOA_DON' THEN 'KHONG_TIM_THAY_PHIEU'
                                           WHEN 'DU_LIEU_KHONG_HOP_LE' THEN 'THANH_TOAN_KHONG_HOP_LE'
                                           ELSE @KqGhi END,
                   @TongThanhToan = @SoTienDaThu, @TienThoi = 0;

            -- CK_DAT_VE_Kenh_NguoiDat: phieu Online "Đã thanh toán" phai co khach (gan khach vang lai la hop dong TV2).
            IF @MaKetQua = 'OK' AND @Kenh = N'Online' AND @MaKhachHang IS NULL
                SET @MaKetQua = 'PHIEU_ONLINE_CHUA_CO_KHACH';   -- ROLLBACK ben duoi xoa THANH_TOAN vua ghi.
            ELSE IF @MaKetQua = 'DA_GHI_NHAN'
                SET @ChiTiet = CONCAT(N'Giao dịch ', @MaGiaoDich, N' đã được ghi nhận trước đó, không thu lại.');
            ELSE IF @MaKetQua = 'DA_CHUYEN_HOAN'
                SET @ChiTiet = CONCAT(N'Giao dịch ', @MaGiaoDich, N' đã nằm trong danh sách chờ hoàn tiền.');
        END
        ELSE
        BEGIN
            SET @TongThanhToan = @TongHoaDon;
            IF @TrangThaiDV = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán'
                SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
            ELSE IF @TrangThaiDV = N'Đã hủy'
                SET @MaKetQua = 'PHIEU_DA_HUY';
            ELSE IF @TrangThaiDV = N'Hết hạn' OR (@TrangThaiDV = N'Đang giữ chỗ' AND @LucNay >= @HetHan)
                SET @MaKetQua = 'PHIEU_HET_HAN';
            ELSE IF @TrangThaiDV <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán'
                SET @MaKetQua = 'PHIEU_DA_HUY';
            ELSE IF @Kenh = N'Online' AND @MaKhachHang IS NULL
                SET @MaKetQua = 'PHIEU_ONLINE_CHUA_CO_KHACH';
            ELSE IF @SoTienKhachDua < @TongHoaDon
                SET @MaKetQua = 'TIEN_KHACH_DUA_KHONG_DU';   -- man hinh tu tinh tien thieu tu TongThanhToan.
        END;

        IF @MaKetQua = 'PHIEU_HET_HAN'
        BEGIN
            -- Don phieu ngay trong giao tac nay roi COMMIT (khong lam gi neu job da don truoc).
            -- Tu choi thu tien khong duoc lam mat ket qua huy phieu, tra ghe, hoan kho.
            DECLARE @KqDon VARCHAR(32) = 'OK';
            IF @TrangThaiDV = N'Đang giữ chỗ'
                EXEC quay.sp_DonPhieuQuaHan @MaHoaDon = @MaHoaDon, @MaDatVe = @MaDatVe, @KenhDat = @Kenh,
                     @MaKetQua = @KqDon OUTPUT;

            IF @KqDon <> 'OK'
            BEGIN
                -- Chua don xong: van tu choi; phieu giu nguyen de job xu ly lai. Muc 6: CHUA ghi hoan.
                SELECT @MaKetQua = @KqDon,
                       @ChiTiet = N'Phiếu đã quá hạn nhưng chưa dọn xong (trả ghế, hoàn kho). Hệ thống sẽ hủy lại phiếu.';
                IF @PhuongThuc = N'QR'
                    SET @ChiTiet = CONCAT(@ChiTiet, N' Chưa ghi nhận hoàn giao dịch ', @MaGiaoDich, N' (',
                        CONVERT(VARCHAR(20), CONVERT(DECIMAL(18,0), @SoTienDaThu)), N' đ); giao dịch được giữ để xử lý lại.');
            END
            ELSE IF @PhuongThuc = N'QR'
            BEGIN
                -- Don xong: tiep nhan hoan DUNG so tien cong da thu (gom ca tien mon), thu tuc chung voi luong cong.
                EXEC quay.sp_TiepNhanHoanGiaoDichTre @MaGiaoDich = @MaGiaoDich, @MaHoaDon = @MaHoaDon,
                     @PhuongThuc = N'QR', @SoTienDaThu = @SoTienDaThu, @MaKetQua = @KetQuaHoan OUTPUT;
                SET @ChiTiet = CASE
                    WHEN @KetQuaHoan IN ('OK', 'DA_TIEP_NHAN')
                        THEN CONCAT(N'Đã ghi nhận giao dịch ', @MaGiaoDich, N' (',
                                    CONVERT(VARCHAR(20), CONVERT(DECIMAL(18,0), @SoTienDaThu)),
                                    N' đ) để quản lý duyệt hoàn tiền cho khách.')
                    ELSE CONCAT(N'Chưa ghi nhận hoàn giao dịch ', @MaGiaoDich, N' (', @KetQuaHoan,
                                N'); giao dịch được giữ để xử lý lại.')
                END;
            END;
            SET @MaThanhToan = NULL;
            COMMIT TRANSACTION;
        END
        ELSE IF @MaKetQua <> 'OK'
        BEGIN
            ROLLBACK TRANSACTION;   -- khong co gi da ghi (hoac huy THANH_TOAN vua ghi), chi nha khoa.
            IF @MaKetQua <> 'DA_GHI_NHAN' SET @MaThanhToan = NULL;
        END
        ELSE
        BEGIN
            /* 4. Ghi THANH_TOAN tien mat (QR: sp_GhiNhanThanhToan da ghi THANH_TOAN va HOA_DON). */
            IF @PhuongThuc = N'Tiền mặt'
            BEGIN
                INSERT dbo.THANH_TOAN (MaHoaDon, MaNhanVien, PhuongThuc, SoTien, ThoiGianThanhToan, MaGiaoDich, TrangThai)
                VALUES (@MaHoaDon, @MaNhanVien, N'Tiền mặt', @TongHoaDon, @LucNay, NULL, N'Thành công');
                SET @MaThanhToan = CONVERT(INT, SCOPE_IDENTITY());
                UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán', NgayXuat = @LucNay WHERE MaHoaDon = @MaHoaDon;
            END;

            /* 5. Ho so ve: phai co ve "Chưa xuất", cung mot suat, co TienThucTra, chua ve nao "Đã xuất". */
            DECLARE @SoVeChuaXuat INT, @SoVeLoi INT, @SoSuat INT, @MaSuat INT, @TienVe DECIMAL(18,2);
            SELECT @SoVeChuaXuat = SUM(CASE WHEN TrangThai = N'Chưa xuất' THEN 1 ELSE 0 END),
                   @SoVeLoi = SUM(CASE WHEN TrangThai = N'Đã xuất'
                                        OR (TrangThai = N'Chưa xuất' AND TienThucTra IS NULL) THEN 1 ELSE 0 END),
                   @TienVe = SUM(CASE WHEN TrangThai = N'Chưa xuất' THEN ISNULL(TienThucTra, 0) ELSE 0 END)
            FROM dbo.VE WITH (UPDLOCK, HOLDLOCK) WHERE MaDatVe = @MaDatVe;
            SELECT @SoSuat = COUNT(DISTINCT MaSuatChieu), @MaSuat = MIN(MaSuatChieu)
            FROM dbo.VE WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';

            IF ISNULL(@SoVeChuaXuat, 0) = 0 OR ISNULL(@SoVeLoi, 0) > 0 OR @SoSuat <> 1
                SET @MaKetQua = 'PHIEU_KHONG_CO_VE_HOP_LE';
            ELSE
            BEGIN
                UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán' WHERE MaDatVe = @MaDatVe;

                -- Xuat ve va chot ghe 1 -> 2 qua hop dong TV1. Phieu Online tam chot giong phieu quay;
                -- thay bang hop dong cap nhat phieu/ve cua TV2 khi nhom chot.
                DECLARE @GheBan rap.DanhSachGheGiu;
                UPDATE dbo.VE SET TrangThai = N'Đã xuất', ThoiGianXuat = @LucNay
                OUTPUT INSERTED.MaGhe INTO @GheBan (MaGhe)
                WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';

                IF (SELECT COUNT(*) FROM @GheBan) <> @SoVeChuaXuat
                    SET @MaKetQua = 'PHIEU_KHONG_CO_VE_HOP_LE';   -- xuat thieu ve
                ELSE
                BEGIN
                    DECLARE @KqGhe VARCHAR(32), @GheLoi NVARCHAR(500);
                    EXEC rap.sp_BanGhe @MaSuatChieu = @MaSuat, @DanhSachGhe = @GheBan,
                         @MaKetQua = @KqGhe OUTPUT, @DanhSachGheLoi = @GheLoi OUTPUT, @TraVeResultSet = 0;
                    IF ISNULL(@KqGhe, '') <> 'OK'
                        SELECT @MaKetQua = ISNULL(@KqGhe, 'GHE_CHUA_GIU'), @ChiTiet = @GheLoi;
                END;
            END;

            /* 6. Mon kem: chot don "Chờ thanh toán" (da tru kho luc them mon, khong tru lan hai).
                  Don "Đã thanh toán"/"Đã giao" gan vao hoa don chua thu la du lieu sai: hoan tac. */
            IF @MaKetQua = 'OK'
            BEGIN
                DECLARE @TienMon DECIMAL(18,2), @SoDonSai INT;
                SELECT @TienMon = SUM(CASE WHEN TrangThai = N'Chờ thanh toán' THEN TongTien ELSE 0 END),
                       @SoDonSai = SUM(CASE WHEN TrangThai IN (N'Đã thanh toán', N'Đã giao') THEN 1 ELSE 0 END)
                FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

                IF ISNULL(@SoDonSai, 0) > 0
                    SET @MaKetQua = 'DON_MON_KHONG_HOP_LE';
                ELSE IF @TienVe + ISNULL(@TienMon, 0) <> @TongHoaDon
                    SET @MaKetQua = 'TONG_TIEN_KHONG_KHOP';   -- tong hoa don = tien thuc tra cua ve + tien mon
                ELSE
                    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã thanh toán'
                    WHERE MaHoaDon = @MaHoaDon AND TrangThai = N'Chờ thanh toán';
            END;

            IF @MaKetQua = 'OK'
            BEGIN
                SET @TienThoi = CASE WHEN @PhuongThuc = N'Tiền mặt' THEN @SoTienKhachDua - @TongHoaDon ELSE 0 END;
                COMMIT TRANSACTION;
            END
            ELSE
            BEGIN
                ROLLBACK TRANSACTION;   -- hoan tac THANH_TOAN, HOA_DON, DAT_VE, VE, ghe, mon.
                SELECT @MaThanhToan = NULL, @TienThoi = NULL;
            END;
        END;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE N'%MaGiaoDich%' SET @MaKetQua = 'MA_GIAO_DICH_TRUNG';
        ELSE IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE N'%UX_THANH_TOAN_ThanhCong%' SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE THROW;
        SELECT @MaThanhToan = NULL, @TongThanhToan = NULL, @TienThoi = NULL, @ChiTiet = NULL, @KetQuaHoan = NULL;
    END CATCH;

    -- Ngoai pham vi quyen: khong tra so tien, ma thanh toan, ma giao dich, trang thai hoan.
    IF @MaKetQua IN ('KHONG_CO_QUYEN', 'KHONG_TIM_THAY_PHIEU')
        SELECT @MaThanhToan = NULL, @TongThanhToan = NULL, @TienThoi = NULL, @ChiTiet = NULL,
               @KetQuaHoan = NULL, @MaGiaoDich = NULL;

    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon, @MaThanhToan AS MaThanhToan,
           @TongThanhToan AS TongThanhToan, @TienThoi AS TienThoi, @ChiTiet AS ChiTiet,
           @MaGiaoDich AS MaGiaoDich, @KetQuaHoan AS KetQuaHoan;
END;
GO

/* ---------- BV7: tu huy phieu quay qua han (API chay dinh ky) ----------
   Moi phieu mot giao tac rieng; DEADLOCK_PRIORITY LOW de neu gap thanh toan thi job la ben bi chon huy;
   READPAST bo qua phieu dang duoc thanh toan (se quet lai o lan sau). */
CREATE OR ALTER PROCEDURE quay.sp_TuHuyPhieuQuaHan
    @SoPhieuToiDa INT = 100
AS
BEGIN
    SET NOCOUNT ON;
    SET DEADLOCK_PRIORITY LOW;

    DECLARE @SoDaHuy INT = 0, @SoLoi INT = 0, @MaHoaDon INT, @MaTruoc INT = 0, @Kq VARCHAR(32);
    WHILE @SoDaHuy + @SoLoi < @SoPhieuToiDa
    BEGIN
        SET @MaHoaDon = NULL;
        SELECT TOP (1) @MaHoaDon = MaHoaDon
        FROM dbo.DAT_VE WITH (READPAST)
        WHERE KenhDat = N'Quầy' AND TrangThai = N'Đang giữ chỗ'
          AND ThoiGianHetHan <= quay.fn_BayGio() AND MaHoaDon > @MaTruoc
        ORDER BY MaHoaDon;
        IF @MaHoaDon IS NULL BREAK;
        SET @MaTruoc = @MaHoaDon;

        BEGIN TRY
            EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @MaHoaDon, @MaNhanVien = NULL, @LyDo = N'Hết hạn',
                 @MaKetQua = @Kq OUTPUT;
            IF @Kq = 'OK' SET @SoDaHuy += 1;
            ELSE IF @Kq IN ('TRA_GHE_THAT_BAI', 'HOAN_KHO_THAT_BAI', 'DON_MON_KHONG_HOP_LE')
                SET @SoLoi += 1;   -- phieu giu nguyen, quet lai lan sau.
        END TRY
        BEGIN CATCH
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            SET @SoLoi += 1;   -- 1205/1222: phieu dang duoc thanh toan, de lan quet sau.
        END CATCH;
    END;

    SELECT @SoDaHuy AS SoPhieuDaHuy, @SoLoi AS SoPhieuBoQua;
END;
GO

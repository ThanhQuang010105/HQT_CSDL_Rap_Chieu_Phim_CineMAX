USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* Noi bo: huy don mon mua kem cua mot hoa don va hoan kho DUNG MOT LAN
   Chi xu ly don "Chờ thanh toán"; don da huy -> khong lam gi (goi lai an toan).
   So luong hoan = (Bán - Hoàn trả) da ghi theo tung dong don, ke ca khi cong thuc combo da doi.
   Chi duoc goi ben trong giao tac cua sp_XuLyHuyPhieu hoac sp_XuLyHuySuat: ben goi commit / rollback. */
CREATE OR ALTER PROCEDURE quay.sp_HuyDonMonKemVe
    @MaHoaDon INT,
    @MaNhanVien INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MaDonHang INT, @TrangThai NVARCHAR(20), @MaCumRap INT;
    DECLARE @CanHoan TABLE (MaChiTiet INT NOT NULL, MaSanPham INT NOT NULL, SoLuong INT NOT NULL,
                            PRIMARY KEY (MaChiTiet, MaSanPham));

    SELECT @MaDonHang = MaDonHang, @TrangThai = TrangThai, @MaCumRap = MaCumRap
    FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK)
    WHERE MaHoaDon = @MaHoaDon;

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
        DECLARE @MaSanPham INT = (SELECT MIN(MaSanPham) FROM @CanHoan), @Ton INT;
        WHILE @MaSanPham IS NOT NULL
        BEGIN
            SELECT @Ton = SoLuongTon FROM dbo.TON_KHO WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @MaCumRap AND MaSanPham = @MaSanPham;
            SELECT @MaSanPham = MIN(MaSanPham) FROM @CanHoan WHERE MaSanPham > @MaSanPham;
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

/* ---------- Noi bo: huy mot phieu quay chua thanh toan (nhan vien huy hoac het han) ----------
   Mot giao tac: HOA_DON + DAT_VE -> @LyDo, VE -> "Đã hủy", tra ghe 1 -> 0, huy mon kem + hoan kho.
   Khong tra result set (de goi long trong thu tuc khac). @MaKetQua:
     OK, DA_XU_LY (phieu da huy/het han truoc do), KHONG_TIM_THAY_PHIEU, KHONG_PHAI_PHIEU_QUAY,
     PHIEU_DA_THANH_TOAN, CHUA_HET_HAN, DU_LIEU_KHONG_HOP_LE,
     TRA_GHE_THAT_BAI (rap.sp_TraGhe khong tra OK hoac tra thieu ghe: hoan tac, phieu giu nguyen).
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

        -- Thu tu khoa chung: HOA_DON truoc, DAT_VE sau.
        SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan, @Kenh = KenhDat
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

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
                EXEC quay.sp_HuyDonMonKemVe @MaHoaDon = @MaHoaDon, @MaNhanVien = @MaNhanVien;

                UPDATE dbo.DAT_VE SET TrangThai = @LyDo WHERE MaDatVe = @MaDatVe;
                UPDATE dbo.HOA_DON SET TrangThai = N'Đã hủy' WHERE MaHoaDon = @MaHoaDon;
            END;
        END;

        IF @MaKetQua = 'TRA_GHE_THAT_BAI'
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

/* ---------- BV5: xac nhan thanh toan tai quay ----------
   @PhuongThuc: 'Tiền mặt' (bat buoc @SoTienKhachDua >= tong) hoac 'QR' (@MaGiaoDich tuy chon).
   Mot giao tac: THANH_TOAN "Thành công"; HOA_DON + DAT_VE "Đã thanh toán"; ghe 1 -> 2;
   VE "Đã xuất"; don mon kem "Đã thanh toán".
   Neu luc khoa phieu da qua han: huy phieu (nhu BV7) trong cung giao tac, tra PHIEU_HET_HAN.
   QR ma tien ve khi phieu da het han hoac da huy: ghi HOAN_GIAO_DICH_TRE "Chờ duyệt" de hoan lai cho khach.
   Ma ket qua: OK, THANH_TOAN_KHONG_HOP_LE, KHONG_CO_QUYEN, KHONG_TIM_THAY_PHIEU, PHIEU_DA_THANH_TOAN,
     PHIEU_DA_HUY, PHIEU_HET_HAN, TIEN_KHACH_DUA_KHONG_DU, MA_GIAO_DICH_TRUNG, GHE_CHUA_GIU,
     TRA_GHE_THAT_BAI (phieu qua han nhung tra ghe loi: van tu choi thanh toan).
   Loi khoa (1205/1222) nem len de API thu lai. */
CREATE OR ALTER PROCEDURE quay.sp_XacNhanThanhToanQuay
    @MaHoaDon INT,
    @MaNhanVien INT,
    @MaCumRap INT,
    @PhuongThuc NVARCHAR(20),
    @SoTienKhachDua DECIMAL(18,2) = NULL,
    @MaGiaoDich VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaThanhToan INT = NULL, @TienThoi DECIMAL(18,2) = NULL,
            @TongThanhToan DECIMAL(18,2) = NULL, @ChiTiet NVARCHAR(500) = NULL;

    IF @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Tiền mặt', N'QR')
       OR (@PhuongThuc = N'Tiền mặt' AND (@SoTienKhachDua IS NULL OR @SoTienKhachDua <= 0))
        SET @MaKetQua = 'THANH_TOAN_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    SET @MaGiaoDich = NULLIF(LTRIM(RTRIM(@MaGiaoDich)), '');
    IF @PhuongThuc = N'QR' AND @MaGiaoDich IS NULL
        SET @MaGiaoDich = CONCAT('QR-QUAY-', @MaHoaDon);   -- co dinh theo hoa don: bao lai khong tao yeu cau hoan thu hai.
    IF @PhuongThuc = N'Tiền mặt' SET @MaGiaoDich = NULL;

    IF @MaKetQua = 'OK'
    BEGIN TRY
        BEGIN TRANSACTION;

        /* Khoa theo thu tu chung HOA_DON -> DAT_VE (sua Deadlock voi job het han). */
        DECLARE @TrangThaiHD NVARCHAR(20), @MaDatVe INT, @TrangThaiDV NVARCHAR(30), @HetHan DATETIME2(0),
                @Kenh NVARCHAR(10), @MaCumRapPhieu INT;
        SELECT @TrangThaiHD = TrangThai, @TongThanhToan = TongThanhToan
        FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan, @Kenh = KenhDat
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT TOP (1) @MaCumRapPhieu = pc.MaCumRap
        FROM dbo.VE v JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE v.MaDatVe = @MaDatVe;

        -- Xet han theo gio SAU khi giu du khoa HOA_DON + DAT_VE (khong dung gio luc bam nut):
        -- neu phai cho khoa ma phieu het han trong luc cho thi khong duoc thanh toan.
        SET @LucNay = quay.fn_BayGio();

        IF @MaDatVe IS NULL OR @Kenh <> N'Quầy' OR @MaCumRapPhieu <> @MaCumRap
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @TrangThaiDV = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán'
            SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE IF @TrangThaiDV = N'Đã hủy'
            SET @MaKetQua = 'PHIEU_DA_HUY';
        ELSE IF @TrangThaiDV = N'Hết hạn' OR (@TrangThaiDV = N'Đang giữ chỗ' AND @LucNay >= @HetHan)
            SET @MaKetQua = 'PHIEU_HET_HAN';
        ELSE IF @TrangThaiDV <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán'
            SET @MaKetQua = 'PHIEU_DA_HUY';
        ELSE IF @PhuongThuc = N'Tiền mặt' AND @SoTienKhachDua < @TongThanhToan
            SET @MaKetQua = 'TIEN_KHACH_DUA_KHONG_DU';   -- man hinh tu tinh tien thieu tu TongThanhToan.

        IF @MaKetQua IN ('PHIEU_HET_HAN', 'PHIEU_DA_HUY')
        BEGIN
            -- Phieu qua han: huy ngay trong giao tac nay (idempotent neu job da huy truoc).
            DECLARE @KqHuy VARCHAR(32) = 'OK';
            IF @MaKetQua = 'PHIEU_HET_HAN' AND @TrangThaiDV = N'Đang giữ chỗ'
                EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @MaHoaDon, @MaNhanVien = NULL, @LyDo = N'Hết hạn',
                     @MaKetQua = @KqHuy OUTPUT;
            -- Tra ghe that bai: van tu choi thanh toan; phieu giu nguyen de job huy lai, bao ma rieng.
            IF @KqHuy = 'TRA_GHE_THAT_BAI'
                SELECT @MaKetQua = 'TRA_GHE_THAT_BAI',
                       @ChiTiet = N'Phiếu đã quá hạn nhưng chưa trả được ghế. Hệ thống sẽ hủy lại phiếu.';
            -- Tien QR ve khi phieu da het han / da huy: ghi nhan de quan ly duyet hoan toan bo.
            IF @PhuongThuc = N'QR' AND @TongThanhToan > 0
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaGiaoDich)
                   AND NOT EXISTS (SELECT 1 FROM dbo.THANH_TOAN WHERE MaGiaoDich = @MaGiaoDich)
                    INSERT dbo.HOAN_GIAO_DICH_TRE (MaGiaoDich, MaHoaDon, PhuongThuc, SoTienDaThu, TrangThai, ThoiGianTiepNhan)
                    VALUES (@MaGiaoDich, @MaHoaDon, N'QR', @TongThanhToan, N'Chờ duyệt', @LucNay);

                SET @ChiTiet = CONCAT(@ChiTiet + N' ',
                    CASE WHEN EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE
                                      WHERE MaGiaoDich = @MaGiaoDich AND MaHoaDon = @MaHoaDon)
                         THEN CONCAT(N'Đã ghi nhận giao dịch ', @MaGiaoDich, N' để hoàn tiền cho khách.')
                         ELSE CONCAT(N'Mã giao dịch ', @MaGiaoDich, N' đã dùng cho hóa đơn khác nên chưa ghi nhận.')
                    END);
            END;
            COMMIT TRANSACTION;
        END
        ELSE IF @MaKetQua <> 'OK'
            ROLLBACK TRANSACTION;
        ELSE
        BEGIN
            INSERT dbo.THANH_TOAN (MaHoaDon, MaNhanVien, PhuongThuc, SoTien, ThoiGianThanhToan, MaGiaoDich, TrangThai)
            VALUES (@MaHoaDon, @MaNhanVien, @PhuongThuc, @TongThanhToan, @LucNay, @MaGiaoDich, N'Thành công');
            SET @MaThanhToan = CONVERT(INT, SCOPE_IDENTITY());

            UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán', NgayXuat = @LucNay WHERE MaHoaDon = @MaHoaDon;
            UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán' WHERE MaDatVe = @MaDatVe;

            -- Xuat ve va chot ghe 1 -> 2 qua hop dong TV1 (mot phieu quay chi thuoc mot suat).
            DECLARE @GheBan rap.DanhSachGheGiu;
            UPDATE dbo.VE SET TrangThai = N'Đã xuất', ThoiGianXuat = @LucNay
            OUTPUT INSERTED.MaGhe INTO @GheBan (MaGhe)
            WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';

            IF EXISTS (SELECT 1 FROM @GheBan)   -- rap.sp_BanGhe tu choi danh sach rong.
            BEGIN
                DECLARE @MaSuat INT = (SELECT TOP (1) MaSuatChieu FROM dbo.VE WHERE MaDatVe = @MaDatVe);
                EXEC rap.sp_BanGhe @MaSuatChieu = @MaSuat, @DanhSachGhe = @GheBan,
                     @MaKetQua = @MaKetQua OUTPUT, @DanhSachGheLoi = @ChiTiet OUTPUT, @TraVeResultSet = 0;
            END;

            UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã thanh toán'
            WHERE MaHoaDon = @MaHoaDon AND TrangThai = N'Chờ thanh toán';

            IF @MaKetQua = 'OK'
            BEGIN
                SET @TienThoi = CASE WHEN @PhuongThuc = N'Tiền mặt' THEN @SoTienKhachDua - @TongThanhToan ELSE 0 END;
                COMMIT TRANSACTION;
            END
            ELSE
            BEGIN
                SET @MaThanhToan = NULL;
                ROLLBACK TRANSACTION;
            END;
        END;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE N'%MaGiaoDich%' SET @MaKetQua = 'MA_GIAO_DICH_TRUNG';
        ELSE IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE N'%UX_THANH_TOAN_ThanhCong%' SET @MaKetQua = 'PHIEU_DA_THANH_TOAN';
        ELSE THROW;
        SELECT @MaThanhToan = NULL, @TongThanhToan = NULL, @TienThoi = NULL, @ChiTiet = NULL;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon, @MaThanhToan AS MaThanhToan,
           @TongThanhToan AS TongThanhToan, @TienThoi AS TienThoi, @ChiTiet AS ChiTiet;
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
            ELSE IF @Kq = 'TRA_GHE_THAT_BAI' SET @SoLoi += 1;   -- phieu giu nguyen, quet lai lan sau.
        END TRY
        BEGIN CATCH
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            SET @SoLoi += 1;   -- 1205/1222: phieu dang duoc thanh toan, de lan quet sau.
        END CATCH;
    END;

    SELECT @SoDaHuy AS SoPhieuDaHuy, @SoLoi AS SoPhieuBoQua;
END;
GO

USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ---------- Huy mot hoac nhieu ve cua cung hoa don ----------
   Ket qua 1: MaKetQua, MaHoaDon, PhuongThucHoan, TongTienPhat, TongTienHoan, ChiTiet.
   Ket qua 2 (khi OK): tung ve da huy.
   Ma ket qua: OK, DU_LIEU_KHONG_HOP_LE, KHONG_CO_QUYEN, KHONG_TIM_THAY_PHIEU, PHIEU_CHUA_THANH_TOAN,
     VE_KHONG_HOP_LE, VE_KHONG_THE_HUY, SUAT_DA_BAT_DAU, TRA_GHE_THAT_BAI.
   Loi khoa (1205/1222) nem len de API thu lai. */
CREATE OR ALTER PROCEDURE quay.sp_HuyVeTaiQuay
    @MaHoaDon INT,
    @DanhSachVe quay.DanhSachMa READONLY,
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @ChiTiet NVARCHAR(500) = NULL, @PhuongThuc NVARCHAR(20) = NULL;
    DECLARE @DaHuy TABLE (MaVe INT PRIMARY KEY, MaHoanTien INT, TenGhe NVARCHAR(10), LoaiHuy NVARCHAR(30),
                          TienThucTra DECIMAL(18,2), TienPhat DECIMAL(18,2), TienHoan DECIMAL(18,2), TrangThai NVARCHAR(20));

    IF NOT EXISTS (SELECT 1 FROM @DanhSachVe)
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN
        BEGIN TRANSACTION;

        -- Thu tu khoa chung: SUAT_CHIEU -> HOA_DON -> DAT_VE -> VE (cung thu tu voi rap.sp_HuySuat).
        DECLARE @SuatKhoa INT;
        SELECT @SuatKhoa = MIN(v.MaSuatChieu)
        FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        WHERE d.MaHoaDon = @MaHoaDon;
        IF @SuatKhoa IS NOT NULL
            SELECT @SuatKhoa = MaSuatChieu FROM dbo.SUAT_CHIEU WITH (HOLDLOCK)
            WHERE MaSuatChieu = @SuatKhoa;

        DECLARE @TrangThaiHD NVARCHAR(20), @MaDatVe INT, @TrangThaiDV NVARCHAR(30), @MaThanhToan INT;
        SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT @MaThanhToan = MaThanhToan, @PhuongThuc = PhuongThuc
        FROM dbo.THANH_TOAN WHERE MaHoaDon = @MaHoaDon AND TrangThai = N'Thành công';

        DECLARE @Chon TABLE (MaVe INT PRIMARY KEY, MaDatVe INT, MaSuatChieu INT, MaGhe INT, TenGhe NVARCHAR(10),
                             TrangThai NVARCHAR(30), TienThucTra DECIMAL(18,2), BatDau DATETIME2(0), MaCumRap INT);
        INSERT @Chon (MaVe, MaDatVe, MaSuatChieu, MaGhe, TenGhe, TrangThai, TienThucTra, BatDau, MaCumRap)
        SELECT d.Ma, v.MaDatVe, v.MaSuatChieu, v.MaGhe, CONCAT(g.Hang, g.Cot), v.TrangThai, v.TienThucTra,
               sc.ThoiGianBatDau, pc.MaCumRap
        FROM @DanhSachVe d
        LEFT JOIN dbo.VE v WITH (UPDLOCK, HOLDLOCK) ON v.MaVe = d.Ma
        LEFT JOIN dbo.GHE g ON g.MaGhe = v.MaGhe
        LEFT JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        LEFT JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong;

        IF @MaDatVe IS NULL OR EXISTS (SELECT 1 FROM @Chon WHERE MaCumRap IS NULL OR MaCumRap <> @MaCumRap)
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @TrangThaiHD <> N'Đã thanh toán' OR @MaThanhToan IS NULL
            SET @MaKetQua = 'PHIEU_CHUA_THANH_TOAN';
        ELSE IF EXISTS (SELECT 1 FROM @Chon WHERE MaDatVe IS NULL OR MaDatVe <> @MaDatVe)
            SET @MaKetQua = 'VE_KHONG_HOP_LE';
        ELSE IF EXISTS (SELECT 1 FROM @Chon WHERE TrangThai <> N'Đã xuất')
            SELECT @MaKetQua = 'VE_KHONG_THE_HUY',
                   @ChiTiet = STRING_AGG(CONCAT(TenGhe, N' (', TrangThai, N')'), N', ')
            FROM @Chon WHERE TrangThai <> N'Đã xuất';
        ELSE IF EXISTS (SELECT 1 FROM @Chon WHERE @LucNay >= BatDau)
            SET @MaKetQua = 'SUAT_DA_BAT_DAU';

        IF @MaKetQua = 'OK'
        BEGIN
            -- Phat tinh tai thoi diem huy, tren tien thuc tra cua tung ve.
            INSERT dbo.HOAN_TIEN (MaVe, MaThanhToan, MaNhanVien, ThoiGianHuy, LoaiHuy, TienPhat, TienHoan, TrangThai, ThoiGianHoan)
            OUTPUT INSERTED.MaVe, INSERTED.MaHoanTien, INSERTED.LoaiHuy,
                   INSERTED.TienPhat, INSERTED.TienHoan, INSERTED.TrangThai
            INTO @DaHuy (MaVe, MaHoanTien, LoaiHuy, TienPhat, TienHoan, TrangThai)
            SELECT c.MaVe, @MaThanhToan, @MaNhanVien, @LucNay, p.LoaiHuy, p.TienPhat, p.TienHoan,
                   CASE WHEN p.TienHoan = 0 THEN N'Đã hoàn tiền' ELSE N'Chờ hoàn tiền' END,
                   CASE WHEN p.TienHoan = 0 THEN @LucNay END
            FROM @Chon c
            CROSS APPLY quay.fn_TinhPhatHuyVe(c.TienThucTra, c.BatDau, @LucNay) p;

            UPDATE d SET TenGhe = c.TenGhe, TienThucTra = c.TienThucTra
            FROM @DaHuy d JOIN @Chon c ON c.MaVe = d.MaVe;

            UPDATE v SET TrangThai = N'Đã hủy'
            FROM dbo.VE v JOIN @Chon c ON c.MaVe = v.MaVe;

            -- Tra ghe da ban 2 -> 0 qua hop dong TV1 (mot hoa don chi thuoc mot suat). Phai tra OK va DU so ghe
            -- da chon, neu khong thi hoan tac ca lan huy (khong ghi HOAN_TIEN khi ghe chua ve trong).
            DECLARE @GheTra rap.DanhSachGheGiu;
            INSERT @GheTra (MaGhe) SELECT MaGhe FROM @Chon;
            DECLARE @MaSuat INT = (SELECT TOP (1) MaSuatChieu FROM @Chon);
            DECLARE @KqGhe VARCHAR(32), @SoTra INT;
            EXEC rap.sp_TraGhe @MaSuatChieu = @MaSuat, @DanhSachGhe = @GheTra, @TrangThaiHopLe = 2,
                 @MaKetQua = @KqGhe OUTPUT, @SoGheDaTra = @SoTra OUTPUT, @TraVeResultSet = 0;
            IF ISNULL(@KqGhe, '') <> 'OK' OR ISNULL(@SoTra, 0) <> (SELECT COUNT(*) FROM @Chon)
                SET @MaKetQua = 'TRA_GHE_THAT_BAI';

            IF @MaKetQua = 'OK'
            BEGIN
                -- Huy het ve thi phieu dat ve cung ket thuc.
                IF NOT EXISTS (SELECT 1 FROM dbo.VE WHERE MaDatVe = @MaDatVe AND TrangThai <> N'Đã hủy')
                    UPDATE dbo.DAT_VE SET TrangThai = N'Đã hủy' WHERE MaDatVe = @MaDatVe;

                COMMIT TRANSACTION;
            END
            ELSE
            BEGIN
                DELETE @DaHuy;   -- bien bang khong bi ROLLBACK: xoa de khong tra so tien hoan sai.
                ROLLBACK TRANSACTION;
            END;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END;

    SELECT @MaKetQua AS MaKetQua, @MaHoaDon AS MaHoaDon, @PhuongThuc AS PhuongThucHoan,
           (SELECT SUM(TienPhat) FROM @DaHuy) AS TongTienPhat,
           (SELECT SUM(TienHoan) FROM @DaHuy) AS TongTienHoan, @ChiTiet AS ChiTiet;
    IF @MaKetQua = 'OK'
        SELECT MaVe, MaHoanTien, TenGhe, LoaiHuy, TienThucTra, TienPhat, TienHoan, TrangThai AS TrangThaiHoan
        FROM @DaHuy ORDER BY TenGhe;
END;
GO

/* ---------- Xac nhan da hoan tien cho DUNG cac khoan nhan vien da doi chieu ----------
   Tien mat: nhan vien da dua tien cho khach. Vi/the/QR: cong (mo phong) da bao hoan.
   @DanhSachHoanTien: cac MaHoanTien dang hien tren man hinh; @TongTienDaDoiChieu: tong tien cua cac khoan do.
   Khoan phat sinh sau khi mo phieu khong nam trong danh sach nen van "Chờ hoàn tiền".
   Goi lai khi ca danh sach da hoan -> OK, SoDongCapNhat = 0.
   Ma ket qua: OK, DU_LIEU_KHONG_HOP_LE, KHONG_CO_QUYEN,
     KHOAN_HOAN_DA_THAY_DOI (co khoan khong thuoc hoa don, da duoc hoan mot phan, hoac tong tien lech).
   Loi khoa (1205/1222) nem len de API thu lai. */
CREATE OR ALTER PROCEDURE quay.sp_XacNhanDaHoanTien
    @MaHoaDon INT,
    @DanhSachHoanTien quay.DanhSachMa READONLY,
    @TongTienDaDoiChieu DECIMAL(18,2),
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @Chon TABLE (MaHoanTien INT PRIMARY KEY, TienHoan DECIMAL(18,2), TrangThai NVARCHAR(20));
    DECLARE @CapNhat TABLE (MaHoanTien INT PRIMARY KEY, TienHoan DECIMAL(18,2));

    IF NOT EXISTS (SELECT 1 FROM @DanhSachHoanTien) OR @TongTienDaDoiChieu IS NULL
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Bán vé' AND MaCumRap = @MaCumRap
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN
        BEGIN TRANSACTION;

        -- UPDLOCK giu den het giao tac: hai quay cung bam thi quay sau doc thay "Đã hoàn tiền".
        INSERT @Chon (MaHoanTien, TienHoan, TrangThai)
        SELECT ht.MaHoanTien, ht.TienHoan, ht.TrangThai
        FROM @DanhSachHoanTien ds
        JOIN dbo.HOAN_TIEN ht WITH (UPDLOCK, HOLDLOCK) ON ht.MaHoanTien = ds.Ma
        JOIN dbo.VE v ON v.MaVe = ht.MaVe
        JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
        JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE d.MaHoaDon = @MaHoaDon AND pc.MaCumRap = @MaCumRap;

        IF (SELECT COUNT(*) FROM @Chon) <> (SELECT COUNT(*) FROM @DanhSachHoanTien)
            SET @MaKetQua = 'KHOAN_HOAN_DA_THAY_DOI';
        ELSE IF (SELECT SUM(TienHoan) FROM @Chon) <> @TongTienDaDoiChieu
            OR (EXISTS (SELECT 1 FROM @Chon WHERE TrangThai = N'Chờ hoàn tiền')
                AND EXISTS (SELECT 1 FROM @Chon WHERE TrangThai <> N'Chờ hoàn tiền'))
            SET @MaKetQua = 'KHOAN_HOAN_DA_THAY_DOI';

        IF @MaKetQua = 'OK'
            UPDATE ht SET TrangThai = N'Đã hoàn tiền', ThoiGianHoan = quay.fn_BayGio()
            OUTPUT INSERTED.MaHoanTien, INSERTED.TienHoan INTO @CapNhat
            FROM dbo.HOAN_TIEN ht
            JOIN @Chon c ON c.MaHoanTien = ht.MaHoanTien
            WHERE ht.TrangThai = N'Chờ hoàn tiền';

        COMMIT TRANSACTION;   -- ma loi thi chua ghi gi.
    END;

    SELECT @MaKetQua AS MaKetQua, COUNT(*) AS SoDongCapNhat, COALESCE(SUM(TienHoan), 0) AS TongTienHoan FROM @CapNhat;
END;
GO

/* ---------- Phan hoa don cua quay khi quan ly huy suat / chuyen phong ----------
   Duoc goi tu rap.sp_HuySuat va rap.sp_ChuyenPhong.
   Phai goi TRUOC datve.sp_HuyVeTheoSuat (luc ve con "Chưa xuất"/"Đã xuất"),
   trong giao tac cua rap: thu tuc khong tu COMMIT/ROLLBACK, loi nem len cho ben goi.
   Hoa don chua thu: huy mon kem + hoan kho DUNG MOT LAN, HOA_DON -> "Đã hủy".
     Hoan kho that bai (thieu dong TON_KHO) hoac don mon sai trang thai: THROW 51010 de rap.sp_HuySuat /
     rap.sp_ChuyenPhong ROLLBACK ca giao tac (khong huy suat khi chua hoan duoc kho).
   Hoa don da thu: moi ve con hieu luc cua suat mot dong HOAN_TIEN "Hủy suất (sự cố)",
     khong phat, hoan du TienThucTra. Khong hoan tien mon.
     Mon "Đã thanh toán" (chua giao): giu phieu va ton kho, khach nhan bang ma hoa don cu tai dung rap.
     Mon "Đã giao": giu nguyen.
   VE, DAT_VE va ghe do datve / rap xu ly. */
CREATE OR ALTER PROCEDURE quay.sp_XuLyHuySuat
    @MaSuatChieu INT,
    @MaNhanVien INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @@TRANCOUNT = 0
        THROW 50000, N'quay.sp_XuLyHuySuat phải được gọi trong giao tác hủy suất.', 1;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @HoaDon TABLE (MaHoaDon INT PRIMARY KEY);
    INSERT @HoaDon (MaHoaDon)
    SELECT DISTINCT d.MaHoaDon
    FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
    WHERE v.MaSuatChieu = @MaSuatChieu AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất');

    DECLARE @MaHoaDon INT = (SELECT MIN(MaHoaDon) FROM @HoaDon), @TrangThaiHD NVARCHAR(20), @MaDatVe INT,
            @KqMon VARCHAR(32), @ThongBaoLoi NVARCHAR(2048);
    WHILE @MaHoaDon IS NOT NULL
    BEGIN
        -- Thu tu khoa chung: HOA_DON -> DAT_VE.
        SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        SELECT @MaDatVe = MaDatVe FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

        IF @TrangThaiHD = N'Chờ thanh toán'
        BEGIN
            SET @KqMon = 'OK';
            EXEC quay.sp_HuyDonMonKemVe @MaHoaDon = @MaHoaDon, @MaNhanVien = @MaNhanVien,
                 @BaoLoiHoanKho = 1, @MaKetQua = @KqMon OUTPUT;
            -- Chua hoan duoc kho (hoac don mon sai trang thai): bao loi de giao tac huy suat ROLLBACK.
            IF ISNULL(@KqMon, '') <> 'OK'
            BEGIN
                SET @ThongBaoLoi = CONCAT(N'Không hủy được suất ', @MaSuatChieu, N': món kèm của hóa đơn HD-', @MaHoaDon,
                                          N' chưa hoàn được kho (', ISNULL(@KqMon, 'NULL'), N').');
                THROW 51010, @ThongBaoLoi, 1;
            END;
            UPDATE dbo.HOA_DON SET TrangThai = N'Đã hủy' WHERE MaHoaDon = @MaHoaDon;
        END
        ELSE IF @TrangThaiHD = N'Đã thanh toán'
            INSERT dbo.HOAN_TIEN (MaVe, MaThanhToan, MaNhanVien, ThoiGianHuy, LoaiHuy, TienPhat, TienHoan, TrangThai, ThoiGianHoan)
            SELECT v.MaVe, t.MaThanhToan, @MaNhanVien, @LucNay, N'Hủy suất (sự cố)', 0, v.TienThucTra,
                   CASE WHEN v.TienThucTra = 0 THEN N'Đã hoàn tiền' ELSE N'Chờ hoàn tiền' END,
                   CASE WHEN v.TienThucTra = 0 THEN @LucNay END
            FROM dbo.VE v
            JOIN dbo.THANH_TOAN t ON t.MaHoaDon = @MaHoaDon AND t.TrangThai = N'Thành công'
            WHERE v.MaDatVe = @MaDatVe AND v.MaSuatChieu = @MaSuatChieu
              AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')
              AND NOT EXISTS (SELECT 1 FROM dbo.HOAN_TIEN h WHERE h.MaVe = v.MaVe);

        SELECT @MaHoaDon = MIN(MaHoaDon) FROM @HoaDon WHERE MaHoaDon > @MaHoaDon;
    END;
END;
GO

PRINT N'quay/04: da cai huy ve tai quay, xac nhan hoan tien va xu ly huy suat.';
GO

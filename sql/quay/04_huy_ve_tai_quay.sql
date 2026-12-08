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
    ELSE IF NOT EXISTS (SELECT 1 FROM quay.fn_PhienNhanVien(@MaNhanVien) WHERE LoaiNV = N'Bán vé' AND MaCumRap = @MaCumRap)
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN
        BEGIN TRANSACTION;

        -- Thu tu khoa chung: HOA_DON -> DAT_VE -> VE.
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

/* ---------- Xac nhan da hoan tien cho cac ve da huy cua mot hoa don ----------
   Tien mat: nhan vien da dua tien cho khach. Vi/the/QR: cong (mo phong) da bao hoan.
   Goi lai khi khong con dong cho hoan -> OK, SoDongCapNhat = 0. */
CREATE OR ALTER PROCEDURE quay.sp_XacNhanDaHoanTien
    @MaHoaDon INT,
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @CapNhat TABLE (MaHoanTien INT PRIMARY KEY, TienHoan DECIMAL(18,2));

    IF NOT EXISTS (SELECT 1 FROM quay.fn_PhienNhanVien(@MaNhanVien) WHERE LoaiNV = N'Bán vé' AND MaCumRap = @MaCumRap)
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    -- Mot cau UPDATE da la mot giao tac: hai lan bam cung luc thi lan sau khong con dong "Chờ hoàn tiền".
    IF @MaKetQua = 'OK'
        UPDATE ht SET TrangThai = N'Đã hoàn tiền', ThoiGianHoan = quay.fn_BayGio()
        OUTPUT INSERTED.MaHoanTien, INSERTED.TienHoan INTO @CapNhat
        FROM dbo.HOAN_TIEN ht WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.VE v ON v.MaVe = ht.MaVe
        JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
        JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE d.MaHoaDon = @MaHoaDon AND pc.MaCumRap = @MaCumRap AND ht.TrangThai = N'Chờ hoàn tiền';

    SELECT @MaKetQua AS MaKetQua, COUNT(*) AS SoDongCapNhat, COALESCE(SUM(TienHoan), 0) AS TongTienHoan FROM @CapNhat;
END;
GO

PRINT N'quay/04: da cai huy ve tai quay va xac nhan hoan tien.';
GO

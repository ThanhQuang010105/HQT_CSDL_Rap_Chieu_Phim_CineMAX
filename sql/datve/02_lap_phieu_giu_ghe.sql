/* =====================================================================
   CineMaxDB - Thu tuc Lap phieu dat ve va Giu ghe (TV2 - Giao tac 1, PA2)
   Phu trach: TV2 (schema datve), goi hop dong giu ghe rap.sp_GiuGhe (TV1).
   Chay SAU 01_taoCSDL.sql, rap/01_giu_ghe.sql va datve/01_khach_hang_va_suat_mau.sql.

   Quy uoc PA2 (doc tu dbo.THAM_SO_HE_THONG):
     - Ghe Thuong: GiaVe
     - Ghe VIP:    GiaVe + PhuThuGheVIP (mac dinh +20.000)
     - Ghe Doi:    ROUND(GiaVe * HeSoGheDoi, 0) (mac dinh x2; tinh 1 ve)
   Han thanh toan thong nhat cho ca Online va Quay:
     - min(ThoiGianDat + ThoiGianGiuGhe, ThoiGianHetHanDangKy)
   Ho tro giao tac long nhau (khi TV3 goi trong giao tac ban ve tai quay):
     - Dung @TuMoGiaoTac + SAVE TRANSACTION de khong lam hong giao tac ngoai.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

IF TYPE_ID(N'datve.DanhSachGheDat') IS NULL
    EXEC(N'CREATE TYPE datve.DanhSachGheDat AS TABLE (
        MaGhe INT NOT NULL PRIMARY KEY
    );');
GO

/* ---------- 1. Doc danh sach suat chieu dang mo ban ---------- */
CREATE OR ALTER PROCEDURE datve.sp_DocDanhSachSuatMoBan
    @MaCumRap INT = NULL,
    @MaPhim INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);
    DECLARE @PhuThuGheVIP DECIMAL(18,2) = COALESCE((SELECT CAST(GiaTri AS DECIMAL(18,2)) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhuThuGheVIP'), 20000);
    DECLARE @HeSoGheDoi DECIMAL(18,4) = COALESCE((SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'HeSoGheDoi'), 2);

    SELECT sc.MaSuatChieu,
           sc.MaPhim, p.TenPhim, p.ThoiLuong, p.GioiHanTuoi, p.TheLoai,
           cr.MaCumRap, cr.TenCumRap,
           pc.MaPhong, pc.TenPhong, pc.LoaiPhong,
           sc.ThoiGianBatDau, sc.ThoiGianKetThuc,
           moc.MocDongBan AS ThoiGianHetHanDangKy,
           bg.GiaVe AS GiaVeCoBan,
           @PhuThuGheVIP AS PhuThuGheVIP,
           @HeSoGheDoi AS HeSoGheDoi,
           ISNULL(ghe.SoGheTrong, 0) AS SoGheTrong,
           ISNULL(ghe.TongSoGhe, 0) AS TongSoGhe,
           cr.ThanhPho
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
    JOIN dbo.BANG_GIA bg ON bg.MaGia = sc.MaGia
    CROSS APPLY (VALUES (
        CASE
            WHEN sc.ThoiGianHetHanDangKy < DATEADD(MINUTE, -@PhutDongBan, sc.ThoiGianBatDau)
                THEN sc.ThoiGianHetHanDangKy
            ELSE DATEADD(MINUTE, -@PhutDongBan, sc.ThoiGianBatDau)
        END
    )) moc(MocDongBan)
    OUTER APPLY (
        SELECT SUM(CASE WHEN ttg.TrangThaiGhe = 0 AND g.TrangThai = N'Hoạt động' THEN 1 ELSE 0 END) AS SoGheTrong,
               COUNT(*) AS TongSoGhe
        FROM dbo.TRANG_THAI_GHE ttg
        JOIN dbo.GHE g ON g.MaGhe = ttg.MaGhe
        WHERE ttg.MaSuatChieu = sc.MaSuatChieu
    ) ghe
    WHERE sc.TrangThai = N'Mở bán'
      AND pc.TrangThai <> N'Bảo trì'
      AND @LucNay < moc.MocDongBan
      AND (@MaCumRap IS NULL OR cr.MaCumRap = @MaCumRap)
      AND (@MaPhim IS NULL OR sc.MaPhim = @MaPhim)
    ORDER BY sc.ThoiGianBatDau ASC, sc.MaSuatChieu ASC;
END;
GO

/* ---------- 2. Doc thong tin suat chieu va so do ghe theo thoi gian thuc ---------- */
CREATE OR ALTER PROCEDURE datve.sp_DocSuatVaSoDoGhe
    @MaSuatChieu INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @ThoiGianGiuGhe INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'ThoiGianGiuGhe'), 10);
    DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);
    DECLARE @VeToiDaMoiNgay INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'VeToiDaMoiNgay'), 6);
    DECLARE @PhuThuGheVIP DECIMAL(18,2) = COALESCE((SELECT CAST(GiaTri AS DECIMAL(18,2)) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhuThuGheVIP'), 20000);
    DECLARE @HeSoGheDoi DECIMAL(18,4) = COALESCE((SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'HeSoGheDoi'), 2);

    -- Doc gia co ban va ma phong 1 lan de dong nhat giua 2 tap ket qua (header va so do ghe).
    DECLARE @MaPhong INT, @GiaVeCoBan DECIMAL(18,2);
    SELECT @MaPhong = sc.MaPhong, @GiaVeCoBan = bg.GiaVe
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.BANG_GIA bg ON bg.MaGia = sc.MaGia
    WHERE sc.MaSuatChieu = @MaSuatChieu;

    IF @MaPhong IS NULL
    BEGIN
        SELECT 'KHONG_TIM_THAY_SUAT' AS MaKetQua;
        RETURN;
    END;

    -- Tap ket qua 1: Thong tin suat chieu & tham so tinh gia PA2
    SELECT CASE
               WHEN sc.TrangThai <> N'Mở bán' THEN 'SUAT_DA_HUY'
               WHEN pc.TrangThai = N'Bảo trì' THEN 'PHONG_BAO_TRI'
               WHEN @LucNay >= moc.MocDongBan THEN 'SUAT_DA_DONG_BAN'
               ELSE 'OK'
           END AS MaKetQua,
           sc.MaSuatChieu,
           sc.MaPhim, p.TenPhim, p.ThoiLuong, p.GioiHanTuoi,
           cr.MaCumRap, cr.TenCumRap,
           pc.MaPhong, pc.TenPhong, pc.LoaiPhong, pc.TrangThai AS TrangThaiPhong,
           sc.ThoiGianBatDau, sc.ThoiGianKetThuc,
           moc.MocDongBan AS ThoiGianHetHanDangKy,
           sc.TrangThai AS TrangThaiSuat,
           @GiaVeCoBan AS GiaVeCoBan,
           @PhuThuGheVIP AS PhuThuGheVIP,
           @HeSoGheDoi AS HeSoGheDoi,
           @ThoiGianGiuGhe AS ThoiGianGiuGhePhut,
           @VeToiDaMoiNgay AS VeToiDaMoiNgay,
           CAST(CASE WHEN sc.TrangThai = N'Mở bán' AND pc.TrangThai <> N'Bảo trì' AND @LucNay < moc.MocDongBan THEN 1 ELSE 0 END AS BIT) AS DangMoBan
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
    CROSS APPLY (VALUES (
        CASE
            WHEN sc.ThoiGianHetHanDangKy < DATEADD(MINUTE, -@PhutDongBan, sc.ThoiGianBatDau)
                THEN sc.ThoiGianHetHanDangKy
            ELSE DATEADD(MINUTE, -@PhutDongBan, sc.ThoiGianBatDau)
        END
    )) moc(MocDongBan)
    WHERE sc.MaSuatChieu = @MaSuatChieu;

    -- Tap ket qua 2: Danh sach ghe + gia da tinh theo PA2 (ep kieu DECIMAL(18,2))
    SELECT g.MaGhe,
           g.Hang,
           g.Cot,
           CONCAT(CAST(g.Hang AS NVARCHAR(2)), g.Cot) AS MaGheHienThi,
           g.LoaiGhe,
           CASE WHEN g.TrangThai = N'Bảo trì' THEN CAST(3 AS TINYINT) ELSE ttg.TrangThaiGhe END AS TrangThaiGhe,
           g.TrangThai AS TrangThaiGheGoc,
           CAST(CASE g.LoaiGhe
               WHEN N'VIP' THEN @GiaVeCoBan + @PhuThuGheVIP
               WHEN N'Đôi' THEN ROUND(@GiaVeCoBan * @HeSoGheDoi, 0)
               ELSE @GiaVeCoBan
           END AS DECIMAL(18,2)) AS GiaGhe
    FROM dbo.TRANG_THAI_GHE ttg
    JOIN dbo.GHE g ON g.MaGhe = ttg.MaGhe AND g.MaPhong = @MaPhong
    WHERE ttg.MaSuatChieu = @MaSuatChieu
    ORDER BY g.Hang ASC, g.Cot ASC;
END;
GO

/* ---------- 3. Doc the uu dai con hieu luc cua khach hang ---------- */
CREATE OR ALTER PROCEDURE datve.sp_DocTheUuDaiConHieuLuc
    @MaKhachHang INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    SELECT t.MaThe, t.MaLoaiThe, lt.TenLoaiThe, lt.TyLeGiam, t.NgayBatDau, t.NgayKetThuc
    FROM dbo.THE_UU_DAI t
    JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
    WHERE t.MaKhachHang = @MaKhachHang
      AND t.TrangThai = N'Còn hiệu lực'
      AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc
    ORDER BY lt.TyLeGiam DESC, t.MaThe ASC;
END;
GO

/* ---------- 4. Doc chi tiet phieu dat ve ---------- */
CREATE OR ALTER PROCEDURE datve.sp_DocChiTietPhieuDat
    @MaDatVe INT,
    @MaKhachHang INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @TimThay BIT = 0, @ChuPhieu INT = NULL;

    SELECT @TimThay = 1, @ChuPhieu = MaKhachHang
    FROM dbo.DAT_VE
    WHERE MaDatVe = @MaDatVe;

    IF @TimThay = 0
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua;
        RETURN;
    END;

    IF @MaKhachHang IS NOT NULL AND (@ChuPhieu IS NULL OR @ChuPhieu <> @MaKhachHang)
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    -- Tap ket qua 1: Thong tin chung cua phieu dat va hoa don cho
    SELECT TOP (1)
           'OK' AS MaKetQua,
           dv.MaDatVe,
           dv.MaHoaDon,
           dv.MaKhachHang,
           kh.HoTen AS TenKhachHang,
           kh.DienThoai,
           kh.Email,
           dv.MaNhanVien,
           dv.KenhDat,
           dv.TrangThai AS TrangThaiPhieu,
           hd.TrangThai AS TrangThaiHoaDon,
           dv.ThoiGianDat,
           dv.ThoiGianHetHan,
           CASE
               WHEN dv.TrangThai = N'Đang giữ chỗ' AND dv.ThoiGianHetHan > @LucNay
                   THEN DATEDIFF(SECOND, @LucNay, dv.ThoiGianHetHan)
               ELSE 0
           END AS SoGiayConLai,
           hd.MaThe,
           lt.TenLoaiThe,
           COALESCE(lt.TyLeGiam, CAST(0 AS DECIMAL(4,2))) AS TyLeGiam,
           hd.TongTienGoc,
           hd.TongGiam,
           hd.TongThanhToan,
           sc.MaSuatChieu,
           p.TenPhim,
           cr.TenCumRap,
           pc.TenPhong,
           pc.LoaiPhong,
           sc.ThoiGianBatDau,
           sc.ThoiGianKetThuc
    FROM dbo.DAT_VE dv
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
    LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = dv.MaKhachHang
    LEFT JOIN dbo.THE_UU_DAI t ON t.MaThe = hd.MaThe
    LEFT JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
    JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
    WHERE dv.MaDatVe = @MaDatVe
    ORDER BY v.MaVe ASC;

    -- Tap ket qua 2: Danh sach ve thuoc phieu
    SELECT v.MaVe,
           v.MaGhe,
           g.Hang,
           g.Cot,
           CONCAT(CAST(g.Hang AS NVARCHAR(2)), g.Cot) AS MaGheHienThi,
           g.LoaiGhe,
           v.GiaVeApDung,
           v.TienThucTra,
           v.TrangThai
    FROM dbo.VE v
    JOIN dbo.GHE g ON g.MaGhe = v.MaGhe
    WHERE v.MaDatVe = @MaDatVe
    ORDER BY g.Hang ASC, g.Cot ASC;
END;
GO

/* ---------- 5. Giao tac 1: Lap phieu dat ve & Giu ghe (dung chung Online va Quay) ---------- */
CREATE OR ALTER PROCEDURE datve.sp_TaoPhieuDat
    @KenhDat NVARCHAR(10) = N'Online',
    @MaKhachHang INT = NULL,
    @MaNhanVien INT = NULL,
    @MaSuatChieu INT,
    @MaThe INT = NULL,
    @DanhSachGhe datve.DanhSachGheDat READONLY,
    @HoTenKhachVangLai NVARCHAR(100) = NULL,
    @DienThoaiKhachVangLai CHAR(10) = NULL,
    @EmailKhachVangLai VARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @HomNay DATE = CAST(@LucNay AS DATE);
    DECLARE @SoGheChon INT = (SELECT COUNT(*) FROM @DanhSachGhe);

    -- 1. Kiem tra dau vao nhanh truoc khi mo giao tac
    IF @KenhDat IS NULL OR @KenhDat NOT IN (N'Online', N'Quầy')
       OR @MaSuatChieu IS NULL OR @MaSuatChieu <= 0
       OR @SoGheChon = 0
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    DECLARE @HoTenClean NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@HoTenKhachVangLai)), N'');
    DECLARE @DienThoaiClean VARCHAR(20) = NULLIF(LTRIM(RTRIM(@DienThoaiKhachVangLai)), '');
    DECLARE @EmailClean VARCHAR(100) = NULLIF(LTRIM(RTRIM(@EmailKhachVangLai)), '');
    DECLARE @CoThongTinVangLai BIT = CASE
        WHEN @HoTenClean IS NOT NULL OR @DienThoaiClean IS NOT NULL OR @EmailClean IS NOT NULL THEN 1
        ELSE 0
    END;

    IF @KenhDat = N'Online'
    BEGIN
        IF @MaNhanVien IS NOT NULL
        BEGIN
            SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                   CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
            RETURN;
        END;

        -- Cho phep khach vang lai giu ghe ngay tai Buoc 1 voi MaKhachHang = NULL (khi chua gui thong tin),
        -- sau do bo sung thong tin nguoi nhan ve tai Buoc 3 qua datve.sp_CapNhatKhachVangLaiPhieuDat.
        -- Neu da gui bat ky truong thong tin vang lai nao thi phai hop le day du.
        IF @MaKhachHang IS NULL AND @CoThongTinVangLai = 1
           AND (@HoTenClean IS NULL
                OR @DienThoaiClean IS NULL
                OR LEN(@DienThoaiClean) <> 10
                OR @DienThoaiClean NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]')
        BEGIN
            SELECT 'THONG_TIN_KHACH_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                   CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
            RETURN;
        END;
    END
    ELSE -- Kenh Quay
    BEGIN
        IF @MaNhanVien IS NULL OR NOT EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN
            WHERE MaNhanVien = @MaNhanVien AND TrangThai = N'Đang làm'
        )
        BEGIN
            SELECT 'KHONG_CO_QUYEN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                   CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
            RETURN;
        END;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @GheTrung NVARCHAR(500) = NULL;
    DECLARE @SoVeDaDatHomNay INT = NULL;
    DECLARE @VeToiDaMoiNgay INT = 6;
    DECLARE @MaDatVe INT = NULL;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION sp_TaoPhieuDat_Save;

        -- Doc tham so he thong trong giao tac (HOLDLOCK) de gia & han muc nhat quan suot phien.
        DECLARE @ThoiGianGiuGhe INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'ThoiGianGiuGhe'), 10);
        DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);
        SET @VeToiDaMoiNgay = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'VeToiDaMoiNgay'), 6);
        DECLARE @PhuThuGheVIP DECIMAL(18,2) = COALESCE((SELECT CAST(GiaTri AS DECIMAL(18,2)) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'PhuThuGheVIP'), 20000);
        DECLARE @HeSoGheDoi DECIMAL(18,4) = COALESCE((SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'HeSoGheDoi'), 2);

        IF @KenhDat = N'Online' AND @SoGheChon > @VeToiDaMoiNgay
        BEGIN
            SET @SoVeDaDatHomNay = 0;
            SET @MaKetQua = 'VUOT_HAN_MUC_VE';
        END;

        -- 2. Xac dinh & khoa dong khach hang (chong Phantom Read cho han muc 6 ve/ngay)
        IF @MaKetQua = 'OK' AND @MaKhachHang IS NOT NULL
        BEGIN
            DECLARE @TrangThaiTK NVARCHAR(20) = NULL;
            SELECT @TrangThaiTK = TrangThaiTaiKhoan
            FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
            WHERE MaKhachHang = @MaKhachHang;

            IF @TrangThaiTK IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_KHACH_HANG';
            ELSE IF @TrangThaiTK <> N'Hoạt động'
                SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
        END
        ELSE IF @MaKetQua = 'OK' AND @KenhDat = N'Online' AND @CoThongTinVangLai = 1
        BEGIN
            -- Khoa ung dung theo SDT de tranh 2 giao dich vang lai tao trung dong khach hang & tuan tu hoa dem ve
            DECLARE @KetQuaKhoa INT;
            DECLARE @TaiNguyenKhoa NVARCHAR(255) = CONCAT(N'datve.khach-vang-lai.', @DienThoaiClean);
            EXEC @KetQuaKhoa = sys.sp_getapplock
                @Resource = @TaiNguyenKhoa,
                @LockMode = 'Exclusive',
                @LockOwner = 'Transaction',
                @LockTimeout = 5000;

            IF @KetQuaKhoa < 0
                SET @MaKetQua = 'THU_LAI';
            ELSE IF @EmailClean IS NOT NULL AND EXISTS (
                SELECT 1 FROM dbo.KHACH_HANG WITH (HOLDLOCK)
                WHERE Email = @EmailClean AND TenDangNhap IS NOT NULL
            )
                SET @MaKetQua = 'EMAIL_DA_CO_TAI_KHOAN';
            ELSE
            BEGIN
                DECLARE @TrangThaiVangLai NVARCHAR(20) = NULL;

                IF @EmailClean IS NOT NULL
                BEGIN
                    SELECT TOP (1) @MaKhachHang = MaKhachHang,
                                   @TrangThaiVangLai = TrangThaiTaiKhoan
                    FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
                    WHERE TenDangNhap IS NULL AND Email = @EmailClean
                    ORDER BY MaKhachHang ASC;
                END;

                IF @MaKhachHang IS NULL
                BEGIN
                    SELECT TOP (1) @MaKhachHang = MaKhachHang,
                                   @TrangThaiVangLai = TrangThaiTaiKhoan
                    FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
                    WHERE TenDangNhap IS NULL AND DienThoai = @DienThoaiClean
                    ORDER BY MaKhachHang ASC;
                END;

                IF @MaKhachHang IS NOT NULL
                BEGIN
                    IF @TrangThaiVangLai <> N'Hoạt động'
                        SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
                    ELSE
                    BEGIN
                        UPDATE dbo.KHACH_HANG
                        SET HoTen = @HoTenClean,
                            DienThoai = @DienThoaiClean,
                            Email = CASE
                                WHEN Email IS NULL AND @EmailClean IS NOT NULL
                                     AND NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE Email = @EmailClean)
                                    THEN @EmailClean
                                ELSE Email
                            END
                        WHERE MaKhachHang = @MaKhachHang;
                    END;
                END
                ELSE
                BEGIN
                    INSERT INTO dbo.KHACH_HANG (HoTen, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
                    VALUES (@HoTenClean, @DienThoaiClean, @EmailClean, NULL, NULL, N'Hoạt động');
                    SET @MaKhachHang = CONVERT(INT, SCOPE_IDENTITY());
                END;
            END;
        END;

        -- 3. Kiem tra suat chieu & tinh han thanh toan thong nhat (HOLDLOCK giu gia & trang thai suat on dinh)
        DECLARE @TrangThaiSuat NVARCHAR(20), @TrangThaiPhong NVARCHAR(20);
        DECLARE @ThoiGianBatDau DATETIME2(0), @ThoiGianHetHanDangKy DATETIME2(0), @GiaVeCoBan DECIMAL(18,2);
        DECLARE @MocDongBan DATETIME2(0), @HanThanhToan DATETIME2(0);

        IF @MaKetQua = 'OK'
        BEGIN
            SELECT @TrangThaiSuat = sc.TrangThai,
                   @TrangThaiPhong = pc.TrangThai,
                   @ThoiGianBatDau = sc.ThoiGianBatDau,
                   @ThoiGianHetHanDangKy = sc.ThoiGianHetHanDangKy,
                   @GiaVeCoBan = bg.GiaVe
            FROM dbo.SUAT_CHIEU sc WITH (HOLDLOCK)
            JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
            JOIN dbo.BANG_GIA bg WITH (HOLDLOCK) ON bg.MaGia = sc.MaGia
            WHERE sc.MaSuatChieu = @MaSuatChieu;

            IF @TrangThaiSuat IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
            ELSE IF @TrangThaiSuat <> N'Mở bán'
                SET @MaKetQua = 'SUAT_DA_HUY';
            ELSE IF @TrangThaiPhong = N'Bảo trì'
                SET @MaKetQua = 'PHONG_BAO_TRI';
            ELSE
            BEGIN
                SET @MocDongBan = CASE
                    WHEN @ThoiGianHetHanDangKy < DATEADD(MINUTE, -@PhutDongBan, @ThoiGianBatDau)
                        THEN @ThoiGianHetHanDangKy
                    ELSE DATEADD(MINUTE, -@PhutDongBan, @ThoiGianBatDau)
                END;

                IF @LucNay >= @MocDongBan
                    SET @MaKetQua = 'SUAT_DA_DONG_BAN';
                ELSE
                BEGIN
                    DECLARE @HanTheoGiuGhe DATETIME2(0) = DATEADD(MINUTE, @ThoiGianGiuGhe, @LucNay);
                    SET @HanThanhToan = CASE WHEN @HanTheoGiuGhe < @MocDongBan THEN @HanTheoGiuGhe ELSE @MocDongBan END;
                END;
            END;
        END;

        -- 4. Kiem tra han muc 6 ve/ngay cho kenh Online (1 ghe Doi = 1 dong VE = 1 ve)
        IF @MaKetQua = 'OK' AND @KenhDat = N'Online' AND @MaKhachHang IS NOT NULL
        BEGIN
            DECLARE @DauNgay DATETIME2(0) = CAST(@HomNay AS DATETIME2(0));
            DECLARE @CuoiNgay DATETIME2(0) = DATEADD(DAY, 1, @DauNgay);

            SELECT @SoVeDaDatHomNay = COUNT(*)
            FROM dbo.DAT_VE dv
            JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
            WHERE dv.MaKhachHang = @MaKhachHang
              AND dv.ThoiGianDat >= @DauNgay
              AND dv.ThoiGianDat < @CuoiNgay
              AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')
              AND (
                    dv.TrangThai = N'Đã thanh toán'
                 OR (dv.TrangThai = N'Đang giữ chỗ' AND dv.ThoiGianHetHan > @LucNay)
              );

            IF @SoVeDaDatHomNay + @SoGheChon > @VeToiDaMoiNgay
                SET @MaKetQua = 'VUOT_HAN_MUC_VE';
        END;

        -- 5. Kiem tra the uu dai (neu co) - uu dai chi ap dung cho ve (HOLDLOCK tranh doi ty le giam giua giao tac)
        DECLARE @TyLeGiam DECIMAL(4,2) = 0;
        IF @MaKetQua = 'OK' AND @MaThe IS NOT NULL
        BEGIN
            IF @MaKhachHang IS NULL
                SET @MaKetQua = 'THE_UU_DAI_KHONG_HOP_LE';
            ELSE
            BEGIN
                SELECT @TyLeGiam = lt.TyLeGiam
                FROM dbo.THE_UU_DAI t WITH (HOLDLOCK)
                JOIN dbo.LOAI_THE lt WITH (HOLDLOCK) ON lt.MaLoaiThe = t.MaLoaiThe
                WHERE t.MaThe = @MaThe
                  AND t.MaKhachHang = @MaKhachHang
                  AND t.TrangThai = N'Còn hiệu lực'
                  AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc;

                IF @@ROWCOUNT = 0
                    SET @MaKetQua = 'THE_UU_DAI_KHONG_HOP_LE';
            END;
        END;

        -- 6. Goi hop dong rap.sp_GiuGhe (TV1) de khoa & giu toan bo ghe trong cung giao tac
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @GheCanGiu rap.DanhSachGheGiu;
            INSERT INTO @GheCanGiu (MaGhe) SELECT MaGhe FROM @DanhSachGhe;

            EXEC rap.sp_GiuGhe
                @MaSuatChieu = @MaSuatChieu,
                @DanhSachGhe = @GheCanGiu,
                @MaKetQua = @MaKetQua OUTPUT,
                @DanhSachGheTrung = @GheTrung OUTPUT,
                @TraVeResultSet = 0;
        END;

        -- 7. Tinh gia tung ve theo PA2 + TienThucTra, tao HOA_DON -> DAT_VE -> VE
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @VeTinhTien TABLE (
                MaGhe INT NOT NULL PRIMARY KEY,
                GiaVeApDung DECIMAL(18,2) NOT NULL,
                TienGiam DECIMAL(18,2) NOT NULL,
                TienThucTra DECIMAL(18,2) NOT NULL
            );

            INSERT INTO @VeTinhTien (MaGhe, GiaVeApDung, TienGiam, TienThucTra)
            SELECT g.MaGhe,
                   gia.GiaGoc,
                   ROUND(gia.GiaGoc * @TyLeGiam, 0),
                   gia.GiaGoc - ROUND(gia.GiaGoc * @TyLeGiam, 0)
            FROM @DanhSachGhe d
            JOIN dbo.GHE g ON g.MaGhe = d.MaGhe
            CROSS APPLY (VALUES (
                CAST(CASE g.LoaiGhe
                    WHEN N'VIP' THEN @GiaVeCoBan + @PhuThuGheVIP
                    WHEN N'Đôi' THEN ROUND(@GiaVeCoBan * @HeSoGheDoi, 0)
                    ELSE @GiaVeCoBan
                END AS DECIMAL(18,2))
            )) gia(GiaGoc);

            DECLARE @TongTienGoc DECIMAL(18,2), @TongGiam DECIMAL(18,2), @TongThanhToan DECIMAL(18,2);
            SELECT @TongTienGoc = TRY_CONVERT(DECIMAL(18,2), SUM(GiaVeApDung)),
                   @TongGiam = TRY_CONVERT(DECIMAL(18,2), SUM(TienGiam)),
                   @TongThanhToan = TRY_CONVERT(DECIMAL(18,2), SUM(TienThucTra))
            FROM @VeTinhTien;

            IF @TongTienGoc IS NULL OR @TongGiam IS NULL OR @TongThanhToan IS NULL
                SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
            ELSE
            BEGIN
                INSERT INTO dbo.HOA_DON (MaThe, TongTienGoc, TongGiam, TongThanhToan, NgayLap, NgayXuat, TrangThai)
                VALUES (@MaThe, @TongTienGoc, @TongGiam, @TongThanhToan, @LucNay, NULL, N'Chờ thanh toán');
                DECLARE @MaHoaDon INT = CONVERT(INT, SCOPE_IDENTITY());

                INSERT INTO dbo.DAT_VE (MaKhachHang, MaNhanVien, MaHoaDon, ThoiGianDat, KenhDat, TrangThai, ThoiGianHetHan)
                VALUES (@MaKhachHang, @MaNhanVien, @MaHoaDon, @LucNay, @KenhDat, N'Đang giữ chỗ', @HanThanhToan);
                SET @MaDatVe = CONVERT(INT, SCOPE_IDENTITY());

                INSERT INTO dbo.VE (MaDatVe, MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, TrangThai, ThoiGianXuat)
                SELECT @MaDatVe, @MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, N'Chưa xuất', NULL
                FROM @VeTinhTien
                ORDER BY MaGhe ASC;

                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                EXEC datve.sp_DocChiTietPhieuDat @MaDatVe = @MaDatVe, @MaKhachHang = NULL;
                RETURN;
            END;
        END;

        IF @TuMoGiaoTac = 1
            ROLLBACK TRANSACTION;
        ELSE
            ROLLBACK TRANSACTION sp_TaoPhieuDat_Save;

        SELECT @MaKetQua AS MaKetQua,
               @GheTrung AS DanhSachGheTrung,
               @SoVeDaDatHomNay AS SoVeDaDatHomNay,
               @VeToiDaMoiNgay AS VeToiDaMoiNgay;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;

            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SELECT 'THU_LAI' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_VE_Suat_Ghe_ConHieuLuc%'
            BEGIN
                SELECT 'GHE_DA_CO_NGUOI' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_KHACH_HANG_Email%'
            BEGIN
                SELECT 'EMAIL_DA_CO_TAI_KHOAN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_TaoPhieuDat_Save;
        END;

        THROW;
    END CATCH;
END;
GO

/* ---------- 6. Bo sung thong tin khach vang lai tai Buoc 3 (Thanh toan) ---------- */
CREATE OR ALTER PROCEDURE datve.sp_CapNhatKhachVangLaiPhieuDat
    @MaDatVe INT,
    @HoTenKhachVangLai NVARCHAR(100),
    @DienThoaiKhachVangLai CHAR(10),
    @EmailKhachVangLai VARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @HomNay DATE = CAST(@LucNay AS DATE);
    DECLARE @HoTenClean NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@HoTenKhachVangLai)), N'');
    DECLARE @DienThoaiClean VARCHAR(20) = NULLIF(LTRIM(RTRIM(@DienThoaiKhachVangLai)), '');
    DECLARE @EmailClean VARCHAR(100) = NULLIF(LTRIM(RTRIM(@EmailKhachVangLai)), '');

    IF @MaDatVe IS NULL OR @MaDatVe <= 0
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    IF @HoTenClean IS NULL
       OR @DienThoaiClean IS NULL
       OR LEN(@DienThoaiClean) <> 10
       OR @DienThoaiClean NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
    BEGIN
        SELECT 'THONG_TIN_KHACH_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @SoVeDaDatHomNay INT = NULL;
    DECLARE @VeToiDaMoiNgay INT = 6;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION sp_CapNhatKhachVL_Save;

        SET @VeToiDaMoiNgay = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'VeToiDaMoiNgay'), 6);

        DECLARE @TrangThaiPhieu NVARCHAR(20) = NULL,
                @ThoiGianHetHan DATETIME2(0) = NULL,
                @KenhDat NVARCHAR(10) = NULL,
                @MaKhachHienTai INT = NULL,
                @TenDangNhapHienTai VARCHAR(50) = NULL;

        SELECT @TrangThaiPhieu = dv.TrangThai,
               @ThoiGianHetHan = dv.ThoiGianHetHan,
               @KenhDat = dv.KenhDat,
               @MaKhachHienTai = dv.MaKhachHang,
               @TenDangNhapHienTai = kh.TenDangNhap
        FROM dbo.DAT_VE dv WITH (UPDLOCK, ROWLOCK)
        LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = dv.MaKhachHang
        WHERE dv.MaDatVe = @MaDatVe;

        IF @TrangThaiPhieu IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_PHIEU';
        ELSE IF @KenhDat <> N'Online' OR @TenDangNhapHienTai IS NOT NULL
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThaiPhieu <> N'Đang giữ chỗ' OR @ThoiGianHetHan <= @LucNay
            SET @MaKetQua = 'PHIEU_HET_HAN';

        DECLARE @MaKhachHang INT = NULL;
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @KetQuaKhoa INT;
            DECLARE @TaiNguyenKhoa NVARCHAR(255) = CONCAT(N'datve.khach-vang-lai.', @DienThoaiClean);
            EXEC @KetQuaKhoa = sys.sp_getapplock
                @Resource = @TaiNguyenKhoa,
                @LockMode = 'Exclusive',
                @LockOwner = 'Transaction',
                @LockTimeout = 5000;

            IF @KetQuaKhoa < 0
                SET @MaKetQua = 'THU_LAI';
            ELSE IF @EmailClean IS NOT NULL AND EXISTS (
                SELECT 1 FROM dbo.KHACH_HANG WITH (HOLDLOCK)
                WHERE Email = @EmailClean AND TenDangNhap IS NOT NULL
            )
                SET @MaKetQua = 'EMAIL_DA_CO_TAI_KHOAN';
            ELSE
            BEGIN
                DECLARE @TrangThaiVangLai NVARCHAR(20) = NULL;

                IF @EmailClean IS NOT NULL
                BEGIN
                    SELECT TOP (1) @MaKhachHang = MaKhachHang,
                                   @TrangThaiVangLai = TrangThaiTaiKhoan
                    FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
                    WHERE TenDangNhap IS NULL AND Email = @EmailClean
                    ORDER BY MaKhachHang ASC;
                END;

                IF @MaKhachHang IS NULL
                BEGIN
                    SELECT TOP (1) @MaKhachHang = MaKhachHang,
                                   @TrangThaiVangLai = TrangThaiTaiKhoan
                    FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
                    WHERE TenDangNhap IS NULL AND DienThoai = @DienThoaiClean
                    ORDER BY MaKhachHang ASC;
                END;

                IF @MaKhachHang IS NOT NULL
                BEGIN
                    IF @TrangThaiVangLai <> N'Hoạt động'
                        SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
                    ELSE
                    BEGIN
                        UPDATE dbo.KHACH_HANG
                        SET HoTen = @HoTenClean,
                            DienThoai = @DienThoaiClean,
                            Email = CASE
                                WHEN Email IS NULL AND @EmailClean IS NOT NULL
                                     AND NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE Email = @EmailClean)
                                    THEN @EmailClean
                                ELSE Email
                            END
                        WHERE MaKhachHang = @MaKhachHang;
                    END;
                END
                ELSE
                BEGIN
                    INSERT INTO dbo.KHACH_HANG (HoTen, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
                    VALUES (@HoTenClean, @DienThoaiClean, @EmailClean, NULL, NULL, N'Hoạt động');
                    SET @MaKhachHang = CONVERT(INT, SCOPE_IDENTITY());
                END;
            END;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @DauNgay DATETIME2(0) = CAST(@HomNay AS DATETIME2(0));
            DECLARE @CuoiNgay DATETIME2(0) = DATEADD(DAY, 1, @DauNgay);
            DECLARE @SoVePhieuNay INT = (
                SELECT COUNT(*) FROM dbo.VE
                WHERE MaDatVe = @MaDatVe AND TrangThai IN (N'Chưa xuất', N'Đã xuất')
            );

            SELECT @SoVeDaDatHomNay = COUNT(*)
            FROM dbo.DAT_VE dv
            JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
            WHERE dv.MaKhachHang = @MaKhachHang
              AND dv.MaDatVe <> @MaDatVe
              AND dv.ThoiGianDat >= @DauNgay
              AND dv.ThoiGianDat < @CuoiNgay
              AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')
              AND (
                    dv.TrangThai = N'Đã thanh toán'
                 OR (dv.TrangThai = N'Đang giữ chỗ' AND dv.ThoiGianHetHan > @LucNay)
              );

            IF @SoVeDaDatHomNay + @SoVePhieuNay > @VeToiDaMoiNgay
                SET @MaKetQua = 'VUOT_HAN_MUC_VE';
            ELSE
            BEGIN
                UPDATE dbo.DAT_VE
                SET MaKhachHang = @MaKhachHang
                WHERE MaDatVe = @MaDatVe;

                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                EXEC datve.sp_DocChiTietPhieuDat @MaDatVe = @MaDatVe, @MaKhachHang = NULL;
                RETURN;
            END;
        END;

        IF @TuMoGiaoTac = 1
            ROLLBACK TRANSACTION;
        ELSE
            ROLLBACK TRANSACTION sp_CapNhatKhachVL_Save;

        SELECT @MaKetQua AS MaKetQua,
               CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               @SoVeDaDatHomNay AS SoVeDaDatHomNay,
               @VeToiDaMoiNgay AS VeToiDaMoiNgay;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;

            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SELECT 'THU_LAI' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_KHACH_HANG_Email%'
            BEGIN
                SELECT 'EMAIL_DA_CO_TAI_KHOAN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_CapNhatKhachVL_Save;
        END;

        THROW;
    END CATCH;
END;
GO

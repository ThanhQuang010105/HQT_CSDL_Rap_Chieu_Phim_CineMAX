/* =====================================================================
   CineMaxDB - Thu tuc tra cuu lich chieu, so do ghe, the uu dai & phieu dat (TV2)
   Phu trach: TV2 (schema datve) - nhom thu tuc thuan DOC (READ-ONLY).
   Chay SAU 01_taoCSDL.sql va datve/01_khach_hang_va_suat_mau.sql.

   Quy uoc gia ghe PA2 (doc tu dbo.THAM_SO_HE_THONG):
     - Ghe Thuong: GiaVe
     - Ghe VIP:    GiaVe + PhuThuGheVIP (mac dinh +20.000)
     - Ghe Doi:    ROUND(GiaVe * HeSoGheDoi, 0) (mac dinh x2; tinh 1 ve)
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

/* ---------- 1. Doc danh sach suat chieu dang mo ban ---------- */
CREATE OR ALTER PROCEDURE datve.sp_DocDanhSachSuatMoBan
    @MaCumRap INT = NULL,
    @MaPhim INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @@TRANCOUNT = 0
        EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = NULL, @MaDatVe = NULL, @TraVeResultSet = 0;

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

    IF @@TRANCOUNT = 0 AND @MaSuatChieu IS NOT NULL AND @MaSuatChieu > 0
        EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = @MaSuatChieu, @MaDatVe = NULL, @TraVeResultSet = 0;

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

    IF @@TRANCOUNT = 0 AND @MaDatVe IS NOT NULL AND @MaDatVe > 0
        EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = NULL, @MaDatVe = @MaDatVe, @TraVeResultSet = 0;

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

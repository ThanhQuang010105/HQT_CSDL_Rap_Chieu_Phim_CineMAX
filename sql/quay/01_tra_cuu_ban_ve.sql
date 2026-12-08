USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/*  Phien nhan vien: dang lam, tai khoan hoat dong, dang trong ca 
   Tra ve cum rap cua ca dang truc. Dung chung ham ca lam cua nhom nhan su (dv). */
CREATE OR ALTER FUNCTION quay.fn_PhienNhanVien(@MaNhanVien INT)
RETURNS TABLE
AS
RETURN (
    SELECT nv.MaNhanVien, nv.HoTen, nv.LoaiNV, ca.MaCumRap, ca.TenCumRap
    FROM dbo.NHAN_VIEN nv
    CROSS APPLY dv.fn_CaHienTaiHoacSapToi(nv.MaNhanVien, CONVERT(DATETIME2(7), quay.fn_BayGio())) ca
    WHERE nv.MaNhanVien = @MaNhanVien
      AND nv.TrangThai = N'Đang làm'
      AND nv.TrangThaiTaiKhoan = N'Hoạt động'
      AND ca.BatDau <= CONVERT(DATETIME2(7), quay.fn_BayGio())
);
GO

/* Moc dong ban cua suat: min(HetHanDangKy, BatDau - PhutDongBanTruocGio) */
CREATE OR ALTER FUNCTION quay.fn_MocDongBan(@ThoiGianBatDau DATETIME2(0), @ThoiGianHetHanDangKy DATETIME2(0))
RETURNS DATETIME2(0)
AS
BEGIN
    DECLARE @TheoThamSo DATETIME2(0) =
        DATEADD(MINUTE, -CAST(quay.fn_ThamSo('PhutDongBanTruocGio', 15) AS INT), @ThoiGianBatDau);
    RETURN CASE WHEN @ThoiGianHetHanDangKy < @TheoThamSo THEN @ThoiGianHetHanDangKy ELSE @TheoThamSo END;
END;
GO

/* Phat huy ve (RB: SoGioHuySom, TyLePhatHuySom, TyLePhatHuyMuon) 
   Truoc gio chieu - SoGioHuySom gio : Huy som,  phat TyLePhatHuySom * TienThucTra
   Tu moc do den truoc gio chieu     : Huy muon, phat TyLePhatHuyMuon * TienThucTra
   Tu gio chieu tro di                : Bo chieu, khong cho huy tai quay (CoTheHuy = 0). */
CREATE OR ALTER FUNCTION quay.fn_TinhPhatHuyVe(@TienThucTra DECIMAL(18,2), @ThoiGianBatDau DATETIME2(0), @LucNay DATETIME2(0))
RETURNS TABLE
AS
RETURN (
    WITH PhanLoai AS (
        SELECT CASE
            WHEN @LucNay < DATEADD(MINUTE, -CAST(quay.fn_ThamSo('SoGioHuySom', 2) * 60 AS INT), @ThoiGianBatDau)
                THEN N'Hủy sớm'
            WHEN @LucNay < @ThoiGianBatDau THEN N'Hủy muộn'
            ELSE N'Bỏ chiếu'
        END AS LoaiHuy
    ),
    MucPhat AS (
        SELECT LoaiHuy,
               CAST(CASE WHEN LoaiHuy = N'Hủy sớm' THEN quay.fn_ThamSo('TyLePhatHuySom', 0.2)
                         ELSE quay.fn_ThamSo('TyLePhatHuyMuon', 1) END AS DECIMAL(18,4)) AS TyLePhat
        FROM PhanLoai
    )
    SELECT LoaiHuy, TyLePhat,
           CAST(CASE WHEN LoaiHuy = N'Bỏ chiếu' THEN 0 ELSE 1 END AS BIT) AS CoTheHuy,
           CAST(ROUND(@TienThucTra * TyLePhat, 0) AS DECIMAL(18,2)) AS TienPhat,
           CAST(@TienThucTra - ROUND(@TienThucTra * TyLePhat, 0) AS DECIMAL(18,2)) AS TienHoan
    FROM MucPhat
);
GO

/*  BV1: suat chieu trong ngay tai cum rap */
CREATE OR ALTER PROCEDURE quay.sp_LaySuatChieuTaiQuay
    @MaCumRap INT,
    @Ngay DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    SET @Ngay = COALESCE(@Ngay, CAST(@LucNay AS DATE));

    SELECT sc.MaSuatChieu, p.MaPhim, p.TenPhim, p.ThoiLuong, p.TheLoai, p.GioiHanTuoi,
           anh.ObjectKey AS PosterObjectKey,
           pc.MaPhong, pc.TenPhong, pc.LoaiPhong,
           sc.ThoiGianBatDau, sc.ThoiGianKetThuc, moc.MocDongBan,
           bg.GiaVe AS GiaCoBan,
           ghe.TongSoGhe, ghe.SoGheTrong,
           CAST(CASE WHEN pc.TrangThai <> N'Bảo trì' AND @LucNay < moc.MocDongBan
                     THEN 1 ELSE 0 END AS BIT) AS ConBan
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    JOIN dbo.BANG_GIA bg ON bg.MaGia = sc.MaGia
    LEFT JOIN dbo.TEP_ANH anh ON anh.MaAnh = p.MaAnhPoster
    CROSS APPLY (VALUES (quay.fn_MocDongBan(sc.ThoiGianBatDau, sc.ThoiGianHetHanDangKy))) moc (MocDongBan)
    OUTER APPLY (
        SELECT COUNT(*) AS TongSoGhe,
               SUM(CASE WHEN s.TrangThaiGhe = 0 THEN 1 ELSE 0 END) AS SoGheTrong
        FROM rap.vw_SoDoGhe s WHERE s.MaSuatChieu = sc.MaSuatChieu
    ) ghe
    WHERE pc.MaCumRap = @MaCumRap
      AND sc.TrangThai = N'Mở bán'
      AND sc.ThoiGianBatDau >= CAST(@Ngay AS DATETIME2(0))
      AND sc.ThoiGianBatDau < DATEADD(DAY, 1, CAST(@Ngay AS DATETIME2(0)))
    ORDER BY p.TenPhim, sc.ThoiGianBatDau, pc.TenPhong;
END;
GO

/* BV1: so do ghe cua mot suat + gia tung loai ghe (PA2) 
   Ket qua 1: mot dong MaKetQua + thong tin suat.  Ket qua 2 (khi OK): danh sach ghe. */
CREATE OR ALTER PROCEDURE quay.sp_LaySoDoGheTaiQuay
    @MaSuatChieu INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();

    IF NOT EXISTS (
        SELECT 1 FROM dbo.SUAT_CHIEU sc JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE sc.MaSuatChieu = @MaSuatChieu AND pc.MaCumRap = @MaCumRap)
    BEGIN
        SELECT 'KHONG_TIM_THAY_SUAT' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua, sc.MaSuatChieu, p.TenPhim, p.ThoiLuong, p.GioiHanTuoi,
           pc.TenPhong, pc.LoaiPhong, sc.ThoiGianBatDau, sc.ThoiGianKetThuc, moc.MocDongBan,
           bg.GiaVe AS GiaCoBan,
           CAST(quay.fn_ThamSo('PhuThuGheVIP', 20000) AS DECIMAL(18,2)) AS PhuThuGheVIP,
           CAST(quay.fn_ThamSo('HeSoGheDoi', 2) AS DECIMAL(18,4)) AS HeSoGheDoi,
           CAST(CASE WHEN sc.TrangThai = N'Mở bán' AND pc.TrangThai <> N'Bảo trì' AND @LucNay < moc.MocDongBan
                     THEN 1 ELSE 0 END AS BIT) AS ConBan
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    JOIN dbo.BANG_GIA bg ON bg.MaGia = sc.MaGia
    CROSS APPLY (VALUES (quay.fn_MocDongBan(sc.ThoiGianBatDau, sc.ThoiGianHetHanDangKy))) moc (MocDongBan)
    WHERE sc.MaSuatChieu = @MaSuatChieu;

    SELECT s.MaGhe, s.Hang, s.Cot, s.TenGhe, s.LoaiGhe, s.TrangThaiGhe, s.TenTrangThai,
           quay.fn_GiaGheTheoLoai(rap.fn_TinhGiaVe(s.MaSuatChieu), s.LoaiGhe) AS GiaGhe
    FROM rap.vw_SoDoGhe s
    WHERE s.MaSuatChieu = @MaSuatChieu
    ORDER BY s.Hang, s.Cot;
END;
GO

/* BV2: tra cuu khach theo so dien thoai + the uu dai 
   Ket qua 1: MaKetQua + thong tin khach. Ket qua 2 (khi OK): cac the cua khach.
   ConHieuLuc = 1 khi the "Còn hiệu lực" va hom nay nam trong [NgayBatDau, NgayKetThuc]. */
CREATE OR ALTER PROCEDURE quay.sp_TraCuuKhachHangTheoSDT
    @DienThoai VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @HomNay DATE = CAST(quay.fn_BayGio() AS DATE);
    DECLARE @Sdt VARCHAR(20) = REPLACE(REPLACE(REPLACE(LTRIM(RTRIM(@DienThoai)), ' ', ''), '.', ''), '-', '');

    IF @Sdt IS NULL OR LEN(@Sdt) <> 10 OR @Sdt NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
    BEGIN
        SELECT 'SDT_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @MaKhachHang INT = (SELECT TOP (1) MaKhachHang FROM dbo.KHACH_HANG WHERE DienThoai = @Sdt ORDER BY MaKhachHang);
    IF @MaKhachHang IS NULL
    BEGIN
        SELECT 'KHONG_TIM_THAY_KHACH' AS MaKetQua;
        RETURN;
    END;

    EXEC quay.sp_LayHoSoKhachHangTaiQuay @MaKhachHang = @MaKhachHang;
END;
GO

/* Ho so khach (thanh vien) theo ma: dung chung cho tra cuu SDT, tim va dang ky thanh vien ----------
   Ket qua 1: MaKetQua + thong tin khach + LaThanhVien (co the Thanh vien con han, ke ca the chua toi ngay hieu luc).
   Ket qua 2 (khi OK): cac the cua khach. */
CREATE OR ALTER PROCEDURE quay.sp_LayHoSoKhachHangTaiQuay
    @MaKhachHang INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @HomNay DATE = CAST(quay.fn_BayGio() AS DATE);

    IF NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE MaKhachHang = @MaKhachHang)
    BEGIN
        SELECT 'KHONG_TIM_THAY_KHACH_HANG' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua, kh.MaKhachHang, kh.HoTen, kh.DienThoai, kh.Email, kh.NgaySinh, kh.TrangThaiTaiKhoan,
           CAST(CASE WHEN EXISTS (
               SELECT 1 FROM dbo.THE_UU_DAI t JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
               WHERE t.MaKhachHang = kh.MaKhachHang AND lt.TenLoaiThe = N'Thành viên'
                 AND t.TrangThai = N'Còn hiệu lực' AND t.NgayKetThuc >= @HomNay)
               THEN 1 ELSE 0 END AS BIT) AS LaThanhVien
    FROM dbo.KHACH_HANG kh WHERE kh.MaKhachHang = @MaKhachHang;

    SELECT t.MaThe, t.MaLoaiThe, lt.TenLoaiThe, lt.TyLeGiam, t.NgayBatDau, t.NgayKetThuc,
           CASE WHEN t.TrangThai = N'Còn hiệu lực' AND @HomNay > t.NgayKetThuc THEN N'Hết hạn'
                WHEN t.TrangThai = N'Còn hiệu lực' AND @HomNay < t.NgayBatDau THEN N'Chưa hiệu lực'
                ELSE t.TrangThai END AS TrangThai,
           CAST(CASE WHEN t.TrangThai = N'Còn hiệu lực' AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc
                     THEN 1 ELSE 0 END AS BIT) AS ConHieuLuc
    FROM dbo.THE_UU_DAI t
    JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
    WHERE t.MaKhachHang = @MaKhachHang
    ORDER BY ConHieuLuc DESC, lt.TyLeGiam DESC, t.NgayKetThuc DESC;
END;
GO

/*Tim thanh vien tai quay: SDT (du hoac dau so), email, hoac mot phan ho ten 
   Chi doc, toi da 20 dong; uu tien khach dang la thanh vien. */
CREATE OR ALTER PROCEDURE quay.sp_TimKhachHangTaiQuay
    @TuKhoa NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @HomNay DATE = CAST(quay.fn_BayGio() AS DATE);
    DECLARE @Tu NVARCHAR(100) = LTRIM(RTRIM(@TuKhoa));
    DECLARE @So VARCHAR(20) = REPLACE(REPLACE(REPLACE(CONVERT(VARCHAR(100), @Tu), ' ', ''), '.', ''), '-', '');

    IF @Tu IS NULL OR LEN(@Tu) < 2
    BEGIN
        SELECT 'TU_KHOA_QUA_NGAN' AS MaKetQua;
        RETURN;
    END;

    DECLARE @LaSo BIT = CASE WHEN @So NOT LIKE '%[^0-9]%' AND LEN(@So) BETWEEN 4 AND 10 THEN 1 ELSE 0 END;
    DECLARE @LaEmail BIT = CASE WHEN @Tu LIKE '%_@_%' THEN 1 ELSE 0 END;
    -- Escape ky tu dac biet cua LIKE de ten khach co '%', '_' khong thanh ky tu dai dien.
    DECLARE @MauTen NVARCHAR(210) = N'%' + REPLACE(REPLACE(REPLACE(@Tu, N'[', N'[[]'), N'%', N'[%]'), N'_', N'[_]') + N'%';

    SELECT 'OK' AS MaKetQua;

    SELECT TOP (20) kh.MaKhachHang, kh.HoTen, kh.DienThoai, kh.Email, kh.NgaySinh, kh.TrangThaiTaiKhoan,
           tv.LaThanhVien, tv.SoTheConHieuLuc
    FROM dbo.KHACH_HANG kh
    CROSS APPLY (
        SELECT CAST(COUNT(CASE WHEN lt.TenLoaiThe = N'Thành viên' AND t.NgayKetThuc >= @HomNay THEN 1 END) AS BIT) AS LaThanhVien,
               COUNT(CASE WHEN @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc THEN 1 END) AS SoTheConHieuLuc
        FROM dbo.THE_UU_DAI t
        LEFT JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
        WHERE t.MaKhachHang = kh.MaKhachHang AND t.TrangThai = N'Còn hiệu lực'
    ) tv
    WHERE (@LaSo = 1 AND kh.DienThoai LIKE @So + '%')
       OR (@LaEmail = 1 AND kh.Email = CONVERT(VARCHAR(100), @Tu))
       OR (@LaSo = 0 AND @LaEmail = 0 AND kh.HoTen LIKE @MauTen)
    ORDER BY tv.LaThanhVien DESC, kh.HoTen, kh.MaKhachHang;
END;
GO

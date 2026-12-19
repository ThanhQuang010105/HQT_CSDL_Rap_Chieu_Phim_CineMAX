/* =====================================================================
   CineMaxDB - Du lieu mau cho Dat ve online (TV2) & SP xac thuc khach hang
   Chay SAU 01_taoCSDL.sql (va dv/01_nhan_vien_mau_va_dang_nhap.sql).
   Idempotent: co the chay lai nhieu lan.

   MAT KHAU DEV cua moi tai khoan khach hang mau:  CineMax@123
   (Bam bang ASP.NET Core PasswordHasher Identity V3, moi tai khoan mot salt.)
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

/* ---------- 1. Khach hang mau & The uu dai ---------- */
DECLARE @HomNayVN DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

INSERT INTO dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT v.HoTen, CONVERT(DATE, v.NgaySinh, 23), v.GioiTinh, v.DienThoai, v.Email,
       v.TenDangNhap, v.MatKhauMaHoa, v.TrangThaiTaiKhoan
FROM (VALUES
    (N'Nguyễn Văn An',  '2003-05-14', N'Nam', '0911000001', 'an.nguyen@cinemax.demo',   'kh.an01',
     'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==', N'Hoạt động'),
    (N'Trần Thị Bình',  '1998-09-22', N'Nữ',  '0911000002', 'binh.tran@cinemax.demo',   'kh.binh02',
     'AQAAAAIAAYagAAAAEJPWEIOCHtLr/GPE276q8YvN0eNYHC9s36Bjjw1kSSp7hd7II2AGPoNS1MKBZ3xM5Q==', N'Hoạt động'),
    (N'Lê Quốc Cường',  '1995-11-08', N'Nam', '0911000003', 'cuong.le@cinemax.demo',    'kh.khoa03',
     'AQAAAAIAAYagAAAAEOAzvirxgIVNdk4+0sjuyEdOwYIjf0yhm3qmOjZxNoPW9qawRW+LdAJM9eX/R8exPA==', N'Khóa')
) AS v (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.KHACH_HANG kh WHERE kh.TenDangNhap = v.TenDangNhap
);

-- The Sinh vien (15%) con hieu luc cho kh.an01
DECLARE @MaAn INT = (SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap = 'kh.an01');
DECLARE @MaBinh INT = (SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap = 'kh.binh02');
DECLARE @MaLoaiSV INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = N'Sinh viên');
DECLARE @MaLoaiTV INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = N'Thành viên');
DECLARE @MaLoaiHS INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = N'Học sinh');

IF @MaAn IS NOT NULL AND @MaLoaiSV IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WHERE MaKhachHang = @MaAn AND MaLoaiThe = @MaLoaiSV)
BEGIN
    INSERT INTO dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
    VALUES (@MaAn, @MaLoaiSV, DATEADD(DAY, -30, @HomNayVN), DATEADD(DAY, 335, @HomNayVN), N'Còn hiệu lực');
END;

-- The Thanh vien (5%) con hieu luc + 1 the Hoc sinh da het han cho kh.binh02
IF @MaBinh IS NOT NULL AND @MaLoaiTV IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WHERE MaKhachHang = @MaBinh AND MaLoaiThe = @MaLoaiTV)
BEGIN
    INSERT INTO dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
    VALUES (@MaBinh, @MaLoaiTV, DATEADD(DAY, -60, @HomNayVN), DATEADD(DAY, 305, @HomNayVN), N'Còn hiệu lực');
END;

IF @MaBinh IS NOT NULL AND @MaLoaiHS IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WHERE MaKhachHang = @MaBinh AND MaLoaiThe = @MaLoaiHS)
BEGIN
    INSERT INTO dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
    VALUES (@MaBinh, @MaLoaiHS, DATEADD(DAY, -400, @HomNayVN), DATEADD(DAY, -35, @HomNayVN), N'Hết hạn');
END;
GO

/* ---------- 2. Cum rap, phong chieu, ghe, phim, bang gia mau ---------- */
INSERT INTO dbo.CUM_RAP (TenCumRap, ThanhPho, DiaChi, TrangThai)
SELECT r.TenCumRap, r.ThanhPho, r.DiaChi, N'Đang hoạt động'
FROM (VALUES
    (N'CineMax TP.HCM',  N'TP.HCM', N'126 Hùng Vương, Quận 5, TP.HCM'),
    (N'CineMax Quận 1',  N'TP.HCM', N'72 Lê Thánh Tôn, Quận 1, TP.HCM'),
    (N'CineMax Hà Nội',  N'Hà Nội', N'191 Bà Triệu, Hai Bà Trưng, Hà Nội')
) AS r (TenCumRap, ThanhPho, DiaChi)
WHERE NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP cr WHERE cr.TenCumRap = r.TenCumRap);

-- Dam bao moi cum rap demo deu co Phong 01 (2D Standard) va 16 ghe mau (Thuong A1-A5, A6 Bao tri, VIP B1-B6, Doi C1-C4)
INSERT INTO dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong, TrangThai)
SELECT cr.MaCumRap, N'Phòng 01', N'2D Standard', N'Sẵn sàng'
FROM dbo.CUM_RAP cr
WHERE cr.TenCumRap IN (N'CineMax TP.HCM', N'CineMax Quận 1', N'CineMax Hà Nội')
  AND NOT EXISTS (
      SELECT 1 FROM dbo.PHONG_CHIEU pc
      WHERE pc.MaCumRap = cr.MaCumRap AND pc.TenPhong = N'Phòng 01'
  );

INSERT INTO dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
SELECT pc.MaPhong, g.Hang, g.Cot, g.LoaiGhe, g.TrangThai
FROM dbo.PHONG_CHIEU pc
JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
CROSS JOIN (VALUES
    ('A', 1, N'Thường', N'Hoạt động'), ('A', 2, N'Thường', N'Hoạt động'),
    ('A', 3, N'Thường', N'Hoạt động'), ('A', 4, N'Thường', N'Hoạt động'),
    ('A', 5, N'Thường', N'Hoạt động'), ('A', 6, N'Thường', N'Bảo trì'),
    ('B', 1, N'VIP',    N'Hoạt động'), ('B', 2, N'VIP',    N'Hoạt động'),
    ('B', 3, N'VIP',    N'Hoạt động'), ('B', 4, N'VIP',    N'Hoạt động'),
    ('B', 5, N'VIP',    N'Hoạt động'), ('B', 6, N'VIP',    N'Hoạt động'),
    ('C', 1, N'Đôi',    N'Hoạt động'), ('C', 2, N'Đôi',    N'Hoạt động'),
    ('C', 3, N'Đôi',    N'Hoạt động'), ('C', 4, N'Đôi',    N'Hoạt động')
) AS g (Hang, Cot, LoaiGhe, TrangThai)
WHERE cr.TenCumRap IN (N'CineMax TP.HCM', N'CineMax Quận 1', N'CineMax Hà Nội')
  AND pc.TenPhong = N'Phòng 01'
  AND NOT EXISTS (
      SELECT 1 FROM dbo.GHE x
      WHERE x.MaPhong = pc.MaPhong AND x.Hang = g.Hang AND x.Cot = g.Cot
  );

-- 5 phim khop chinh xac voi giao dien khach hang CineMax (index.html)
INSERT INTO dbo.PHIM (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi, MoTa)
SELECT p.TenPhim, p.ThoiLuong, p.DaoDien, p.TheLoai, p.GioiHanTuoi, p.MoTa
FROM (VALUES
    (N'Phi Vụ Động Trời 2',  108, N'Jared Bush',      N'Hoạt hình, Phiêu lưu', 0,  N'Bộ đôi thám tử Judy và Nick tiếp tục phá án tại thành phố muôn loài.'),
    (N'Hoàng Tử Quỷ',        117, N'Trần Hữu Tấn',    N'Kinh dị, Cổ trang',    18, N'Bí ẩn cổ trang đậm màu sắc dân gian.'),
    (N'5 Centimet Trên Giây', 63, N'Makoto Shinkai',  N'Hoạt hình, Tình cảm',  13, N'Ba chương ký ức về khoảng cách và thời gian.'),
    (N'Gangster Về Làng',    112, N'Lee Sang-yong',   N'Hài, Hành động',       16, N'Cựu đại ca trở về quê nhà đối mặt loạt tình huống dở khóc dở cười.'),
    (N'96 Phút Sinh Tử',      96, N'Hồng Tử Huyên',   N'Hành động, Giật gân',  16, N'Cuộc chạy đua nghẹt thở trên chuyến tàu cao tốc.')
) AS p (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi, MoTa)
WHERE NOT EXISTS (SELECT 1 FROM dbo.PHIM x WHERE x.TenPhim = p.TenPhim);

INSERT INTO dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung, NgayKetThuc)
SELECT bg.LoaiPhong, bg.KhungGio, bg.LoaiNgay, bg.GiaVe, '2026-01-01', NULL
FROM (VALUES
    (N'2D Standard', N'Suất sớm', N'Ngày thường', 75000.00),
    (N'2D Standard', N'Suất tối', N'Ngày thường', 90000.00)
) AS bg (LoaiPhong, KhungGio, LoaiNgay, GiaVe)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.BANG_GIA x
    WHERE x.LoaiPhong = bg.LoaiPhong AND x.KhungGio = bg.KhungGio AND x.LoaiNgay = bg.LoaiNgay
);
GO

/* ---------- 3. SP bo sung suat chieu demo luon con han mo ban ---------- */
CREATE OR ALTER PROCEDURE datve.sp_BoSungSuatDemo
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @HomNayVN DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @NgayMai DATE = DATEADD(DAY, 1, @HomNayVN);
    DECLARE @NgayKia DATE = DATEADD(DAY, 2, @HomNayVN);

    DECLARE @MaNV INT = COALESCE(
        (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01' ORDER BY MaNhanVien),
        (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin' ORDER BY MaNhanVien)
    );
    DECLARE @MaGiaSom INT = (SELECT MIN(MaGia) FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Ngày thường');
    DECLARE @MaGiaToi INT = (SELECT MIN(MaGia) FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất tối' AND LoaiNgay = N'Ngày thường');
    DECLARE @PhutDonDep INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDonDep'), 15);
    DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);

    IF @MaNV IS NULL OR @MaGiaSom IS NULL OR @MaGiaToi IS NULL
        RETURN;

    DECLARE @LichMau TABLE (
        TenCumRap NVARCHAR(100) NOT NULL,
        TenPhim NVARCHAR(200) NOT NULL,
        ThoiGianBatDau DATETIME2(0) NOT NULL,
        LaSuatToi BIT NOT NULL
    );

    INSERT INTO @LichMau (TenCumRap, TenPhim, ThoiGianBatDau, LaSuatToi) VALUES
        -- CineMax TP.HCM (du 5 phim)
        (N'CineMax TP.HCM', N'Phi Vụ Động Trời 2',  DATEADD(HOUR, 10, CAST(@NgayMai AS DATETIME2(0))), 0),
        (N'CineMax TP.HCM', N'Phi Vụ Động Trời 2',  DATEADD(HOUR, 18, CAST(@NgayMai AS DATETIME2(0))), 1),
        (N'CineMax TP.HCM', N'Hoàng Tử Quỷ',        DATEADD(MINUTE, 30, DATEADD(HOUR, 20, CAST(@NgayMai AS DATETIME2(0)))), 1),
        (N'CineMax TP.HCM', N'5 Centimet Trên Giây',DATEADD(HOUR, 13, CAST(@NgayMai AS DATETIME2(0))), 0),
        (N'CineMax TP.HCM', N'Gangster Về Làng',    DATEADD(MINUTE, 15, DATEADD(HOUR, 15, CAST(@NgayMai AS DATETIME2(0)))), 0),
        (N'CineMax TP.HCM', N'96 Phút Sinh Tử',     DATEADD(HOUR, 10, CAST(@NgayKia AS DATETIME2(0))), 0),
        (N'CineMax TP.HCM', N'Phi Vụ Động Trời 2',  DATEADD(HOUR, 19, CAST(@NgayKia AS DATETIME2(0))), 1),
        -- CineMax Quan 1 (TP.HCM)
        (N'CineMax Quận 1', N'Phi Vụ Động Trời 2',  DATEADD(MINUTE, 30, DATEADD(HOUR, 18, CAST(@NgayMai AS DATETIME2(0)))), 1),
        (N'CineMax Quận 1', N'5 Centimet Trên Giây',DATEADD(HOUR, 16, CAST(@NgayMai AS DATETIME2(0))), 0),
        (N'CineMax Quận 1', N'96 Phút Sinh Tử',     DATEADD(HOUR, 21, CAST(@NgayMai AS DATETIME2(0))), 1),
        (N'CineMax Quận 1', N'Hoàng Tử Quỷ',        DATEADD(HOUR, 19, CAST(@NgayKia AS DATETIME2(0))), 1),
        -- CineMax Ha Noi (Ha Noi)
        (N'CineMax Hà Nội', N'Phi Vụ Động Trời 2',  DATEADD(HOUR, 17, CAST(@NgayMai AS DATETIME2(0))), 0),
        (N'CineMax Hà Nội', N'Hoàng Tử Quỷ',        DATEADD(HOUR, 20, CAST(@NgayMai AS DATETIME2(0))), 1),
        (N'CineMax Hà Nội', N'Gangster Về Làng',    DATEADD(HOUR, 14, CAST(@NgayKia AS DATETIME2(0))), 0),
        (N'CineMax Hà Nội', N'96 Phút Sinh Tử',     DATEADD(MINUTE, 30, DATEADD(HOUR, 19, CAST(@NgayKia AS DATETIME2(0)))), 1);

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;

        INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
        SELECT p.MaPhim, pc.MaPhong,
               CASE WHEN l.LaSuatToi = 1 THEN @MaGiaToi ELSE @MaGiaSom END,
               @MaNV,
               l.ThoiGianBatDau,
               DATEADD(MINUTE, p.ThoiLuong + @PhutDonDep, l.ThoiGianBatDau),
               DATEADD(MINUTE, -@PhutDongBan, l.ThoiGianBatDau),
               N'Mở bán'
        FROM @LichMau l
        JOIN dbo.CUM_RAP cr ON cr.TenCumRap = l.TenCumRap
        JOIN dbo.PHONG_CHIEU pc ON pc.MaCumRap = cr.MaCumRap AND pc.TenPhong = N'Phòng 01'
        JOIN dbo.PHIM p ON p.TenPhim = l.TenPhim
        WHERE NOT EXISTS (
            SELECT 1 FROM dbo.SUAT_CHIEU sc WITH (UPDLOCK, HOLDLOCK)
            WHERE sc.MaPhong = pc.MaPhong AND sc.ThoiGianBatDau = l.ThoiGianBatDau
        );

        -- Khoi tao TRANG_THAI_GHE trong cung giao tac de khong bao gio co suat chieu thieu ghe.
        INSERT INTO dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
        SELECT sc.MaSuatChieu, g.MaGhe,
               CASE WHEN g.TrangThai = N'Bảo trì' THEN 3 ELSE 0 END
        FROM dbo.SUAT_CHIEU sc
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        JOIN dbo.CUM_RAP cr ON cr.MaCumRap = pc.MaCumRap
        JOIN @LichMau l ON l.TenCumRap = cr.TenCumRap AND l.ThoiGianBatDau = sc.ThoiGianBatDau
        JOIN dbo.GHE g ON g.MaPhong = sc.MaPhong
        WHERE pc.TenPhong = N'Phòng 01'
          AND NOT EXISTS (
              SELECT 1 FROM dbo.TRANG_THAI_GHE ttg
              WHERE ttg.MaSuatChieu = sc.MaSuatChieu AND ttg.MaGhe = g.MaGhe
          );

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

EXEC datve.sp_BoSungSuatDemo;
GO

/* ---------- 4. SP xac thuc & kiem tra phien khach hang ---------- */
CREATE OR ALTER PROCEDURE datve.sp_LayTaiKhoanKhachHang
    @TenDangNhap VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT kh.MaKhachHang, kh.HoTen, kh.DienThoai, kh.Email,
           kh.TenDangNhap, kh.MatKhauMaHoa, kh.TrangThaiTaiKhoan
    FROM dbo.KHACH_HANG kh
    WHERE kh.TenDangNhap = @TenDangNhap;
END;
GO

CREATE OR ALTER PROCEDURE datve.sp_KiemTraPhienKhachHang
    @MaKhachHang INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT CAST(1 AS BIT) AS HopLe, kh.HoTen, kh.TenDangNhap, kh.DienThoai, kh.Email
    FROM dbo.KHACH_HANG kh
    WHERE kh.MaKhachHang = @MaKhachHang
      AND kh.TenDangNhap IS NOT NULL
      AND kh.TrangThaiTaiKhoan = N'Hoạt động';
END;
GO

/* =====================================================================
   CineMaxDB - Doc chi tiet phieu dat ve & don dich vu mua kem (TV2)
   Phu trach: TV2 (schema datve).
   Chay SAU 01_taoCSDL.sql, datve/05a_phien_va_huy_mon_online.sql va datve/05_don_dep_giu_cho_het_han.sql.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

CREATE OR ALTER PROCEDURE datve.sp_DocChiTietPhieuDat
    @MaDatVe INT,
    @MaKhachHang INT = NULL,
    @MaBiMatPhienHash VARBINARY(32) = NULL,
    @KiemTraQuyen BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;


    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @TimThay BIT = 0,
            @ChuPhieu INT = NULL,
            @TenDangNhapChu VARCHAR(50) = NULL,
            @KenhDat NVARCHAR(10) = NULL,
            @HashLuu VARBINARY(32) = NULL;

    SELECT @TimThay = 1,
           @ChuPhieu = dv.MaKhachHang,
           @TenDangNhapChu = kh.TenDangNhap,
           @KenhDat = dv.KenhDat,
           @HashLuu = ppvl.MaBiMatHash
    FROM dbo.DAT_VE dv
    LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = dv.MaKhachHang
    LEFT JOIN datve.PHIEN_PHIEU_VANG_LAI ppvl ON ppvl.MaDatVe = dv.MaDatVe
    WHERE dv.MaDatVe = @MaDatVe;

    IF @TimThay = 0
    BEGIN
        SELECT 'KHONG_TIM_THAY_PHIEU' AS MaKetQua;
        RETURN;
    END;

    IF @KiemTraQuyen = 1
    BEGIN
        IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 0
        BEGIN
            SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
            RETURN;
        END;
        IF @KenhDat <> N'Online'
        BEGIN
            SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
            RETURN;
        END;

        IF @TenDangNhapChu IS NOT NULL
        BEGIN
            IF @MaKhachHang IS NULL OR @ChuPhieu IS NULL OR @ChuPhieu <> @MaKhachHang
            BEGIN
                SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
                RETURN;
            END;
        END
        ELSE
        BEGIN
            IF @MaBiMatPhienHash IS NULL
               OR DATALENGTH(@MaBiMatPhienHash) <> 32
               OR @HashLuu IS NULL
               OR @HashLuu <> @MaBiMatPhienHash
            BEGIN
                SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
                RETURN;
            END;
        END;
    END
    ELSE IF @MaKhachHang IS NOT NULL AND (@ChuPhieu IS NULL OR @ChuPhieu <> @MaKhachHang)
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @@TRANCOUNT = 0 AND @MaDatVe IS NOT NULL AND @MaDatVe > 0
        EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = NULL, @MaDatVe = @MaDatVe, @TraVeResultSet = 0;

    SET @LucNay = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    DECLARE @MaHoaDon INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe);

    -- Tap ket qua 1: Thong tin chung cua phieu dat, hoa don va tom tat don dich vu mua kem (neu co)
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
           sc.ThoiGianKetThuc,
           dhdv.MaDonHang,
           dhdv.TrangThai AS TrangThaiDonDichVu,
           dhdv.TongTien AS TienDichVu,
           tt.MaThanhToan,
           tt.PhuongThuc AS PhuongThucThanhToan,
           tt.MaGiaoDich,
           tt.SoTien AS SoTienThanhToan,
           tt.ThoiGianThanhToan
    FROM dbo.DAT_VE dv
    JOIN dbo.HOA_DON hd ON hd.MaHoaDon = dv.MaHoaDon
    LEFT JOIN dbo.KHACH_HANG kh ON kh.MaKhachHang = dv.MaKhachHang
    LEFT JOIN dbo.THE_UU_DAI t ON t.MaThe = hd.MaThe
    LEFT JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = t.MaLoaiThe
    LEFT JOIN dbo.DON_HANG_DICH_VU dhdv ON dhdv.MaHoaDon = dv.MaHoaDon
    OUTER APPLY (
        SELECT TOP (1) x.MaThanhToan, x.PhuongThuc, x.MaGiaoDich, x.SoTien, x.ThoiGianThanhToan
        FROM dbo.THANH_TOAN x
        WHERE x.MaHoaDon = hd.MaHoaDon AND x.TrangThai = N'Thành công'
        ORDER BY x.MaThanhToan DESC
    ) tt
    JOIN dbo.VE v ON v.MaDatVe = dv.MaDatVe
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = v.MaSuatChieu
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    -- Khi chuyển phòng, vé đã mua vẫn thuộc phòng của ghế gốc.
    JOIN dbo.GHE gheGoc ON gheGoc.MaGhe = v.MaGhe
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = gheGoc.MaPhong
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
           v.TrangThai,
           ht.MaHoanTien, ht.LoaiHuy, ht.TienPhat, ht.TienHoan, ht.TrangThai AS TrangThaiHoan,
           ht.ThoiGianHuy, ht.ThoiGianHoan,
           CONVERT(BIT, CASE WHEN v.TrangThai=N'Đã xuất' AND ht.MaHoanTien IS NULL
              AND sc.TrangThai=N'Mở bán' AND @LucNay<sc.ThoiGianBatDau THEN 1 ELSE 0 END) AS CoTheHuy
    FROM dbo.VE v
    JOIN dbo.GHE g ON g.MaGhe = v.MaGhe
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu=v.MaSuatChieu
    LEFT JOIN dbo.HOAN_TIEN ht ON ht.MaVe = v.MaVe
    WHERE v.MaDatVe = @MaDatVe
    ORDER BY g.Hang ASC, g.Cot ASC;

    -- Tap ket qua 3: Chi tiet mon bap nuoc / combo kem hoa don (rong neu chua chon mon)
    SELECT c.MaChiTiet,
           c.MaSanPham,
           c.MaCombo,
           COALESCE(sp.TenSanPham, cb.TenCombo) AS TenMon,
           CAST(CASE WHEN c.MaCombo IS NULL THEN 0 ELSE 1 END AS BIT) AS LaCombo,
           c.SoLuong,
           c.DonGia,
           c.ThanhTien
    FROM dbo.DON_HANG_DICH_VU dh
    JOIN dbo.CHI_TIET_DON_HANG c ON c.MaDonHang = dh.MaDonHang
    LEFT JOIN dbo.SAN_PHAM sp ON sp.MaSanPham = c.MaSanPham
    LEFT JOIN dbo.COMBO cb ON cb.MaCombo = c.MaCombo
    WHERE dh.MaHoaDon = @MaHoaDon
    ORDER BY c.MaChiTiet ASC;
END;
GO

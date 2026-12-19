USE CineMaxDB;
GO

-- Kết quả 1: MaKetQua, tên cụm rạp khi OK.
-- Kết quả 2: tiền vé và dịch vụ đã thu theo ngày thanh toán, trước hoàn tiền.
-- Kết quả 3 và 4 nếu @KemXepHang = 1: top theo nguồn và tiền dịch vụ thiếu chi tiết.
CREATE OR ALTER PROCEDURE dv.sp_BaoCaoDoanhThu
    @MaNhanVien INT,
    @MaCumRap INT,
    @TuNgay DATE,
    @DenNgay DATE,
    @KemXepHang BIT = 0
AS
BEGIN
    SET NOCOUNT ON;

    IF @TuNgay IS NULL OR @DenNgay IS NULL OR @TuNgay > @DenNgay
    BEGIN
        SELECT 'KY_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7),
        SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @TenCumRap NVARCHAR(100);

    SELECT @TenCumRap = ca.TenCumRap
    FROM dbo.NHAN_VIEN nv
    CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
    WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
      AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
      AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý';

    IF @TenCumRap IS NULL
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua, @TenCumRap AS TenCumRap;

    DECLARE @TuLuc DATETIME2(0) = CONVERT(DATETIME2(0), @TuNgay);
    -- ThoiGianThanhToan có độ chính xác đến giây. Tính đến hết ngày đã chọn.
    DECLARE @DenLuc DATETIME2(0) = DATEADD(SECOND, 86399, CONVERT(DATETIME2(0), @DenNgay));

    SELECT CONVERT(DATE, t.ThoiGianThanhToan) AS Ngay,
           h.MaHoaDon, dv.MaDatVe, d.MaDonHang,
           CASE WHEN dv.MaDatVe IS NULL THEN 0 ELSE t.SoTien - ISNULL(d.TongTien, 0) END AS TienVe,
           CASE WHEN dv.MaDatVe IS NULL THEN t.SoTien ELSE ISNULL(d.TongTien, 0) END AS TienDichVu
    INTO #HoaDonDaThu
    FROM dbo.THANH_TOAN t
    JOIN dbo.HOA_DON h ON h.MaHoaDon = t.MaHoaDon AND h.TrangThai = N'Đã thanh toán'
    LEFT JOIN dbo.DAT_VE dv ON dv.MaHoaDon = h.MaHoaDon
    LEFT JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon = h.MaHoaDon
        AND d.TrangThai IN (N'Đã thanh toán', N'Đã giao')
    OUTER APPLY (
        -- Chỉ lấy phiếu có toàn bộ vé thuộc cùng một cụm rạp.
        SELECT MIN(p.MaCumRap) AS MaCumRap
        FROM dbo.VE v
        JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu = v.MaSuatChieu
        JOIN dbo.PHONG_CHIEU p ON p.MaPhong = s.MaPhong
        WHERE v.MaDatVe = dv.MaDatVe
        HAVING MIN(p.MaCumRap) = MAX(p.MaCumRap)
    ) rap
    WHERE t.TrangThai = N'Thành công'
      AND t.ThoiGianThanhToan >= @TuLuc AND t.ThoiGianThanhToan <= @DenLuc
      AND (
          (dv.MaDatVe IS NULL AND d.MaCumRap = @MaCumRap)
          OR (rap.MaCumRap = @MaCumRap AND (
              d.MaDonHang IS NULL OR (d.MaCumRap = @MaCumRap AND d.TongTien <= t.SoTien)
          ))
      );

    SELECT Ngay, SUM(TienVe) AS DoanhThuVe, SUM(TienDichVu) AS DoanhThuDichVu
    FROM #HoaDonDaThu
    GROUP BY Ngay
    ORDER BY Ngay;

    IF @KemXepHang = 0 RETURN;

    -- Các dòng lưu giá bán lúc giao dịch. Một dòng combo là một mục bán.
    WITH CoSoPhanBo AS (
        SELECT h.MaHoaDon, 'Ve' AS Nguon, 'Phim' AS Loai, s.MaPhim AS Ma,
               h.TienVe AS TienDaThu, SUM(v.GiaVeApDung) AS GiaGoc
        FROM #HoaDonDaThu h
        JOIN dbo.VE v ON v.MaDatVe = h.MaDatVe
        JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu = v.MaSuatChieu
        WHERE h.TienVe > 0
        GROUP BY h.MaHoaDon, s.MaPhim, h.TienVe

        UNION ALL

        SELECT h.MaHoaDon, 'DichVu', CASE WHEN ct.MaCombo IS NULL THEN 'MonLe' ELSE 'Combo' END,
               COALESCE(ct.MaCombo, ct.MaSanPham), h.TienDichVu, SUM(ct.ThanhTien)
        FROM #HoaDonDaThu h
        JOIN dbo.CHI_TIET_DON_HANG ct ON ct.MaDonHang = h.MaDonHang
        WHERE h.TienDichVu > 0
        GROUP BY h.MaHoaDon, CASE WHEN ct.MaCombo IS NULL THEN 'MonLe' ELSE 'Combo' END,
                 COALESCE(ct.MaCombo, ct.MaSanPham), h.TienDichVu
    ),
    TyLePhanBo AS (
        SELECT *,
               SUM(GiaGoc) OVER (PARTITION BY MaHoaDon, Nguon) AS TongGiaGoc,
               SUM(GiaGoc) OVER (PARTITION BY MaHoaDon, Nguon ORDER BY Loai, Ma ROWS UNBOUNDED PRECEDING) AS GiaGocLuyKe
        FROM CoSoPhanBo
    ),
    PhanBoLuyKe AS (
        -- Làm tròn lũy kế rồi lấy chênh lệch để tổng các dòng bằng số tiền đã thu.
        SELECT *, CONVERT(DECIMAL(18,2), CONVERT(DECIMAL(18,2), TienDaThu) *
            CONVERT(DECIMAL(19,18), CONVERT(DECIMAL(20,2), GiaGocLuyKe) / CONVERT(DECIMAL(20,2), TongGiaGoc))) AS TienLuyKe
        FROM TyLePhanBo
    ),
    PhanBoTheoMuc AS (
        SELECT Nguon, Loai, Ma, TienLuyKe - LAG(TienLuyKe, 1, 0)
            OVER (PARTITION BY MaHoaDon, Nguon ORDER BY Loai, Ma) AS DoanhThu
        FROM PhanBoLuyKe
    ),
    XepHang AS (
        SELECT Nguon, Loai, Ma, SUM(DoanhThu) AS DoanhThu,
               ROW_NUMBER() OVER (PARTITION BY Nguon ORDER BY SUM(DoanhThu) DESC, Loai, Ma) AS Hang
        FROM PhanBoTheoMuc
        GROUP BY Nguon, Loai, Ma
        HAVING SUM(DoanhThu) > 0
    )
    SELECT x.Loai, x.Ma, COALESCE(p.TenPhim, sp.TenSanPham, cb.TenCombo) AS Ten, x.DoanhThu
    FROM XepHang x
    LEFT JOIN dbo.PHIM p ON x.Loai = 'Phim' AND p.MaPhim = x.Ma
    LEFT JOIN dbo.SAN_PHAM sp ON x.Loai = 'MonLe' AND sp.MaSanPham = x.Ma
    LEFT JOIN dbo.COMBO cb ON x.Loai = 'Combo' AND cb.MaCombo = x.Ma
    WHERE x.Hang <= 5
    ORDER BY x.Nguon, x.Hang;

    SELECT COALESCE(SUM(h.TienDichVu), 0) AS DoanhThuDichVuChuaPhanBo
    FROM #HoaDonDaThu h
    WHERE h.TienDichVu > 0 AND NOT EXISTS (
        SELECT 1 FROM dbo.CHI_TIET_DON_HANG ct WHERE ct.MaDonHang = h.MaDonHang
    );
END;
GO

USE CineMaxDB;
GO

IF TYPE_ID(N'dv.DanhSachNhanVienPhanCa') IS NULL
    EXEC(N'CREATE TYPE dv.DanhSachNhanVienPhanCa AS TABLE (MaNhanVien INT NOT NULL PRIMARY KEY)');
GO

-- Trả về ca trùng đầu tiên hoặc lý do nghỉ phép cho cả màn chọn người và bước lưu.
CREATE OR ALTER FUNCTION dv.fn_XungDotPhanCa(
    @MaNhanVien INT, @NgayLam DATE, @MaCa INT, @MaCumRap INT,
    @BatDau DATETIME2(0), @KetThuc DATETIME2(0))
RETURNS TABLE
AS
RETURN (
    SELECT TOP (1) MaLyDo, MaPhanCong, TenCumRap, BatDau, KetThuc
    FROM (
        SELECT CAST('TRUNG_CA' AS VARCHAR(32)) AS MaLyDo, p.MaPhanCong, r.TenCumRap,
               gio.BatDau, gio.KetThuc
        FROM dbo.PHAN_CONG_CA p
        JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
        JOIN dbo.CUM_RAP r ON r.MaCumRap = p.MaCumRap
        CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai <> N'Hủy'
          AND DATEDIFF(DAY, @NgayLam, p.NgayLam) BETWEEN -1 AND 1
          AND NOT (p.NgayLam = @NgayLam AND p.MaCa = @MaCa AND p.MaCumRap = @MaCumRap)
          AND gio.BatDau < @KetThuc AND gio.KetThuc > @BatDau

        UNION ALL

        SELECT 'DA_DUYET_NGHI_PHEP', NULL, NULL, CONVERT(DATETIME2(0), d.NgayBatDau),
               CONVERT(DATETIME2(0), d.NgayKetThuc)
        FROM dbo.DON_NGHI_PHEP d
        WHERE d.MaNhanVien = @MaNhanVien AND d.TrangThaiDuyet = N'Đã duyệt'
          AND d.NgayBatDau <= CONVERT(DATE, DATEADD(SECOND, -1, @KetThuc))
          AND d.NgayKetThuc >= CONVERT(DATE, @BatDau)
    ) x
    ORDER BY CASE WHEN MaLyDo = 'TRUNG_CA' THEN 0 ELSE 1 END, BatDau, MaPhanCong
);
GO

-- QL2. Trả về danh sách ca và phân công trong bảy ngày tính từ ngày đầu tuần.
CREATE OR ALTER PROCEDURE dv.sp_DocLichPhanCa
    @MaQuanLy INT,
    @MaCumRap INT,
    @TuNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @TuNgay IS NULL OR @TuNgay > '99991224'
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua, CAST(CASE WHEN EXISTS (
        SELECT 1 FROM dbo.LICH_TUAN_TU_DONG WHERE MaCumRap = @MaCumRap AND DauTuan = @TuNgay
    ) THEN 1 ELSE 0 END AS BIT) AS DaLapTuDong;
    SELECT MaCa, TenCa, LoaiCa, GioBatDau, GioKetThuc, NghiTuPhut, SoPhutNghi
    FROM dv.v_CaPhanCongCoDinh ORDER BY ThuTu;

    SELECT p.MaPhanCong, p.MaCa, p.NgayLam, p.MaNhanVien, nv.HoTen, nv.LoaiNV, p.TrangThai,
           p.NguoiPhanCa, COALESCE(ql.HoTen, N'Hệ thống') AS TenNguoiPhanCa, p.NgayPhanCong, p.MaViTri, v.TenViTri
    FROM dbo.PHAN_CONG_CA p
    JOIN dv.v_CaPhanCongCoDinh ca ON ca.MaCa = p.MaCa
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien
    LEFT JOIN dbo.NHAN_VIEN ql ON ql.MaNhanVien = p.NguoiPhanCa
    LEFT JOIN dbo.VI_TRI_CA v ON v.MaViTri = p.MaViTri
    WHERE p.MaCumRap = @MaCumRap AND p.NgayLam >= @TuNgay AND p.NgayLam < DATEADD(DAY, 7, @TuNgay)
      AND p.TrangThai <> N'Hủy'
    ORDER BY p.NgayLam, p.MaCa, nv.HoTen, p.MaPhanCong;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_DocNhanVienCoThePhanCa
    @MaQuanLy INT,
    @MaCumRap INT,
    @NgayLam DATE,
    @MaCa INT,
    @TuKhoa NVARCHAR(100) = NULL,
    @LoaiNV NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    DECLARE @BatDau DATETIME2(0), @KetThuc DATETIME2(0), @NghiTuPhut SMALLINT, @SoPhutNghi SMALLINT;
    IF @NgayLam BETWEEN '19000109' AND '99991220'
        SELECT @BatDau = gio.BatDau, @KetThuc = gio.KetThuc, @NghiTuPhut = ca.NghiTuPhut, @SoPhutNghi = ca.SoPhutNghi
        FROM dv.v_CaPhanCongCoDinh ca
        CROSS APPLY dv.fn_KhungGioPhanCa(@NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE ca.MaCa = @MaCa;

    IF @BatDau IS NULL
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    SET @TuKhoa = NULLIF(TRIM(@TuKhoa), N'');
    DECLARE @MaTimKiem INT = TRY_CONVERT(INT, CASE WHEN LEFT(@TuKhoa, 2) = N'NV' THEN SUBSTRING(@TuKhoa, 3, 100) ELSE @TuKhoa END);
    SELECT 'OK' AS MaKetQua, @BatDau AS BatDau, @KetThuc AS KetThuc;
    SELECT nv.MaNhanVien, nv.HoTen, nv.LoaiNV,
           CASE WHEN p.MaPhanCong IS NOT NULL THEN 'DA_PHAN_CONG' ELSE COALESCE(x.MaLyDo, qt.MaLyDo, 'CO_THE_CHON') END AS MaTrangThai,
           x.TenCumRap AS TenCumRapTrung, x.BatDau AS BatDauXungDot, x.KetThuc AS KetThucXungDot
    FROM dbo.NHAN_VIEN nv
    LEFT JOIN dbo.PHAN_CONG_CA p
      ON p.MaNhanVien = nv.MaNhanVien AND p.MaCa = @MaCa AND p.NgayLam = @NgayLam AND p.MaCumRap = @MaCumRap
      AND p.TrangThai <> N'Hủy'
    OUTER APPLY dv.fn_XungDotPhanCa(nv.MaNhanVien, @NgayLam, @MaCa, @MaCumRap, @BatDau, @KetThuc) x
    CROSS APPLY dv.fn_KiemTraQuyTacCa(nv.MaNhanVien, @NgayLam, @MaCa, @MaCumRap, @BatDau, @KetThuc, @NghiTuPhut, @SoPhutNghi) qt
    WHERE nv.MaCumRapQuanLy = @MaCumRap AND nv.TrangThai = N'Đang làm' AND nv.LoaiNV <> N'Quản trị hệ thống'
      AND (@LoaiNV IS NULL OR nv.LoaiNV = @LoaiNV)
      AND (@TuKhoa IS NULL OR nv.MaNhanVien = @MaTimKiem OR CHARINDEX(@TuKhoa, nv.HoTen) > 0)
    ORDER BY nv.HoTen, nv.MaNhanVien;

    SELECT n.MaNhanVien, v.MaViTri, v.TenViTri
    FROM dbo.NHAN_VIEN_VI_TRI n JOIN dbo.VI_TRI_CA v ON v.MaViTri = n.MaViTri
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = n.MaNhanVien
    WHERE nv.MaCumRapQuanLy = @MaCumRap AND nv.LoaiNV <> N'Quản trị hệ thống'
      AND EXISTS (SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) q WHERE q.MaViTri = n.MaViTri)
      AND ((nv.TrangThai = N'Đang làm'
          AND (@LoaiNV IS NULL OR nv.LoaiNV = @LoaiNV)
          AND (@TuKhoa IS NULL OR nv.MaNhanVien = @MaTimKiem OR CHARINDEX(@TuKhoa, nv.HoTen) > 0))
          OR EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA p WHERE p.MaNhanVien = n.MaNhanVien
                      AND p.MaCumRap = @MaCumRap AND p.MaCa = @MaCa AND p.NgayLam = @NgayLam
                      AND p.TrangThai = N'Đã phân công'))
    ORDER BY n.MaNhanVien, v.MaViTri;
END;
GO

-- Danh sách đã tải chỉ gồm các dòng Đã phân công. Danh sách lưu là toàn bộ đội sau chỉnh sửa.
-- Danh sách lưu rỗng dùng để bỏ mọi phân công còn hiệu lực trong ca đã chọn.
CREATE OR ALTER PROCEDURE dv.sp_LuuPhanCongCa
    @MaQuanLy INT,
    @MaCumRap INT,
    @NgayLam DATE,
    @MaCa INT,
    @DanhSachDaTai dv.DanhSachNhanVienPhanCa READONLY,
    @DanhSachNhanVien dv.DanhSachNhanVienPhanCa READONLY,
    @ViTri dv.ViTriPhanCa READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    DECLARE @BatDau DATETIME2(0), @KetThuc DATETIME2(0), @NghiTuPhut SMALLINT, @SoPhutNghi SMALLINT;
    IF @NgayLam BETWEEN '19000109' AND '99991220'
        SELECT @BatDau = gio.BatDau, @KetThuc = gio.KetThuc, @NghiTuPhut = ca.NghiTuPhut, @SoPhutNghi = ca.SoPhutNghi
        FROM dv.v_CaPhanCongCoDinh ca
        CROSS APPLY dv.fn_KhungGioPhanCa(@NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE ca.MaCa = @MaCa;

    IF @BatDau IS NULL OR EXISTS (SELECT MaNhanVien FROM @ViTri EXCEPT SELECT MaNhanVien FROM @DanhSachNhanVien)
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    IF @KetThuc <= @LucNay
    BEGIN
        SELECT 'CA_DA_KET_THUC' AS MaKetQua;
        RETURN;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoDongThayDoi INT = 0;
    DECLARE @XungDot TABLE (MaNhanVien INT PRIMARY KEY, MaLyDo VARCHAR(32),
                            TenCumRapTrung NVARCHAR(100), BatDauXungDot DATETIME2(0), KetThucXungDot DATETIME2(0));
    DECLARE @HienTai dv.DanhSachNhanVienPhanCa, @CanKhoa dv.DanhSachNhanVienPhanCa;
    DECLARE @PhanViTri TABLE (MaNhanVien INT PRIMARY KEY, MaViTri VARCHAR(20) NULL);
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION LuuPhanCongCa;

        DECLARE @KhoaCa INT, @TaiNguyen NVARCHAR(255) = CONCAT(N'PhanCongCa:', @MaCumRap, N':', CONVERT(CHAR(8), @NgayLam, 112), N':', @MaCa),
                @TaiNguyenTuan NVARCHAR(255) = CONCAT(N'PhanCongTuan:', @MaCumRap, N':', CONVERT(CHAR(8), dv.fn_ThuHai(@NgayLam), 112));
        EXEC @KhoaCa = sys.sp_getapplock @Resource = @TaiNguyenTuan, @LockMode = 'Shared',
             @LockOwner = 'Transaction', @LockTimeout = 5000;
        IF @KhoaCa >= 0
            EXEC @KhoaCa = sys.sp_getapplock @Resource = @TaiNguyen, @LockMode = 'Exclusive',
                 @LockOwner = 'Transaction', @LockTimeout = 5000;

        IF @KhoaCa < 0
            SET @MaKetQua = 'THU_LAI';
        ELSE
            INSERT @HienTai
            SELECT MaNhanVien FROM dbo.PHAN_CONG_CA
            WHERE MaCumRap = @MaCumRap AND NgayLam = @NgayLam AND MaCa = @MaCa AND TrangThai = N'Đã phân công';

        IF @MaKetQua = 'OK'
        BEGIN
            INSERT @CanKhoa SELECT MaNhanVien FROM @HienTai UNION SELECT MaNhanVien FROM @DanhSachNhanVien;

            -- Khóa từng hồ sơ theo mã tăng dần, kể cả khi hai ca thuộc hai cụm khác nhau.
            -- Duyệt nghỉ phép cũng khóa hồ sơ trước khi kiểm tra lịch.
            DECLARE @Nguoi INT = (SELECT MIN(MaNhanVien) FROM @CanKhoa), @MaDaKhoa INT;
            WHILE @Nguoi IS NOT NULL
            BEGIN
                SELECT @MaDaKhoa = MaNhanVien FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK) WHERE MaNhanVien = @Nguoi;
                SELECT @Nguoi = MIN(MaNhanVien) FROM @CanKhoa WHERE MaNhanVien > @Nguoi;
            END;

            SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
            IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
                SET @MaKetQua = 'KHONG_CO_QUYEN';
            ELSE IF @KetThuc <= @LucNay
                SET @MaKetQua = 'CA_DA_KET_THUC';
            -- Nghỉ việc có thể hủy phân công trong lúc thủ tục đang chờ khóa hồ sơ.
            ELSE IF EXISTS (SELECT MaNhanVien FROM @HienTai EXCEPT SELECT MaNhanVien FROM @DanhSachDaTai)
                 OR EXISTS (SELECT MaNhanVien FROM @DanhSachDaTai EXCEPT SELECT MaNhanVien FROM @HienTai)
                 OR EXISTS (
                     SELECT 1 FROM @HienTai h
                     JOIN dbo.PHAN_CONG_CA p ON p.MaNhanVien = h.MaNhanVien AND p.MaCa = @MaCa AND p.NgayLam = @NgayLam
                     LEFT JOIN @ViTri v ON v.MaNhanVien = h.MaNhanVien
                     WHERE p.TrangThai <> N'Đã phân công'
                        OR (v.MaNhanVien IS NOT NULL AND ISNULL(p.MaViTri, '') <> ISNULL(v.MaViTriDaTai, ''))
                 )
                SET @MaKetQua = 'LICH_CA_DA_THAY_DOI';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            INSERT @PhanViTri
            SELECT s.MaNhanVien, COALESCE(v.MaViTri, CASE WHEN h.MaNhanVien IS NULL THEN macDinh.MaViTri ELSE p.MaViTri END)
            FROM @DanhSachNhanVien s
            LEFT JOIN @HienTai h ON h.MaNhanVien = s.MaNhanVien
            LEFT JOIN @ViTri v ON v.MaNhanVien = s.MaNhanVien
            LEFT JOIN dbo.PHAN_CONG_CA p ON p.MaNhanVien = h.MaNhanVien AND p.MaCa = @MaCa AND p.NgayLam = @NgayLam
            OUTER APPLY (SELECT MIN(MaViTri) AS MaViTri FROM dbo.NHAN_VIEN_VI_TRI
                         WHERE MaNhanVien = s.MaNhanVien HAVING COUNT(*) = 1) macDinh;

            INSERT @XungDot
            SELECT s.MaNhanVien,
                   CASE
                       WHEN nv.MaNhanVien IS NULL OR nv.TrangThai <> N'Đang làm' OR nv.LoaiNV = N'Quản trị hệ thống'
                           THEN 'NHAN_VIEN_KHONG_HOP_LE'
                       WHEN nv.MaCumRapQuanLy IS NULL OR nv.MaCumRapQuanLy <> @MaCumRap
                           THEN 'NHAN_VIEN_KHAC_CUM'
                       WHEN p.TrangThai = N'Hoàn thành' THEN 'CA_DA_HOAN_THANH'
                       ELSE COALESCE(x.MaLyDo, qt.MaLyDo)
                   END,
                   x.TenCumRap, x.BatDau, x.KetThuc
            FROM @DanhSachNhanVien s
            LEFT JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = s.MaNhanVien
            LEFT JOIN dbo.PHAN_CONG_CA p
              ON p.MaNhanVien = s.MaNhanVien AND p.MaCa = @MaCa AND p.NgayLam = @NgayLam AND p.MaCumRap = @MaCumRap
            OUTER APPLY dv.fn_XungDotPhanCa(s.MaNhanVien, @NgayLam, @MaCa, @MaCumRap, @BatDau, @KetThuc) x
            CROSS APPLY dv.fn_KiemTraQuyTacCa(s.MaNhanVien, @NgayLam, @MaCa, @MaCumRap, @BatDau, @KetThuc, @NghiTuPhut, @SoPhutNghi) qt
            WHERE nv.MaNhanVien IS NULL OR nv.TrangThai <> N'Đang làm' OR nv.LoaiNV = N'Quản trị hệ thống'
               OR nv.MaCumRapQuanLy IS NULL OR nv.MaCumRapQuanLy <> @MaCumRap
               OR (NOT EXISTS (SELECT 1 FROM @HienTai h WHERE h.MaNhanVien = s.MaNhanVien)
                   AND (p.TrangThai = N'Hoàn thành' OR x.MaLyDo IS NOT NULL OR qt.MaLyDo IS NOT NULL));

            INSERT @XungDot (MaNhanVien, MaLyDo)
            SELECT p.MaNhanVien, CASE WHEN p.MaViTri IS NULL THEN 'CHUA_CHON_VI_TRI' ELSE 'VI_TRI_KHONG_HOP_LE' END
            FROM @PhanViTri p JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien
            WHERE (NOT EXISTS (SELECT 1 FROM @HienTai h WHERE h.MaNhanVien = p.MaNhanVien)
                   OR EXISTS (SELECT 1 FROM @ViTri v WHERE v.MaNhanVien = p.MaNhanVien))
              AND NOT EXISTS (SELECT 1 FROM @XungDot x WHERE x.MaNhanVien = p.MaNhanVien)
              AND NOT EXISTS (
                  SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) q
                  JOIN dbo.NHAN_VIEN_VI_TRI v ON v.MaNhanVien = p.MaNhanVien AND v.MaViTri = q.MaViTri
                  WHERE q.MaViTri = p.MaViTri
              );

            IF EXISTS (SELECT 1 FROM @XungDot)
                SET @MaKetQua = 'XUNG_DOT_PHAN_CA';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE p SET TrangThai = N'Hủy'
            FROM dbo.PHAN_CONG_CA p
            JOIN @HienTai h ON h.MaNhanVien = p.MaNhanVien
            WHERE p.MaCumRap = @MaCumRap AND p.NgayLam = @NgayLam AND p.MaCa = @MaCa AND p.TrangThai = N'Đã phân công'
              AND NOT EXISTS (SELECT 1 FROM @DanhSachNhanVien d WHERE d.MaNhanVien = p.MaNhanVien);
            SET @SoDongThayDoi = @@ROWCOUNT;

            -- Tái sử dụng phân công đã hủy vì bảng có khóa duy nhất theo nhân viên, ca và ngày.
            UPDATE p SET TrangThai = N'Đã phân công', MaCumRap = @MaCumRap,
                         NguoiPhanCa = @MaQuanLy, NgayPhanCong = @LucNay, MaViTri = s.MaViTri
            FROM dbo.PHAN_CONG_CA p
            JOIN @PhanViTri s ON s.MaNhanVien = p.MaNhanVien
            WHERE p.MaCa = @MaCa AND p.NgayLam = @NgayLam AND p.TrangThai = N'Hủy';
            SET @SoDongThayDoi += @@ROWCOUNT;

            INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, NgayPhanCong, MaViTri)
            SELECT s.MaNhanVien, @MaQuanLy, @MaCumRap, @MaCa, @NgayLam, @LucNay, s.MaViTri
            FROM @PhanViTri s
            WHERE NOT EXISTS (
                SELECT 1 FROM dbo.PHAN_CONG_CA p
                WHERE p.MaNhanVien = s.MaNhanVien AND p.MaCa = @MaCa AND p.NgayLam = @NgayLam
            );
            SET @SoDongThayDoi += @@ROWCOUNT;

            UPDATE p SET MaViTri = v.MaViTri
            FROM dbo.PHAN_CONG_CA p JOIN @HienTai h ON h.MaNhanVien = p.MaNhanVien
            JOIN @ViTri v ON v.MaNhanVien = h.MaNhanVien
            WHERE p.MaCa = @MaCa AND p.NgayLam = @NgayLam AND p.MaCumRap = @MaCumRap
              AND p.TrangThai = N'Đã phân công' AND ISNULL(p.MaViTri, '') <> v.MaViTri;
            SET @SoDongThayDoi += @@ROWCOUNT;
        END;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION LuuPhanCongCa;
        THROW;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @SoDongThayDoi AS SoDongThayDoi;
    SELECT MaNhanVien, MaLyDo, TenCumRapTrung, BatDauXungDot, KetThucXungDot FROM @XungDot ORDER BY MaNhanVien;
END;
GO

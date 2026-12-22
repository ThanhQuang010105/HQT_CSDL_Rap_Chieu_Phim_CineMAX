USE CineMaxDB;
GO

IF TYPE_ID(N'dv.ViTriPhanCa') IS NULL
    EXEC(N'CREATE TYPE dv.ViTriPhanCa AS TABLE (MaNhanVien INT PRIMARY KEY, MaViTri VARCHAR(20) NOT NULL, MaViTriDaTai VARCHAR(20) NULL)');
GO

CREATE OR ALTER FUNCTION dv.fn_ThuHai(@Ngay DATE)
RETURNS DATE
AS
BEGIN
    RETURN DATEADD(DAY, -((DATEDIFF(DAY, '19000101', @Ngay) % 7 + 7) % 7), @Ngay);
END;
GO

CREATE OR ALTER FUNCTION dv.fn_KiemTraQuyTacCa(
    @MaNhanVien INT, @NgayLam DATE, @MaCa INT, @MaCumRap INT, @BatDau DATETIME2(0), @KetThuc DATETIME2(0),
    @NghiTuPhut SMALLINT, @SoPhutNghi SMALLINT)
RETURNS TABLE
AS
RETURN (
    WITH Tuan AS (
        SELECT dv.fn_ThuHai(CONVERT(DATE, @BatDau)) AS DauTuan
        UNION
        SELECT dv.fn_ThuHai(CONVERT(DATE, DATEADD(SECOND, -1, @KetThuc)))
    ), CaDaXep AS (
        SELECT gio.BatDau, gio.KetThuc, ca.NghiTuPhut, ca.SoPhutNghi
        FROM dbo.PHAN_CONG_CA p
        JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
        CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai <> N'Hủy'
          AND p.NgayLam BETWEEN DATEADD(DAY, -8, @NgayLam) AND DATEADD(DAY, 8, @NgayLam)
          AND NOT (p.NgayLam = @NgayLam AND p.MaCa = @MaCa AND p.MaCumRap = @MaCumRap)
    ), TatCaCa AS (
        SELECT BatDau, KetThuc, NghiTuPhut, SoPhutNghi FROM CaDaXep
        UNION ALL SELECT @BatDau, @KetThuc, @NghiTuPhut, @SoPhutNghi
    )
    SELECT CASE
        WHEN EXISTS (
            SELECT 1 FROM CaDaXep c
            WHERE (c.KetThuc <= @BatDau AND c.KetThuc > DATEADD(HOUR, -8, @BatDau))
               OR (c.BatDau >= @KetThuc AND c.BatDau < DATEADD(HOUR, 8, @KetThuc))
        ) THEN 'NGHI_GIUA_CA_DUOI_8_GIO'
        WHEN EXISTS (
            SELECT t.DauTuan FROM Tuan t
            JOIN TatCaCa c ON c.KetThuc > t.DauTuan AND c.BatDau < DATEADD(DAY, 7, t.DauTuan)
            CROSS APPLY (VALUES (
                GREATEST(c.BatDau, CONVERT(DATETIME2(0), t.DauTuan)),
                LEAST(c.KetThuc, DATEADD(DAY, 7, CONVERT(DATETIME2(0), t.DauTuan))),
                DATEADD(MINUTE, c.NghiTuPhut, c.BatDau)
            )) x(TuLuc, DenLuc, LucBatDauNghi)
            GROUP BY t.DauTuan
            HAVING SUM(DATEDIFF(SECOND, x.TuLuc, x.DenLuc) -
                GREATEST(0, DATEDIFF(SECOND, GREATEST(x.TuLuc, x.LucBatDauNghi),
                                 LEAST(x.DenLuc, DATEADD(MINUTE, c.SoPhutNghi, x.LucBatDauNghi))))) > 48 * 3600
        ) THEN 'VUOT_48_GIO_TUAN'
    END AS MaLyDo
);
GO

CREATE OR ALTER PROCEDURE dv.sp_ViTriNhanVien
    @MaQuanLy INT, @MaCumRap INT, @MaNhanVien INT = NULL, @LoaiNV NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Luc DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @Luc))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;
    IF @MaNhanVien IS NOT NULL
    BEGIN
        SET @LoaiNV = NULL;
        SELECT @LoaiNV = LoaiNV FROM dbo.NHAN_VIEN
        WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống';
        IF @LoaiNV IS NULL
        BEGIN
            SELECT 'KHONG_TIM_THAY_NHAN_VIEN' AS MaKetQua;
            RETURN;
        END;
    END;
    SELECT 'OK' AS MaKetQua;
    SELECT v.MaViTri, v.TenViTri, CONVERT(BIT, CASE WHEN n.MaNhanVien IS NULL THEN 0 ELSE 1 END) AS DuDieuKien
    FROM dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV) v
    LEFT JOIN dbo.NHAN_VIEN_VI_TRI n ON n.MaViTri = v.MaViTri AND n.MaNhanVien = @MaNhanVien
    ORDER BY CASE v.MaViTri WHEN 'BOX_OFFICE' THEN 1 WHEN 'CONCESSION' THEN 2 ELSE 3 END;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_LuuViTriNhanVien
    @MaQuanLy INT, @MaCumRap INT, @MaNhanVien INT,
    @ViTri dv.DanhSachViTri READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @Luc DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @Ma VARCHAR(32) = 'OK', @LoaiNV NVARCHAR(30);
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @Luc))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;
    BEGIN TRANSACTION;
    SELECT @LoaiNV = LoaiNV FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
    WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống';

    IF @LoaiNV IS NULL
        SET @Ma = 'KHONG_TIM_THAY_NHAN_VIEN';
    ELSE IF EXISTS (SELECT MaViTri FROM @ViTri EXCEPT SELECT MaViTri FROM dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV))
         OR (@LoaiNV IN (N'Quản lý', N'Kỹ thuật') AND NOT EXISTS (SELECT 1 FROM @ViTri))
        SET @Ma = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF EXISTS (
        SELECT 1 FROM dbo.PHAN_CONG_CA p JOIN dbo.CA_LAM c ON c.MaCa = p.MaCa
        CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, c.GioBatDau, c.GioKetThuc) g
        WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai = N'Đã phân công' AND g.KetThuc > @Luc
          AND p.MaViTri IS NOT NULL AND NOT EXISTS (SELECT 1 FROM @ViTri v WHERE v.MaViTri = p.MaViTri)
    )
        SET @Ma = 'VI_TRI_DANG_CO_CA';
    ELSE
    BEGIN
        DELETE dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien = @MaNhanVien AND MaViTri NOT IN (SELECT MaViTri FROM @ViTri);
        INSERT dbo.NHAN_VIEN_VI_TRI
        SELECT @MaNhanVien, v.MaViTri FROM @ViTri v
        WHERE NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI n WHERE n.MaNhanVien = @MaNhanVien AND n.MaViTri = v.MaViTri);
    END;
    COMMIT TRANSACTION;
    SELECT @Ma AS MaKetQua;
END;
GO

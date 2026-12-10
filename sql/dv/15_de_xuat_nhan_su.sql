USE CineMaxDB;
GO

CREATE OR ALTER FUNCTION dv.fn_DinhMucNhanSuCa(
    @MaCumRap INT, @BatDau DATETIME2(0), @KetThuc DATETIME2(0))
RETURNS TABLE
AS
RETURN (
    WITH CaoDiem AS (
        SELECT CONVERT(BIT, CASE WHEN EXISTS (
            SELECT 1
            FROM (VALUES (CONVERT(DATE, @BatDau)), (CONVERT(DATE, @KetThuc))) n(Ngay)
            WHERE DATEDIFF(DAY, dv.fn_ThuHai(n.Ngay), n.Ngay) >= 4
              AND @BatDau < DATEADD(MINUTE, 22 * 60 + 30, CONVERT(DATETIME2(0), n.Ngay))
              AND @KetThuc > DATEADD(HOUR, 17, CONVERT(DATETIME2(0), n.Ngay))
        ) THEN 1 ELSE 0 END) AS CaoDiem
    ), PhimKetThuc AS (
        SELECT DISTINCT sc.MaPhong, gio.LucKetThuc
        FROM dbo.SUAT_CHIEU sc
        JOIN dbo.PHONG_CHIEU p ON p.MaPhong = sc.MaPhong
        JOIN dbo.PHIM f ON f.MaPhim = sc.MaPhim
        CROSS APPLY (VALUES (DATEADD(MINUTE, f.ThoiLuong, sc.ThoiGianBatDau))) gio(LucKetThuc)
        WHERE p.MaCumRap = @MaCumRap AND sc.TrangThai = N'Mở bán'
          AND sc.ThoiGianBatDau < @KetThuc AND sc.ThoiGianKetThuc >= @BatDau
          AND gio.LucKetThuc >= @BatDau AND gio.LucKetThuc < @KetThuc
    ), SoPhong AS (
        SELECT COALESCE(MAX(n.SoPhong), 0) AS PhongKetThucSatNhau
        FROM PhimKetThuc m
        CROSS APPLY (
            SELECT COUNT(DISTINCT k.MaPhong) AS SoPhong
            FROM PhimKetThuc k
            WHERE k.LucKetThuc BETWEEN m.LucKetThuc AND DATEADD(MINUTE, 15, m.LucKetThuc)
        ) n
    )
    SELECT v.ThuTu, v.MaViTri, vt.TenViTri, cao.CaoDiem, p.PhongKetThucSatNhau,
           CASE WHEN v.MaViTri = 'FLOOR'
                THEN GREATEST(IIF(cao.CaoDiem = 1, v.CaoDiem, v.Thuong),
                              CASE WHEN p.PhongKetThucSatNhau >= 3 THEN 2 * ((p.PhongKetThucSatNhau + 3) / 4) ELSE 0 END)
                ELSE IIF(cao.CaoDiem = 1, v.CaoDiem, v.Thuong)
           END AS SoNguoiDeXuat
    FROM (VALUES (1, 'BOX_OFFICE', 1, 3), (2, 'CONCESSION', 2, 5), (3, 'FLOOR', 2, 4), (4, 'TECHNICAL', 1, 2))
         v(ThuTu, MaViTri, Thuong, CaoDiem)
    JOIN dbo.VI_TRI_CA vt ON vt.MaViTri = v.MaViTri
    CROSS JOIN CaoDiem cao
    CROSS JOIN SoPhong p
);
GO

CREATE OR ALTER PROCEDURE dv.sp_DeXuatNhanSuCa
    @MaQuanLy INT,
    @MaCumRap INT,
    @NgayLam DATE,
    @MaCa INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    DECLARE @BatDau DATETIME2(0), @KetThuc DATETIME2(0);
    IF @NgayLam BETWEEN '19000109' AND '99991220'
        SELECT @BatDau = gio.BatDau, @KetThuc = gio.KetThuc
        FROM dv.v_CaPhanCongCoDinh ca
        CROSS APPLY dv.fn_KhungGioPhanCa(@NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE ca.MaCa = @MaCa;

    IF @BatDau IS NULL
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @DinhMuc TABLE (
        ThuTu INT PRIMARY KEY, MaViTri VARCHAR(20), TenViTri NVARCHAR(60),
        CaoDiem BIT, PhongKetThucSatNhau INT, SoNguoiDeXuat INT
    );
    INSERT @DinhMuc SELECT * FROM dv.fn_DinhMucNhanSuCa(@MaCumRap, @BatDau, @KetThuc);

    SELECT TOP (1) 'OK' AS MaKetQua, CaoDiem, PhongKetThucSatNhau FROM @DinhMuc ORDER BY ThuTu;
    SELECT MaViTri, TenViTri, SoNguoiDeXuat FROM @DinhMuc ORDER BY ThuTu;
END;
GO

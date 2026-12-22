USE CineMaxDB;
GO

CREATE OR ALTER FUNCTION dv.fn_CaHienTaiHoacSapToi(@MaNhanVien int, @LucNay datetime2(7))
RETURNS TABLE
AS
RETURN (
    SELECT TOP (1) c.MaCumRap, c.TenCumRap, gio.BatDau, gio.KetThuc, p.MaPhanCong, p.MaViTri, p.MaCa
    FROM PHAN_CONG_CA p
    JOIN CA_LAM ca ON ca.MaCa = p.MaCa
    JOIN CUM_RAP c ON c.MaCumRap = p.MaCumRap
    CROSS APPLY (VALUES (
        DATEADD(day, DATEDIFF(day, '19000101', p.NgayLam), CAST(ca.GioBatDau AS datetime2)),
        DATEADD(day, DATEDIFF(day, '19000101', p.NgayLam)
                     + CASE WHEN ca.GioKetThuc < ca.GioBatDau THEN 1 ELSE 0 END,
                CAST(ca.GioKetThuc AS datetime2))
    )) gio(BatDau, KetThuc)
    WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai = N'Đã phân công'
      AND p.NgayLam >= DATEADD(day, -1, CONVERT(date, @LucNay))
      AND gio.KetThuc > @LucNay
    ORDER BY CASE WHEN gio.BatDau <= @LucNay THEN 0 ELSE 1 END,
             CASE WHEN gio.BatDau <= @LucNay THEN gio.BatDau END DESC,
             gio.BatDau, p.MaPhanCong
);
GO

-- Quản lý có quyền tại rạp được phân công, độc lập với lịch ca.
-- Các nhân viên khác lấy quyền nghiệp vụ từ vị trí của ca đang trực.
-- Ca cũ chưa có vị trí tiếp tục dùng loại nhân viên để duy trì các lịch đã công bố.
CREATE OR ALTER FUNCTION dv.fn_QuyenNhanVienTrongCa(@MaNhanVien INT, @LucNay DATETIME2(7))
RETURNS TABLE
AS
RETURN (
    SELECT nv.MaNhanVien, nv.HoTen, ca.MaCumRap, ca.TenCumRap, ca.MaPhanCong,
           CASE
               WHEN v.MaViTri = 'MANAGER' THEN N'Quản lý'
               WHEN v.MaViTri = 'BOX_OFFICE' THEN N'Bán vé'
               WHEN v.MaViTri = 'CONCESSION' THEN N'Dịch vụ'
               WHEN v.MaViTri = 'FLOOR' THEN N'Soát vé và sảnh'
               WHEN v.MaViTri = 'TECHNICAL' THEN N'Kỹ thuật'
               WHEN ca.MaViTri IS NULL AND coDinh.MaCa IS NULL THEN nv.LoaiNV
           END AS LoaiNghiepVu
    FROM dbo.NHAN_VIEN nv
    CROSS APPLY dv.fn_CaHienTaiHoacSapToi(nv.MaNhanVien, @LucNay) ca
    LEFT JOIN dv.v_CaPhanCongCoDinh coDinh ON coDinh.MaCa = ca.MaCa
    OUTER APPLY (
        SELECT q.MaViTri
        FROM dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) q
        JOIN dbo.NHAN_VIEN_VI_TRI dat ON dat.MaNhanVien = nv.MaNhanVien AND dat.MaViTri = q.MaViTri
        WHERE q.MaViTri = ca.MaViTri
    ) v
    WHERE nv.MaNhanVien = @MaNhanVien AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
      AND nv.LoaiNV NOT IN (N'Quản trị hệ thống', N'Quản lý') AND ca.BatDau <= @LucNay

    UNION ALL

    SELECT nv.MaNhanVien, nv.HoTen, c.MaCumRap, c.TenCumRap, CAST(NULL AS INT), N'Quản lý'
    FROM dbo.NHAN_VIEN nv
    JOIN dbo.CUM_RAP c ON c.MaCumRap = nv.MaCumRapQuanLy
    WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
      AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
);
GO

CREATE OR ALTER PROCEDURE dv.sp_LayTaiKhoanNhanVien
    @TenDangNhap VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');

    SELECT nv.MaNhanVien, nv.HoTen, nv.LoaiNV, nv.ChucVu,
           nv.TrangThai, nv.TrangThaiTaiKhoan, nv.MatKhauMaHoa,
           q.MaCumRap, q.TenCumRap, q.MaPhanCong, q.LoaiNghiepVu, nv.DauPhienTaiKhoan,
           sap.BatDau AS BatDauSapToi, sap.KetThuc AS KetThucSapToi, sap.TenCumRap AS RapSapToi
    FROM dbo.NHAN_VIEN nv
    OUTER APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) q
    OUTER APPLY (
        SELECT ca.BatDau, ca.KetThuc, ca.TenCumRap
        FROM dv.fn_CaHienTaiHoacSapToi(nv.MaNhanVien, @LucNay) ca
        WHERE ca.BatDau > @LucNay
    ) sap
    WHERE nv.TenDangNhap = @TenDangNhap;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_KiemTraPhienNhanVien
    @MaNhanVien INT,
    @MaCumRap INT = NULL,
    @MaPhanCong INT = NULL,
    @DauPhienTaiKhoan UNIQUEIDENTIFIER = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');

    SELECT CAST(1 AS BIT) AS HopLe, COALESCE(q.LoaiNghiepVu, nv.LoaiNV) AS LoaiNV
    FROM dbo.NHAN_VIEN nv
    OUTER APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) q
    WHERE nv.MaNhanVien = @MaNhanVien AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
      AND nv.DauPhienTaiKhoan = @DauPhienTaiKhoan
      AND (nv.LoaiNV = N'Quản trị hệ thống'
           OR (q.MaCumRap = @MaCumRap AND q.LoaiNghiepVu IS NOT NULL
               AND (q.MaPhanCong = @MaPhanCong
                    OR (nv.LoaiNV = N'Quản lý' AND q.MaPhanCong IS NULL AND @MaPhanCong IS NULL))));
END;
GO

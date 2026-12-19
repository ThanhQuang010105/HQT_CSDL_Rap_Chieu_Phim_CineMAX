SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'CineMax CI Danh mục', N'TP.HCM', N'Rạp thử danh mục');
DECLARE @Rap INT = CONVERT(INT, SCOPE_IDENTITY());
DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
DECLARE @NguoiPhanCa INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');

INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
                      LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT mau.LoaiNV, mau.HoTen, '20000101', N'Khác', mau.CCCD, mau.DienThoai,
       10000000, mau.TenDangNhap, nv.MatKhauMaHoa, N'Hoạt động'
FROM (VALUES
    (N'Quản lý', N'Quản lý CI Danh mục', '079000009021', '0900009021', 'ci.ql.catalog', 'ql.nam01'),
    (N'Dịch vụ', N'Nhân viên CI Danh mục', '079000009022', '0900009022', 'ci.dv.catalog', 'nv.dichvu01')
) mau (LoaiNV, HoTen, CCCD, DienThoai, TenDangNhap, TaiKhoanMau)
JOIN dbo.NHAN_VIEN nv ON nv.TenDangNhap = mau.TaiKhoanMau;

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.MaNhanVien, @NguoiPhanCa, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, @HomNay)
FROM dbo.NHAN_VIEN nv
CROSS JOIN dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE nv.TenDangNhap IN ('ci.ql.catalog', 'ci.dv.catalog')
  AND ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

-- Quản lý thử nghiệm được phân công vào cụm rạp của ca, như hồ sơ vận hành thật.
UPDATE n SET MaCumRapQuanLy=q.MaCumRap
FROM dbo.NHAN_VIEN n JOIN (
    SELECT MaNhanVien,MIN(MaCumRap) MaCumRap FROM dbo.PHAN_CONG_CA
    WHERE TrangThai<>N'Hủy' GROUP BY MaNhanVien HAVING COUNT(DISTINCT MaCumRap)=1
) q ON q.MaNhanVien=n.MaNhanVien
WHERE n.LoaiNV=N'Quản lý' AND n.MaCumRapQuanLy IS NULL;


INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
VALUES (N'CI Danh mục Nước ngọt', N'Nước', N'Ly', 39000);
DECLARE @Mon INT = CONVERT(INT, SCOPE_IDENTITY());
INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon) VALUES (@Mon, @Rap, 10);

INSERT dbo.COMBO (TenCombo, GiaCombo) VALUES (N'CI Danh mục Combo Nước', 65000);
DECLARE @Combo INT = CONVERT(INT, SCOPE_IDENTITY());
INSERT dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong) VALUES (@Combo, @Mon, 2);

COMMIT TRANSACTION;
GO

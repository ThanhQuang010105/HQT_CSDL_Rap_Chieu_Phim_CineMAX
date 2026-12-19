SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'CI Kiểm kê', N'TP.HCM', N'Rạp kiểm thử kiểm kê');
DECLARE @Rap INT = SCOPE_IDENTITY();
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'CI Rạp khác kiểm kê', N'TP.HCM', N'Rạp khác');
DECLARE @RapKhac INT = SCOPE_IDENTITY();

INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
    LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản lý', N'CI Quản lý kiểm kê', '19900101', N'Khác', '099999991001', '0900991001',
    10000000, 'ci.stocktake.manager', 'TEST_HASH', N'Hoạt động');
DECLARE @QuanLy INT = SCOPE_IDENTITY();
INSERT dbo.CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa)
VALUES (N'CI Kiểm kê nửa ngày đầu', '00:00', '12:00', N'Sáng');
DECLARE @CaDau INT = SCOPE_IDENTITY();
INSERT dbo.CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa)
VALUES (N'CI Kiểm kê nửa ngày sau', '12:00', '00:00', N'Tối');
DECLARE @CaSau INT = SCOPE_IDENTITY();
DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT @QuanLy, @QuanLy, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, @HomNay)
FROM (VALUES (@CaDau), (@CaSau)) ca(MaCa)
CROSS JOIN (VALUES (-1), (0), (1)) ngay(DoLech);

-- Quản lý thử nghiệm được phân công vào cụm rạp của ca, như hồ sơ vận hành thật.
UPDATE n SET MaCumRapQuanLy=q.MaCumRap
FROM dbo.NHAN_VIEN n JOIN (
    SELECT MaNhanVien,MIN(MaCumRap) MaCumRap FROM dbo.PHAN_CONG_CA
    WHERE TrangThai<>N'Hủy' GROUP BY MaNhanVien HAVING COUNT(DISTINCT MaCumRap)=1
) q ON q.MaNhanVien=n.MaNhanVien
WHERE n.LoaiNV=N'Quản lý' AND n.MaCumRapQuanLy IS NULL;


DECLARE @Mon TABLE (MaSanPham INT);
INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
OUTPUT inserted.MaSanPham INTO @Mon
VALUES (N'CI Kiểm kê bắp', N'Bắp', N'Phần', 55000),
       (N'CI Kiểm kê nước', N'Nước', N'Ly', 39000);
DECLARE @Bap INT = (SELECT MIN(MaSanPham) FROM @Mon);
DECLARE @Nuoc INT = (SELECT MAX(MaSanPham) FROM @Mon);
INSERT dbo.TON_KHO (MaSanPham, MaCumRap, SoLuongTon, MucTonToiThieu)
VALUES (@Bap, @Rap, 10, 3), (@Nuoc, @Rap, 20, 5), (@Bap, @RapKhac, 80, 7);

DECLARE @Dong dv.DongKiemKe;
DECLARE @PhienBanBap BINARY(8) = (SELECT PhienBan FROM dbo.TON_KHO WHERE MaSanPham = @Bap AND MaCumRap = @Rap);
DECLARE @PhienBanNuoc BINARY(8) = (SELECT PhienBan FROM dbo.TON_KHO WHERE MaSanPham = @Nuoc AND MaCumRap = @Rap);

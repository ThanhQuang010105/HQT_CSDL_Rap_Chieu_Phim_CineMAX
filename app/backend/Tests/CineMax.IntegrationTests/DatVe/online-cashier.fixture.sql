-- Nhân viên đang trong ca tại chính cụm rạp của phiếu Online trong CI.
DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
DECLARE @Hau VARCHAR(8) = RIGHT(CONCAT('00000000', ABS(CHECKSUM(NEWID())) % 100000000), 8);
DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.KHACH_HANG WHERE TenDangNhap = 'ci.f2.01');
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản lý', N'CI QR quản lý', '20000101', N'Khác', CONCAT('0781', @Hau), CONCAT('081', LEFT(@Hau, 7)), 8000000, CONCAT('ci.f3.ql', @Hau), @MatKhau, N'Hoạt động'),
       (@LoaiNV, N'CI F3 nhân viên', '20000101', N'Khác', CONCAT('0782', @Hau), CONCAT('082', LEFT(@Hau, 7)), 8000000, CONCAT('ci.f3.nv', @Hau), @MatKhau, N'Hoạt động');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.f3.ql', @Hau));
DECLARE @NhanVien INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = CONCAT('ci.f3.nv', @Hau));

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.Ma, @QuanLy, @Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, CONVERT(DATE, @LucNay))
FROM (VALUES (@QuanLy), (@NhanVien)) nv (Ma)
CROSS JOIN dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

-- Quản lý thử nghiệm được phân công vào cụm rạp của ca, như hồ sơ vận hành thật.
UPDATE n SET MaCumRapQuanLy=q.MaCumRap
FROM dbo.NHAN_VIEN n JOIN (
    SELECT MaNhanVien,MIN(MaCumRap) MaCumRap FROM dbo.PHAN_CONG_CA
    WHERE TrangThai<>N'Hủy' GROUP BY MaNhanVien HAVING COUNT(DISTINCT MaCumRap)=1
) q ON q.MaNhanVien=n.MaNhanVien
WHERE n.LoaiNV=N'Quản lý' AND n.MaCumRapQuanLy IS NULL;


SELECT CONCAT('ci.f3.nv', @Hau, '|', @QuanLy);

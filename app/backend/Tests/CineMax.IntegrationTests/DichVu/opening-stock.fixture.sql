SET QUOTED_IDENTIFIER ON;

SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
VALUES (N'Đang hoạt động', N'CineMax CI A', N'TP.HCM', N'Rạp kiểm thử A'),
       (N'Đang hoạt động', N'CineMax CI B', N'Đà Nẵng', N'Rạp kiểm thử B');

DECLARE @MatKhauMau VARCHAR(255) = (
    SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01'
);

INSERT dbo.NHAN_VIEN (
    LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
    LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan
)
SELECT N'Quản lý', v.HoTen, '19900101', N'Khác', v.CCCD, v.DienThoai,
       10000000, v.TenDangNhap, @MatKhauMau, N'Hoạt động'
FROM (VALUES
    (N'Quản lý CI A1', '079000009001', '0900009001', 'ci.ql.a1'),
    (N'Quản lý CI A2', '079000009002', '0900009002', 'ci.ql.a2'),
    (N'Quản lý CI B',  '079000009003', '0900009003', 'ci.ql.b')
) v (HoTen, CCCD, DienThoai, TenDangNhap);

-- Dùng hai ca demo liền nhau và ngày tương đối để CI chạy được cả khi qua nửa đêm.
DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
DECLARE @NguoiPhanCa INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');

INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.MaNhanVien, @NguoiPhanCa, rap.MaCumRap, ca.MaCa, DATEADD(DAY, ngay.DoLech, @HomNay)
FROM (VALUES ('ci.ql.a1', N'CineMax CI A'), ('ci.ql.a2', N'CineMax CI A'), ('ci.ql.b', N'CineMax CI B'))
    v (TenDangNhap, TenCumRap)
JOIN dbo.NHAN_VIEN nv ON nv.TenDangNhap = v.TenDangNhap
JOIN dbo.CUM_RAP rap ON rap.TenCumRap = v.TenCumRap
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


INSERT dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia)
VALUES (N'CI Tồn bằng 0', N'Bắp', N'Phần', 55000),
       (N'CI Tồn dương', N'Bắp', N'Phần', 55000),
       (N'CI Kiểm tra giao tác', N'Bắp', N'Phần', 55000),
       (N'CI Dòng mới kiểm tra giao tác', N'Bắp', N'Phần', 55000),
       (N'CI Hai phiên đồng thời', N'Bắp', N'Phần', 55000),
       (N'CI Bắp rang bơ E2E', N'Bắp', N'Phần', 55000);

COMMIT TRANSACTION;

SELECT MaCumRap FROM dbo.CUM_RAP
WHERE TenCumRap IN (N'CineMax CI A', N'CineMax CI B')
ORDER BY TenCumRap;
GO

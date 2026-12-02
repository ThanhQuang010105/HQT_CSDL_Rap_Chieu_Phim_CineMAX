/* =====================================================================
   CineMax - Du lieu mau cho nhan vien + SP dang nhap nhan vien
   Phu trach: nhom nhan su (bang NHAN_VIEN, CA_LAM, PHAN_CONG_CA, DON_NGHI_PHEP)
   Cach chay: mo bang SSMS (file UTF-8), chon dung database, bam Execute.
              Chay SAU script tao bang (CineMax_TaoCSDL_v2.sql).
   Chay lai duoc: moi dong deu kiem tra ton tai truoc khi them.

   !!! Chon database: sua dong USE ben duoi cho khop voi database ma
       app/backend/CineMax.Api/appsettings.json dang tro toi.
       (Script tao bang v2 tao database ten CineMax, con appsettings dung CineMaxDB.)

   MAT KHAU DEV cua moi tai khoan mau:  CineMax@123   (chi dung de phat trien)
   Cach luu mat khau (NHAN_VIEN.MatKhauMaHoa):  <salt 16 ky tu hex>$<SHA-256 hex>
       SHA-256 cua chuoi (salt + mat khau), viet HOA, khong co tien to 0x.
       Backend (AuthService) kiem tra theo dung cong thuc nay.

   Tai khoan mau:
     Ten dang nhap   Vai tro (LoaiNV)        Ghi chu
     admin           Quan tri he thong       tai khoan co san trong script v2
     ql.nam01        Quan ly
     nv.dichvu01     Dich vu
     nv.dichvu02     Dich vu
     nv.banve01      Ban ve (Thu ngan)
     nv.banve02      Ban ve
     nv.kythuat01    Ky thuat
     nv.kythuat02    Ky thuat                tai khoan bi KHOA  (thu thong bao khoa)
     nv.banve03      Ban ve                  nhan vien NGHI VIEC (thu thong bao dang nhap)
   ===================================================================== */
USE CineMaxDB;
GO

IF SCHEMA_ID(N'dv') IS NULL EXEC(N'CREATE SCHEMA dv AUTHORIZATION dbo');
GO

/* ---------- 1. Cum rap + ca lam (can cho phan cong va tieu de giao dien) ---------- */
IF NOT EXISTS (SELECT 1 FROM CUM_RAP WHERE TenCumRap = N'CineMax TP.HCM')
    INSERT INTO CUM_RAP (TenCumRap, ThanhPho, DiaChi)
    VALUES (N'CineMax TP.HCM', N'TP.HCM', N'Địa chỉ minh họa, TP.HCM');

IF NOT EXISTS (SELECT 1 FROM CA_LAM WHERE LoaiCa = N'Sáng')
    INSERT INTO CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa) VALUES (N'Ca sáng', '08:00', '12:00', N'Sáng');
IF NOT EXISTS (SELECT 1 FROM CA_LAM WHERE LoaiCa = N'Chiều')
    INSERT INTO CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa) VALUES (N'Ca chiều', '13:00', '17:00', N'Chiều');
IF NOT EXISTS (SELECT 1 FROM CA_LAM WHERE LoaiCa = N'Tối')
    INSERT INTO CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa) VALUES (N'Ca tối', '17:00', '22:00', N'Tối');
GO

/* ---------- 2. Nhan vien mau (CMND/CCCD, so dien thoai la du lieu gia) ---------- */
DECLARE @MatKhau VARCHAR(50) = 'CineMax@123';

INSERT INTO NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DiaChi, DienThoai,
                       ChucVu, LuongCoBan, TrangThai, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT v.LoaiNV, v.HoTen, CONVERT(DATE, v.NgaySinh, 23), v.GioiTinh, v.CCCD, v.DiaChi, v.DienThoai,
       v.ChucVu, v.Luong, v.TrangThai, v.TenDangNhap,
       v.Salt + '$' + CONVERT(VARCHAR(64), HASHBYTES('SHA2_256', v.Salt + @MatKhau), 2),
       v.TrangThaiTK
FROM (VALUES
 (N'Quản lý', N'Trần Hoàng Nam',   '1990-03-15', N'Nam', '079190000001', N'Địa chỉ minh họa, TP.HCM', '0900000001', N'Quản lý rạp',   15000000, N'Đang làm',  'ql.nam01',     '061adb2d46c919d0', N'Hoạt động'),
 (N'Dịch vụ', N'Nguyễn Minh Anh',  '2002-08-12', N'Nữ',  '079202000002', N'Địa chỉ minh họa, TP.HCM', '0900000002', N'NV dịch vụ',    8000000, N'Đang làm',  'nv.dichvu01',  'eb0a3e9a7f753ff8', N'Hoạt động'),
 (N'Dịch vụ', N'Trần Gia Hân',     '2003-01-20', N'Nữ',  '079203000003', N'Địa chỉ minh họa, TP.HCM', '0900000003', N'NV dịch vụ',    8000000, N'Đang làm',  'nv.dichvu02',  '9d82af3e15feb0e1', N'Hoạt động'),
 (N'Bán vé',  N'Phạm Quốc Bảo',    '2001-05-09', N'Nam', '079201000004', N'Địa chỉ minh họa, TP.HCM', '0900000004', N'Thu ngân',      8500000, N'Đang làm',  'nv.banve01',   'ef168e38b96aebf8', N'Hoạt động'),
 (N'Bán vé',  N'Lê Thị Thu Hà',    '2000-11-30', N'Nữ',  '079200000005', N'Địa chỉ minh họa, TP.HCM', '0900000005', N'Bán vé',        8000000, N'Đang làm',  'nv.banve02',   'd43c1549d95ce931', N'Hoạt động'),
 (N'Kỹ thuật', N'Võ Minh Khoa',    '1998-07-02', N'Nam', '079198000006', N'Địa chỉ minh họa, TP.HCM', '0900000006', N'Kỹ thuật viên', 10000000, N'Đang làm', 'nv.kythuat01', 'e4abdfda7f0e3428', N'Hoạt động'),
 (N'Kỹ thuật', N'Trần Gia Linh',   '1999-09-18', N'Nữ',  '079199000007', N'Địa chỉ minh họa, TP.HCM', '0900000007', N'Kỹ thuật viên', 10000000, N'Đang làm', 'nv.kythuat02', 'b2544c2a6bf06cea', N'Khóa'),
 (N'Bán vé',  N'Đỗ Văn Hùng',      '1997-02-25', N'Nam', '079197000008', N'Địa chỉ minh họa, TP.HCM', '0900000008', N'Thu ngân',      8000000, N'Nghỉ việc', 'nv.banve03',   '658dc2e011b97269', N'Hoạt động')
) AS v (LoaiNV, HoTen, NgaySinh, GioiTinh, CCCD, DiaChi, DienThoai, ChucVu, Luong, TrangThai, TenDangNhap, Salt, TrangThaiTK)
WHERE NOT EXISTS (SELECT 1 FROM NHAN_VIEN n WHERE n.TenDangNhap = v.TenDangNhap);

-- Tai khoan admin tao san trong script v2 co mat khau tam CHANGE_ME_HASH: dat mat khau dev
-- va doi ten hien thi cho khop bao cao. Chi cap nhat khi con la gia tri tam.
UPDATE NHAN_VIEN
SET MatKhauMaHoa = '76b2dfc6b2bac130' + '$' + CONVERT(VARCHAR(64), HASHBYTES('SHA2_256', '76b2dfc6b2bac130' + @MatKhau), 2),
    HoTen = N'Lê Quốc Việt'
WHERE TenDangNhap = 'admin' AND MatKhauMaHoa = 'CHANGE_ME_HASH';
GO

/* ---------- 3. Phan ca mau (tuan 16/11 - 22/11/2026, khop man hinh Phan ca trong bao cao) ---------- */
DECLARE @MaCumRap INT = (SELECT MIN(MaCumRap) FROM CUM_RAP WHERE TenCumRap = N'CineMax TP.HCM');
DECLARE @MaQuanLy INT = (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');

INSERT INTO PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
SELECT nv.MaNhanVien, @MaQuanLy, @MaCumRap, ca.MaCa, CONVERT(DATE, p.Ngay, 23)
FROM (VALUES
 ('ql.nam01',     '2026-11-16', N'Sáng'), ('ql.nam01', '2026-11-17', N'Sáng'), ('ql.nam01', '2026-11-18', N'Sáng'),
 ('ql.nam01',     '2026-11-19', N'Sáng'), ('ql.nam01', '2026-11-20', N'Sáng'),
 ('nv.dichvu01',  '2026-11-17', N'Sáng'), ('nv.dichvu01', '2026-11-19', N'Chiều'),
 ('nv.dichvu02',  '2026-11-19', N'Chiều'), ('nv.dichvu02', '2026-11-20', N'Tối'),
 ('nv.banve01',   '2026-11-18', N'Sáng'), ('nv.banve01', '2026-11-19', N'Chiều'),
 ('nv.banve02',   '2026-11-19', N'Tối'),  ('nv.banve02', '2026-11-20', N'Sáng'),
 ('nv.kythuat01', '2026-11-19', N'Sáng'), ('nv.kythuat01', '2026-11-20', N'Sáng'),
 ('nv.kythuat02', '2026-11-18', N'Sáng')
) AS p (TenDangNhap, Ngay, LoaiCa)
JOIN NHAN_VIEN nv ON nv.TenDangNhap = p.TenDangNhap
JOIN (SELECT LoaiCa, MIN(MaCa) AS MaCa FROM CA_LAM GROUP BY LoaiCa) ca ON ca.LoaiCa = p.LoaiCa
WHERE @MaCumRap IS NOT NULL AND @MaQuanLy IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM PHAN_CONG_CA x
                  WHERE x.MaNhanVien = nv.MaNhanVien AND x.MaCa = ca.MaCa AND x.NgayLam = CONVERT(DATE, p.Ngay, 23));
GO

/* ---------- 4. Don nghi phep mau (man hinh Duyet don nghi phep) ---------- */
DECLARE @MaQuanLy2 INT = (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');

INSERT INTO DON_NGHI_PHEP (MaNhanVien, MaNguoiDuyet, NgayBatDau, NgayKetThuc, LyDo, TrangThaiDuyet, NgayDuyet)
SELECT nv.MaNhanVien,
       CASE WHEN d.TrangThai = N'Chờ duyệt' THEN NULL ELSE @MaQuanLy2 END,
       CONVERT(DATE, d.TuNgay, 23), CONVERT(DATE, d.DenNgay, 23), d.LyDo, d.TrangThai,
       CASE WHEN d.TrangThai = N'Chờ duyệt' THEN NULL ELSE CONVERT(DATETIME2(0), d.NgayDuyet, 120) END
FROM (VALUES
 ('nv.dichvu01', '2026-11-25', '2026-11-26', N'Việc gia đình', N'Chờ duyệt', NULL),
 ('nv.banve01',  '2026-11-10', '2026-11-10', N'Việc cá nhân',  N'Đã duyệt',  '2026-11-08 09:00:00')
) AS d (TenDangNhap, TuNgay, DenNgay, LyDo, TrangThai, NgayDuyet)
JOIN NHAN_VIEN nv ON nv.TenDangNhap = d.TenDangNhap
WHERE @MaQuanLy2 IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM DON_NGHI_PHEP x
                  WHERE x.MaNhanVien = nv.MaNhanVien AND x.NgayBatDau = CONVERT(DATE, d.TuNgay, 23));
GO

/* ---------- 5. SP dang nhap nhan vien (backend goi, khong viet SQL inline) ----------
   Tra ve toi da 1 dong: thong tin tai khoan + chuoi bam mat khau + cum rap cua lan phan ca gan nhat.
   Viec so khop mat khau do backend lam (AuthService), SP khong tra ve mat khau ro. */
CREATE OR ALTER PROCEDURE dv.sp_LayTaiKhoanNhanVien
    @TenDangNhap VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP (1)
           nv.MaNhanVien, nv.HoTen, nv.LoaiNV, nv.ChucVu,
           nv.TrangThai, nv.TrangThaiTaiKhoan, nv.MatKhauMaHoa,
           cr.MaCumRap, cr.TenCumRap
    FROM NHAN_VIEN nv
    OUTER APPLY (
        SELECT TOP (1) c.MaCumRap, c.TenCumRap
        FROM PHAN_CONG_CA p
        JOIN CUM_RAP c ON c.MaCumRap = p.MaCumRap
        WHERE p.MaNhanVien = nv.MaNhanVien AND p.TrangThai <> N'Hủy'
        ORDER BY p.NgayLam DESC, p.MaPhanCong DESC
    ) cr
    WHERE nv.TenDangNhap = @TenDangNhap;
END
GO

/* ---------- 6. Kiem tra nhanh (khong in chuoi bam) ---------- */
SELECT MaNhanVien, TenDangNhap, HoTen, LoaiNV, ChucVu, TrangThai, TrangThaiTaiKhoan
FROM NHAN_VIEN
ORDER BY MaNhanVien;
GO

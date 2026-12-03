/* =====================================================================
   CineMax - Du lieu mau để kiểm tra đăng nhập cho nhan vien + SP dang nhap nhan vien
   Phu trach: nhom nhan su (bang NHAN_VIEN, CA_LAM, PHAN_CONG_CA, DON_NGHI_PHEP)
   Cach chay: mo bang SSMS (file UTF-8), chon dung database, bam Execute.
              Chay SAU script tao bang (sql/00_contracts/01_taoCSDL.sql).
   Chay lai duoc: moi dong deu kiem tra ton tai truoc khi them.

   !!! Chon database: sua dong USE ben duoi cho khop voi database ma
       app/backend/CineMax.Api/appsettings.json dang tro toi.

   MAT KHAU DEV cua moi tai khoan mau:  CineMax@123   (chi dung de phat trien)
   Mat khau mau duoc bam san bang ASP.NET Core PasswordHasher (Identity V3), moi tai khoan mot salt.

   Xem bang tai khoan, mat khau va gio dang nhap trong README.md.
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
DECLARE @MatKhauMau TABLE (
    TenDangNhap VARCHAR(50) PRIMARY KEY,
    SaltCu VARCHAR(16) NULL,
    MaBamMoi VARCHAR(255) NOT NULL
);
INSERT INTO @MatKhauMau (TenDangNhap, SaltCu, MaBamMoi) VALUES
    ('ql.nam01', '061adb2d46c919d0', 'AQAAAAIAAYagAAAAEEy0bmUNMBBEdfKL3n1U+R9asCGtPhQguSDe400wVX1Emzs/lJkhqsjpW0/m7tJ92Q=='),
    ('nv.dichvu01', 'eb0a3e9a7f753ff8', 'AQAAAAIAAYagAAAAEC9WdY8SREgRmQ6RQW+8XOjQtFLd0FYyy9+okfZ9ZPiub1CpJXRUhul9TsCgg4OJCg=='),
    ('nv.dichvu02', '9d82af3e15feb0e1', 'AQAAAAIAAYagAAAAECiXboP1HWfqqWeyrxKeYqXq37nLXXjxyIuLpMiH9wFKkvpLDHY9VQNUWxrceM90Qw=='),
    ('nv.banve01', 'ef168e38b96aebf8', 'AQAAAAIAAYagAAAAENX0NNeiCegmwYt/eisxdZnOP9cSQbKdWBl3l32CQ2SY1QLaJnG2R4w+c+hxFPUJaw=='),
    ('nv.banve02', 'd43c1549d95ce931', 'AQAAAAIAAYagAAAAEORx1iDfrr3ESj5hTjRYiIiM9NQCmwoz3oeM9StNkvdWtwO78QVaOuxskJ1196ue5g=='),
    ('nv.kythuat01', 'e4abdfda7f0e3428', 'AQAAAAIAAYagAAAAEEeWa5NI8yJFl4oQOxwe19I27LmXVZwSQR8G1UeJv5P4trjFA9R4EVM0b82BGmSr8A=='),
    ('nv.kythuat02', 'b2544c2a6bf06cea', 'AQAAAAIAAYagAAAAECh+ffnQ9zPV4q0hKLEQSZrBxkepe+IGDFDXQYxFYYMVKFqwMU4uE5bs0sPMG8vs/Q=='),
    ('nv.banve03', '658dc2e011b97269', 'AQAAAAIAAYagAAAAEP5xbPNn01eshVeXGhyA+c3oKsDrhl7W70AJEjn9NxW046tl9Y3TPzo00C0b3jOlTQ=='),
    ('ql.linh02', NULL, 'AQAAAAIAAYagAAAAEFeUayHBAMfQZ/wuou9Zvmj9lmgFhSYQRj+qJSAS98nZWJqYsmLHDudbI03BpUTwhg=='),
    ('nv.dichvu03', NULL, 'AQAAAAIAAYagAAAAEFz/LQgHBldX7UhCwYjT8CMbV1iMwXLCmVwyW1R0GPjK+RVQ2Hole/2/SF+Xxj6vDg=='),
    ('nv.kythuat03', NULL, 'AQAAAAIAAYagAAAAEN+ZHGngrxIf31IC+nCevS5F2zzvJofRjSsgZ2bC+VZTmcIm1bVuZIRuC9NXrDFAHA=='),
    ('admin', '76b2dfc6b2bac130', 'AQAAAAIAAYagAAAAEKdWSh9X8hARraOCJ+4HK3x8yzI7vWfkEYAfCoxN5yzzQxrf0E/e8MQ8z8yU7AO5sg==');

INSERT INTO NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DiaChi, DienThoai,
                       ChucVu, LuongCoBan, TrangThai, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
SELECT v.LoaiNV, v.HoTen, CONVERT(DATE, v.NgaySinh, 23), v.GioiTinh, v.CCCD, v.DiaChi, v.DienThoai,
       v.ChucVu, v.Luong, v.TrangThai, v.TenDangNhap,
       m.MaBamMoi,
       v.TrangThaiTK
FROM (VALUES
 (N'Quản lý', N'Trần Hoàng Nam',   '1990-03-15', N'Nam', '079190000001', N'Địa chỉ minh họa, TP.HCM', '0900000001', N'Quản lý rạp',   15000000, N'Đang làm',  'ql.nam01', N'Hoạt động'),
 (N'Dịch vụ', N'Nguyễn Minh Anh',  '2002-08-12', N'Nữ',  '079202000002', N'Địa chỉ minh họa, TP.HCM', '0900000002', N'NV dịch vụ',    8000000, N'Đang làm',  'nv.dichvu01', N'Hoạt động'),
 (N'Dịch vụ', N'Trần Gia Hân',     '2003-01-20', N'Nữ',  '079203000003', N'Địa chỉ minh họa, TP.HCM', '0900000003', N'NV dịch vụ',    8000000, N'Đang làm',  'nv.dichvu02', N'Hoạt động'),
 (N'Bán vé',  N'Phạm Quốc Bảo',    '2001-05-09', N'Nam', '079201000004', N'Địa chỉ minh họa, TP.HCM', '0900000004', N'Thu ngân',      8500000, N'Đang làm',  'nv.banve01', N'Hoạt động'),
 (N'Bán vé',  N'Lê Thị Thu Hà',    '2000-11-30', N'Nữ',  '079200000005', N'Địa chỉ minh họa, TP.HCM', '0900000005', N'Bán vé',        8000000, N'Đang làm',  'nv.banve02', N'Hoạt động'),
 (N'Kỹ thuật', N'Võ Minh Khoa',    '1998-07-02', N'Nam', '079198000006', N'Địa chỉ minh họa, TP.HCM', '0900000006', N'Kỹ thuật viên', 10000000, N'Đang làm', 'nv.kythuat01', N'Hoạt động'),
 (N'Kỹ thuật', N'Trần Gia Linh',   '1999-09-18', N'Nữ',  '079199000007', N'Địa chỉ minh họa, TP.HCM', '0900000007', N'Kỹ thuật viên', 10000000, N'Đang làm', 'nv.kythuat02', N'Khóa'),
 (N'Quản lý', N'Lê Thùy Linh', '1993-02-02', N'Nữ', '079100000009', N'Địa chỉ minh họa, TP.HCM', '0900000009', N'Quản lý rạp', 15000000, N'Đang làm', 'ql.linh02', N'Hoạt động'),
 (N'Dịch vụ', N'Lâm Bảo An', '2001-03-01', N'Nam', '079100000010', N'Địa chỉ minh họa, TP.HCM', '0900000010', N'NV dịch vụ', 8000000, N'Đang làm', 'nv.dichvu03', N'Hoạt động'),
 (N'Kỹ thuật', N'Trần Minh Hải', '1996-11-05', N'Nam', '079100000011', N'Địa chỉ minh họa, TP.HCM', '0900000011', N'Kỹ thuật viên', 10000000, N'Đang làm', 'nv.kythuat03', N'Hoạt động'),
 (N'Bán vé',  N'Đỗ Văn Hùng',      '1997-02-25', N'Nam', '079197000008', N'Địa chỉ minh họa, TP.HCM', '0900000008', N'Thu ngân',      8000000, N'Nghỉ việc', 'nv.banve03', N'Hoạt động')
) AS v (LoaiNV, HoTen, NgaySinh, GioiTinh, CCCD, DiaChi, DienThoai, ChucVu, Luong, TrangThai, TenDangNhap, TrangThaiTK)
JOIN @MatKhauMau m ON m.TenDangNhap = v.TenDangNhap
WHERE NOT EXISTS (SELECT 1 FROM NHAN_VIEN n WHERE n.TenDangNhap = v.TenDangNhap);

-- Chi nang cap dung ma bam cua bo mau cu, hoac gia tri tam cua admin moi tao.
UPDATE nv
SET MatKhauMaHoa = m.MaBamMoi,
    HoTen = CASE WHEN nv.TenDangNhap = 'admin' AND nv.MatKhauMaHoa = 'CHANGE_ME_HASH'
                 THEN N'Lê Quốc Việt' ELSE nv.HoTen END
FROM NHAN_VIEN nv
JOIN @MatKhauMau m ON m.TenDangNhap = nv.TenDangNhap
WHERE (nv.TenDangNhap = 'admin' AND nv.MatKhauMaHoa = 'CHANGE_ME_HASH')
   OR nv.MatKhauMaHoa = m.SaltCu + '$' + CONVERT(VARCHAR(64), HASHBYTES('SHA2_256', m.SaltCu + 'CineMax@123'), 2);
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

-- Hai ca demo lien tiep, ket thuc ca dem luc 00:00 ngay ke tiep.
INSERT INTO CA_LAM (TenCa, GioBatDau, GioKetThuc, LoaiCa)
SELECT v.TenCa, v.BatDau, v.KetThuc, v.LoaiCa
FROM (VALUES (N'Demo 00–12', '00:00', '12:00', N'Sáng'),
             (N'Demo 12–24', '12:00', '00:00', N'Tối')) v(TenCa, BatDau, KetThuc, LoaiCa)
WHERE NOT EXISTS (SELECT 1 FROM CA_LAM c WHERE c.TenCa = v.TenCa);
GO

-- Chay thu cong tren database mau de bo sung lich cho hom nay va 7 ngay tiep theo.
CREATE OR ALTER PROCEDURE dv.sp_BoSungLichDemo
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @HomNay date = CONVERT(date, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @Rap int = (SELECT MIN(MaCumRap) FROM CUM_RAP WHERE TenCumRap = N'CineMax TP.HCM');
    DECLARE @QuanLy int = (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');

    INSERT INTO PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam)
    SELECT nv.MaNhanVien, @QuanLy, @Rap, ca.MaCa, ngay.NgayLam
    FROM (VALUES ('nv.banve01', N'Demo 00–12'), ('nv.banve02', N'Demo 12–24'),
                 ('ql.nam01', N'Demo 00–12'), ('ql.linh02', N'Demo 12–24'),
                 ('nv.dichvu03', N'Demo 00–12'), ('nv.dichvu01', N'Demo 12–24'),
                 ('nv.kythuat01', N'Demo 00–12'), ('nv.kythuat03', N'Demo 12–24')) lich(TenDangNhap, TenCa)
    JOIN NHAN_VIEN nv ON nv.TenDangNhap = lich.TenDangNhap
    JOIN (SELECT TenCa, MIN(MaCa) AS MaCa FROM CA_LAM GROUP BY TenCa) ca ON ca.TenCa = lich.TenCa
    CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6),(7)) d(SoNgay)
    CROSS APPLY (VALUES (DATEADD(day, d.SoNgay, @HomNay))) ngay(NgayLam)
    WHERE NOT EXISTS (SELECT 1 FROM PHAN_CONG_CA p WITH (UPDLOCK, HOLDLOCK)
                      WHERE p.MaNhanVien = nv.MaNhanVien AND p.MaCa = ca.MaCa AND p.NgayLam = ngay.NgayLam);
END
GO
EXEC dv.sp_BoSungLichDemo;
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

CREATE OR ALTER FUNCTION dv.fn_CaHienTaiHoacSapToi(@MaNhanVien int, @LucNay datetime2(7))
RETURNS TABLE
AS
RETURN (
    SELECT TOP (1) c.MaCumRap, c.TenCumRap, gio.BatDau, gio.KetThuc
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

/* ---------- 5. SP dang nhap nhan vien (backend goi, khong viet SQL inline) ----------
   Tra ve toi da 1 dong: thong tin tai khoan + chuoi bam mat khau + ca dang truc hoac ca sap toi gan nhat.
   Viec so khop mat khau do backend lam (AuthService), SP khong tra ve mat khau ro. */
CREATE OR ALTER PROCEDURE dv.sp_LayTaiKhoanNhanVien
    @TenDangNhap VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay datetime2(7) = CONVERT(datetime2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    SELECT nv.MaNhanVien, nv.HoTen, nv.LoaiNV, nv.ChucVu,
           nv.TrangThai, nv.TrangThaiTaiKhoan, nv.MatKhauMaHoa,
           CASE WHEN lich.BatDau <= @LucNay THEN lich.MaCumRap END AS MaCumRap,
           CASE WHEN lich.BatDau <= @LucNay THEN lich.TenCumRap END AS TenCumRap,
           CASE WHEN lich.BatDau > @LucNay THEN lich.BatDau END AS BatDauSapToi,
           CASE WHEN lich.BatDau > @LucNay THEN lich.KetThuc END AS KetThucSapToi,
           CASE WHEN lich.BatDau > @LucNay THEN lich.TenCumRap END AS RapSapToi
    FROM NHAN_VIEN nv
    OUTER APPLY dv.fn_CaHienTaiHoacSapToi(nv.MaNhanVien, @LucNay) lich
    WHERE nv.TenDangNhap = @TenDangNhap;
END
GO

/* ---------- 6. Kiem tra nhanh (khong in chuoi bam) ---------- */
SELECT MaNhanVien, TenDangNhap, HoTen, LoaiNV, ChucVu, TrangThai, TrangThaiTaiKhoan
FROM NHAN_VIEN
ORDER BY MaNhanVien;
GO

CREATE OR ALTER PROCEDURE dv.sp_KiemTraPhienNhanVien
    @MaNhanVien INT,
    @MaCumRap INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay datetime2(7) = CONVERT(datetime2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');

    SELECT CAST(1 AS bit) AS HopLe, nv.LoaiNV
    FROM dbo.NHAN_VIEN nv
    WHERE nv.MaNhanVien = @MaNhanVien
      AND nv.TrangThai = N'Đang làm'
      AND nv.TrangThaiTaiKhoan = N'Hoạt động'
      AND (nv.LoaiNV = N'Quản trị hệ thống' OR EXISTS (
          SELECT 1 FROM dv.fn_CaHienTaiHoacSapToi(nv.MaNhanVien, @LucNay) ca
          WHERE ca.BatDau <= @LucNay AND ca.MaCumRap = @MaCumRap
      ));
END
GO

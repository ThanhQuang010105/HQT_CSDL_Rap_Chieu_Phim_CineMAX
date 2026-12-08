/* =====================================================================
   Do tac dung cua IX_TRANG_THAI_GHE_MaGhe. Chay tay trong SSMS, SAU 10.
   Tao 3.000 suat gia (48.000 dong ghe) roi do, cuoi cung ROLLBACK nen du lieu
   khong doi. Xem so "logical reads" trong tab Messages. Chi chay tren may dev:
   bang TRANG_THAI_GHE bi khoa cho den khi ROLLBACK.
   ===================================================================== */
USE CineMaxDB;
GO
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @MaGhe INT = (SELECT MIN(MaGhe) FROM dbo.GHE);
DECLARE @MaPhim INT = (SELECT TOP (1) MaPhim FROM dbo.PHIM);
DECLARE @MaGia INT = (SELECT TOP (1) MaGia FROM dbo.BANG_GIA);
DECLARE @MaNhanVien INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN);
DECLARE @MoiNhat INT = ISNULL((SELECT MAX(MaSuatChieu) FROM dbo.SUAT_CHIEU), 0);

-- Chia deu cho moi phong co ghe, giong thuc te nhieu cum rap.
;WITH So AS (
    SELECT TOP (3000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n
    FROM sys.all_objects a CROSS JOIN sys.all_objects b
), Phong AS (
    SELECT MaPhong, ROW_NUMBER() OVER (ORDER BY MaPhong) - 1 AS stt, COUNT(*) OVER () AS tong
    FROM dbo.PHONG_CHIEU pc
    WHERE EXISTS (SELECT 1 FROM dbo.GHE g WHERE g.MaPhong = pc.MaPhong)
)
INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy)
SELECT @MaPhim, p.MaPhong, @MaGia, @MaNhanVien,
       DATEADD(HOUR, 3 * n, '2030-01-01'), DATEADD(HOUR, 3 * n + 2, '2030-01-01'), DATEADD(HOUR, 3 * n, '2030-01-01')
FROM So
JOIN Phong p ON p.stt = So.n % p.tong;

INSERT INTO dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe)
SELECT sc.MaSuatChieu, g.MaGhe
FROM dbo.SUAT_CHIEU sc
JOIN dbo.GHE g ON g.MaPhong = sc.MaPhong
WHERE sc.MaSuatChieu > @MoiNhat;

SELECT COUNT(*) AS TongDongGhe FROM dbo.TRANG_THAI_GHE;

PRINT N'=== KHONG co chi muc (ep quet khoa chinh) ===';
SET STATISTICS IO ON;
SELECT COUNT(*) AS SoSuatCoGhe
FROM dbo.TRANG_THAI_GHE WITH (INDEX(PK_TRANG_THAI_GHE))
WHERE MaGhe = @MaGhe AND TrangThaiGhe = 0;
SET STATISTICS IO OFF;

PRINT N'=== CO IX_TRANG_THAI_GHE_MaGhe ===';
SET STATISTICS IO ON;
SELECT COUNT(*) AS SoSuatCoGhe
FROM dbo.TRANG_THAI_GHE
WHERE MaGhe = @MaGhe AND TrangThaiGhe = 0;
SET STATISTICS IO OFF;

ROLLBACK TRANSACTION;
GO

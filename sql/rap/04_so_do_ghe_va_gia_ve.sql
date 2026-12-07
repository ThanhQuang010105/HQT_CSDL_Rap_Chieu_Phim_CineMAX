/* =====================================================================
   CineMaxDB - rap.vw_SoDoGhe va rap.fn_TinhGiaVe (schema rap - TV1)
   Nguoi dung: datve (online) va quay (ban tai quay).

   vw_SoDoGhe: moi dong la mot ghe cua mot suat. Loc theo MaSuatChieu.
     TrangThaiGhe: 0 Trong, 1 Dang giu cho, 2 Da ban, 3 Bao tri.
     Ghe trong nhung dang bao tri trong bang GHE duoc hien la 3.
     Ghe da giu/da ban thi giu nguyen 1/2 (KeHoach muc 4.2).
     Khong dung NOLOCK: chi doc du lieu da commit (muc co lap mac dinh).

   fn_TinhGiaVe: don gia chuan cua suat (BANG_GIA), chua cong phu thu loai
     ghe va chua tru uu dai. Tra NULL neu khong co suat.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'rap') IS NULL
    EXEC(N'CREATE SCHEMA rap AUTHORIZATION dbo');
GO

CREATE OR ALTER VIEW rap.vw_SoDoGhe
AS
SELECT ttg.MaSuatChieu,
       g.MaGhe,
       g.Hang,
       g.Cot,
       CONCAT(g.Hang, g.Cot) AS TenGhe,
       g.LoaiGhe,
       tt.TrangThaiGhe,
       CASE tt.TrangThaiGhe
           WHEN 0 THEN N'Trống'
           WHEN 1 THEN N'Đang giữ chỗ'
           WHEN 2 THEN N'Đã bán'
           WHEN 3 THEN N'Bảo trì'
       END AS TenTrangThai
FROM dbo.TRANG_THAI_GHE ttg
JOIN dbo.GHE g ON g.MaGhe = ttg.MaGhe
-- Sau khi chuyen phong, dong ghe cua phong cu co ve van con: khong hien ra.
JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = ttg.MaSuatChieu AND sc.MaPhong = g.MaPhong
CROSS APPLY (VALUES (
    CAST(CASE
             WHEN ttg.TrangThaiGhe = 0 AND g.TrangThai = N'Bảo trì' THEN 3
             ELSE ttg.TrangThaiGhe
         END AS TINYINT)
)) AS tt (TrangThaiGhe);
GO

CREATE OR ALTER FUNCTION rap.fn_TinhGiaVe (@MaSuatChieu INT)
RETURNS DECIMAL(18,2)
AS
BEGIN
    RETURN (
        SELECT bg.GiaVe
        FROM dbo.SUAT_CHIEU sc
        JOIN dbo.BANG_GIA bg ON bg.MaGia = sc.MaGia
        WHERE sc.MaSuatChieu = @MaSuatChieu
    );
END;
GO

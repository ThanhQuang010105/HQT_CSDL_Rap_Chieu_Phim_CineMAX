/* =====================================================================
   CineMaxDB - Du lieu mau cho lap lich chieu (TV1): phong, ghe, phim, gia.
   Chay lai nhieu lan khong tao trung. Ten phong, phim va dong gia 2D trung
   voi du lieu mau cua datve (PR #16) de khong sinh hai bo du lieu.
   ===================================================================== */
USE CineMaxDB;
GO

INSERT INTO dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong)
SELECT cr.MaCumRap, p.TenPhong, p.LoaiPhong
FROM dbo.CUM_RAP cr
CROSS JOIN (VALUES (N'Phòng 01', N'2D Standard'), (N'Phòng 02', N'3D'), (N'Phòng 03', N'2D Standard')) AS p (TenPhong, LoaiPhong)
WHERE NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU x WHERE x.MaCumRap = cr.MaCumRap AND x.TenPhong = p.TenPhong);

-- Phong 03 cung loai voi Phong 01 de thu chuc nang chuyen phong.
-- So do day du giong mau giao dien (docs/t.html):
--   Phong 01, 03 (2D): A-E thuong x12, F-G VIP x12, H doi x6  = 90 ghe.
--   Phong 02 (3D)    : A-D thuong x10, E-F VIP x10, G doi x5  = 65 ghe.
-- A6 Bao tri de thu man hinh bao tri ghe. Vi tri A1-A6, B1-B6, C1-C4 van co
-- nen du lieu mau datve (PR #16) khong them ghe trung.
INSERT INTO dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
SELECT pc.MaPhong, h.Hang, c.Cot, h.LoaiGhe,
       CASE WHEN h.Hang = 'A' AND c.Cot = 6 THEN N'Bảo trì' ELSE N'Hoạt động' END
FROM dbo.PHONG_CHIEU pc
JOIN (VALUES
    (N'2D Standard', 'A', N'Thường', 12), (N'2D Standard', 'B', N'Thường', 12),
    (N'2D Standard', 'C', N'Thường', 12), (N'2D Standard', 'D', N'Thường', 12),
    (N'2D Standard', 'E', N'Thường', 12), (N'2D Standard', 'F', N'VIP', 12),
    (N'2D Standard', 'G', N'VIP', 12),    (N'2D Standard', 'H', N'Đôi', 6),
    (N'3D', 'A', N'Thường', 10), (N'3D', 'B', N'Thường', 10),
    (N'3D', 'C', N'Thường', 10), (N'3D', 'D', N'Thường', 10),
    (N'3D', 'E', N'VIP', 10),    (N'3D', 'F', N'VIP', 10),
    (N'3D', 'G', N'Đôi', 5)
) AS h (LoaiPhong, Hang, LoaiGhe, SoCot) ON h.LoaiPhong = pc.LoaiPhong
CROSS APPLY (SELECT TOP (h.SoCot) CAST(ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS INT) AS Cot
             FROM sys.all_objects) c
WHERE pc.TenPhong IN (N'Phòng 01', N'Phòng 02', N'Phòng 03')
  AND NOT EXISTS (SELECT 1 FROM dbo.GHE x WHERE x.MaPhong = pc.MaPhong);

INSERT INTO dbo.PHIM (TenPhim, ThoiLuong, TheLoai, GioiHanTuoi)
SELECT p.TenPhim, p.ThoiLuong, p.TheLoai, p.GioiHanTuoi
FROM (VALUES
    (N'Phi Vụ Động Trời 2', 108, N'Hoạt hình, Phiêu lưu', 0),
    (N'Hoàng Tử Quỷ', 117, N'Kinh dị, Cổ trang', 18),
    (N'5 Centimet Trên Giây', 63, N'Hoạt hình, Tình cảm', 13),
    (N'Gangster Về Làng', 112, N'Hài, Hành động', 16),
    (N'96 Phút Sinh Tử', 96, N'Hành động, Giật gân', 16)
) AS p (TenPhim, ThoiLuong, TheLoai, GioiHanTuoi)
WHERE NOT EXISTS (SELECT 1 FROM dbo.PHIM x WHERE x.TenPhim = p.TenPhim);

INSERT INTO dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
SELECT g.LoaiPhong, g.KhungGio, g.LoaiNgay, g.GiaVe, '2026-01-01'
FROM (VALUES
    (N'2D Standard', N'Suất sớm', N'Ngày thường', 75000),
    (N'2D Standard', N'Suất tối', N'Ngày thường', 90000),
    (N'2D Standard', N'Suất tối', N'Cuối tuần', 105000),
    (N'3D', N'Suất sớm', N'Ngày thường', 100000),
    (N'3D', N'Suất tối', N'Ngày thường', 120000),
    (N'2D Standard', N'Suất sớm', N'Cuối tuần', 90000),
    (N'3D', N'Suất sớm', N'Cuối tuần', 120000),
    (N'3D', N'Suất tối', N'Cuối tuần', 140000)
) AS g (LoaiPhong, KhungGio, LoaiNgay, GiaVe)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.BANG_GIA x
    WHERE x.LoaiPhong = g.LoaiPhong AND x.KhungGio = g.KhungGio AND x.LoaiNgay = g.LoaiNgay
);
GO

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
-- Moi phong mau 16 ghe: A1-A6 thuong (A6 bao tri), B1-B6 VIP, C1-C4 doi
INSERT INTO dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
SELECT pc.MaPhong, g.Hang, g.Cot, g.LoaiGhe, g.TrangThai
FROM dbo.PHONG_CHIEU pc
CROSS JOIN (VALUES
    ('A', 1, N'Thường', N'Hoạt động'), ('A', 2, N'Thường', N'Hoạt động'),
    ('A', 3, N'Thường', N'Hoạt động'), ('A', 4, N'Thường', N'Hoạt động'),
    ('A', 5, N'Thường', N'Hoạt động'), ('A', 6, N'Thường', N'Bảo trì'),
    ('B', 1, N'VIP', N'Hoạt động'), ('B', 2, N'VIP', N'Hoạt động'),
    ('B', 3, N'VIP', N'Hoạt động'), ('B', 4, N'VIP', N'Hoạt động'),
    ('B', 5, N'VIP', N'Hoạt động'), ('B', 6, N'VIP', N'Hoạt động'),
    ('C', 1, N'Đôi', N'Hoạt động'), ('C', 2, N'Đôi', N'Hoạt động'),
    ('C', 3, N'Đôi', N'Hoạt động'), ('C', 4, N'Đôi', N'Hoạt động')
) AS g (Hang, Cot, LoaiGhe, TrangThai)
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

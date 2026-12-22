USE CineMaxDB;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @today date;
SELECT @today=CONVERT(date,quay.fn_BayGio()) FROM dbo.DEMO_CINEMAX WITH(UPDLOCK,HOLDLOCK);

-- Only remove the original demo slides. Keep cinema photos and admin changes.
IF COL_LENGTH('dbo.DEMO_CINEMAX','PhienBanSeed') IS NULL
BEGIN
    DELETE b FROM dbo.BANNER b
    JOIN dbo.TEP_ANH a ON a.MaAnh=b.MaAnh
    JOIN dbo.CUM_RAP c ON c.MaAnhDaiDien=b.MaAnh AND c.TenCumRap=b.TieuDe
    CROSS JOIN dbo.DEMO_CINEMAX demo
    WHERE a.Bucket='cinemax-demo' AND a.ObjectKey IN
        ('seed/cinemas/lobby.jpg','seed/cinemas/mall.jpg','seed/cinemas/city.jpg')
        AND b.ThoiGianBatDau=DATEADD(day,-1,demo.NgayKhoiTao)
        AND b.ThoiGianKetThuc IS NULL AND b.LinkLienKet IS NULL AND b.MoTa IS NULL;
:r /demo/banners.sql
    ALTER TABLE dbo.DEMO_CINEMAX ADD PhienBanSeed int NOT NULL DEFAULT 2;
END;
GO

-- The transaction still holds the demo lock. Compile after the v2 column exists.
DECLARE @today date=CONVERT(date,quay.fn_BayGio()), @last date, @roomLimit int, @filmLimit int,
        @initial date, @history bit;
SELECT @last=DaLapDen,@roomLimit=PhongCuoi,@filmLimit=PhimCuoi,@initial=NgayKhoiTao,
       @history=IIF(PhienBanSeed<3,1,0) FROM dbo.DEMO_CINEMAX;

-- Extend only the original, unedited synthetic releases. Leave upcoming films alone.
IF @history=1
BEGIN
    DECLARE @releases TABLE(id int PRIMARY KEY,oldDate date,newDate date);
    UPDATE p SET NgayKhoiChieu=DATEADD(day,-60+IIF(idx<8,0,20),@initial),
                 NgayCongBo=DATEADD(day,-67,@initial),NgayTao=DATEADD(day,-67,@initial)
    OUTPUT inserted.MaPhim,deleted.NgayKhoiChieu,inserted.NgayKhoiChieu INTO @releases
    FROM dbo.PHIM p JOIN dbo.TEP_ANH a ON a.MaAnh=p.MaAnhPoster
    CROSS APPLY (VALUES(p.MaPhim-(@filmLimit-39))) f(idx)
    WHERE idx BETWEEN 0 AND 15 AND a.Bucket='cinemax-demo' AND a.ObjectKey LIKE 'seed/movies/%'
      AND p.NgayKhoiChieu=DATEADD(day,-21+idx%14,@initial) AND p.NgayCapNhat IS NULL
      AND p.NgayCongBo=DATEADD(day,-30,@initial) AND p.DangSuDung=1 AND p.ChoPhepCongBo=1;

    UPDATE k SET NgayBatDauKhaiThac=r.newDate
    FROM dbo.PHIM_CUM_RAP k JOIN @releases r ON r.id=k.MaPhim
    WHERE k.NgayBatDauKhaiThac=r.oldDate AND k.NgayKetThucDuKien IS NULL
      AND k.DangKhaiThac=1 AND k.NgayTao=k.NgayCapNhat;
END;

DECLARE @dates TABLE(d date PRIMARY KEY);
;WITH calendar AS (
    SELECT DATEADD(day,IIF(@history=1,-59,0),@today) d
    UNION ALL SELECT DATEADD(day,1,d) FROM calendar WHERE d<DATEADD(day,7,@today)
)
INSERT @dates SELECT d FROM calendar
WHERE @last IS NULL OR (d>=@today AND d>@last)
   OR (@history=1 AND d<DATEADD(day,-3,@initial));

-- Add only new days. Never reset a changed shift, cancelled screening, or sold seat.
INSERT dbo.PHAN_CONG_CA(MaNhanVien,NguoiPhanCa,MaCumRap,MaCa,NgayLam,MaViTri,TrangThai,NgayPhanCong)
SELECT n.MaNhanVien,m.MaNhanVien,c.MaCumRap,ca.MaCa,d.d,
    CASE n.LoaiNV WHEN N'Bán vé' THEN 'BOX_OFFICE' WHEN N'Dịch vụ' THEN 'CONCESSION' ELSE 'TECHNICAL' END,
    IIF(d.d<@today,N'Hoàn thành',N'Đã phân công'),DATEADD(day,-4,d.d)
FROM dbo.NHAN_VIEN n JOIN dbo.CUM_RAP c ON c.MaCumRap=n.MaCumRapQuanLy
JOIN dbo.NHAN_VIEN m ON m.MaCumRapQuanLy=c.MaCumRap AND m.LoaiNV=N'Quản lý' AND m.TrangThai=N'Đang làm'
JOIN dbo.CA_LAM ca ON ca.TenCa=CASE WHEN n.TenDangNhap IN ('nv.banve01','nv.dichvu03','nv.kythuat01')
    OR (c.MaCumRap<>1 AND RIGHT(n.TenDangNhap,2)='01') THEN N'Demo 00–12' ELSE N'Demo 12–24' END
CROSS JOIN @dates d
WHERE c.TrangThai=N'Đang hoạt động' AND n.TrangThai=N'Đang làm' AND n.TrangThaiTaiKhoan=N'Hoạt động'
AND n.TenDangNhap IN ('nv.banve01','nv.banve02','nv.dichvu03','nv.dichvu01','nv.kythuat01','nv.kythuat03',
  'hn.ve01','hn.ve02','hn.dv01','hn.dv02','hn.kt01','hn.kt02','q1.ve01','q1.ve02','q1.dv01','q1.dv02','q1.kt01','q1.kt02')
AND NOT EXISTS(SELECT 1 FROM dbo.PHAN_CONG_CA x WHERE x.MaNhanVien=n.MaNhanVien AND x.NgayLam=d.d);

DECLARE @shows TABLE(id int PRIMARY KEY,room int);
;WITH films AS (
    SELECT p.MaPhim,p.ThoiLuong,k.MaCumRap,d.d,
        ROW_NUMBER() OVER(PARTITION BY k.MaCumRap,d.d ORDER BY p.MaPhim)-1 AS idx,
        COUNT(*) OVER(PARTITION BY k.MaCumRap,d.d) AS total
    FROM dbo.PHIM p JOIN dbo.PHIM_CUM_RAP k ON p.MaPhim=k.MaPhim
    CROSS JOIN @dates d
    WHERE p.MaPhim<=@filmLimit AND p.DangSuDung=1 AND p.ChoPhepCongBo=1 AND p.NgayKhoiChieu<=@today AND k.DangKhaiThac=1
      AND k.NgayBatDauKhaiThac<=@today AND k.NgayKetThucDuKien IS NULL
      AND k.NgayBatDauKhaiThac<=d.d AND p.NgayKhoiChieu<=d.d
), slots AS (
    SELECT r.MaPhong,r.MaCumRap,r.LoaiPhong,d.d,
        DATEADD(minute,495+220*s.slot+5*(r.MaPhong%3),CONVERT(datetime2,d.d)) AS starts,
        13*DATEDIFF(day,'20000101',d.d)+4*r.MaPhong+s.slot AS rotation
    FROM dbo.PHONG_CHIEU r JOIN dbo.CUM_RAP c ON r.MaCumRap=c.MaCumRap
    CROSS JOIN @dates d CROSS JOIN (VALUES(0),(1),(2),(3)) s(slot)
    WHERE c.TrangThai=N'Đang hoạt động' AND r.TrangThai=N'Sẵn sàng' AND r.MaPhong<=@roomLimit
)
INSERT dbo.SUAT_CHIEU(MaPhim,MaPhong,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy,TrangThai)
OUTPUT inserted.MaSuatChieu,inserted.MaPhong INTO @shows
SELECT f.MaPhim,s.MaPhong,g.MaGia,m.MaNhanVien,s.starts,DATEADD(minute,f.ThoiLuong+15,s.starts),
    DATEADD(minute,-15,s.starts),N'Mở bán'
FROM slots s JOIN films f ON f.MaCumRap=s.MaCumRap AND f.d=s.d AND f.idx=s.rotation%f.total
JOIN dbo.NHAN_VIEN m ON m.MaCumRapQuanLy=s.MaCumRap AND m.LoaiNV=N'Quản lý' AND m.TrangThai=N'Đang làm'
CROSS APPLY (
    SELECT TOP(1) MaGia FROM dbo.BANG_GIA
    WHERE LoaiPhong=s.LoaiPhong AND NgayApDung<=s.d AND (NgayKetThuc IS NULL OR NgayKetThuc>=s.d)
      AND KhungGio=IIF(DATEPART(hour,s.starts)>=17,N'Suất tối',N'Suất sớm')
      AND LoaiNgay=IIF(DATEDIFF(day,'19000101',s.d)%7>=5,N'Cuối tuần',N'Ngày thường')
    ORDER BY NgayApDung DESC,MaGia DESC
) g
WHERE f.ThoiLuong<=205 AND NOT EXISTS(SELECT 1 FROM dbo.SUAT_CHIEU x WHERE x.MaPhong=s.MaPhong
    AND x.ThoiGianBatDau<DATEADD(minute,f.ThoiLuong+15,s.starts) AND x.ThoiGianKetThuc>s.starts);

INSERT dbo.TRANG_THAI_GHE(MaSuatChieu,MaGhe,TrangThaiGhe)
SELECT s.id,g.MaGhe,IIF(g.TrangThai=N'Hoạt động',0,3)
FROM @shows s JOIN dbo.GHE g ON g.MaPhong=s.room;

IF @history=1
BEGIN
:r /demo/history.sql
    UPDATE dbo.DEMO_CINEMAX SET PhienBanSeed=3;
END;
UPDATE dbo.DEMO_CINEMAX SET DaLapDen=DATEADD(day,7,@today) WHERE DaLapDen IS NULL OR DaLapDen<DATEADD(day,7,@today);
COMMIT;
GO

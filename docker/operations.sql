-- This batch is part of the initial transaction only.
SET NOCOUNT ON;
DECLARE @today date=CONVERT(date,quay.fn_BayGio());

-- Complete the two smaller cinemas with the same seat layouts as the first.
INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong)
SELECT c.MaCumRap,p.TenPhong,p.LoaiPhong
FROM dbo.CUM_RAP c CROSS JOIN dbo.PHONG_CHIEU p
WHERE p.MaCumRap=1 AND c.MaCumRap<>1
AND NOT EXISTS(SELECT 1 FROM dbo.PHONG_CHIEU x WHERE x.MaCumRap=c.MaCumRap AND x.TenPhong=p.TenPhong);

INSERT dbo.GHE(MaPhong,Hang ,Cot,LoaiGhe)
SELECT p.MaPhong,g.Hang,g.Cot,g.LoaiGhe FROM dbo.PHONG_CHIEU p
JOIN dbo.PHONG_CHIEU src ON src.MaCumRap=1 AND src.TenPhong=p.TenPhong
JOIN dbo.GHE g ON g.MaPhong=src.MaPhong
WHERE p.MaCumRap<>1 AND NOT EXISTS(
    SELECT 1 FROM dbo.GHE x WHERE x.MaPhong=p.MaPhong AND x.Hang=g.Hang AND x.Cot=g.Cot);

UPDATE dbo.BANG_GIA SET NgayApDung=DATEADD(day,-60,@today);
INSERT dbo.PHIM_CUM_RAP(MaCumRap,MaPhim,NgayBatDauKhaiThac,DangKhaiThac)
SELECT c.MaCumRap,p.MaPhim,p.NgayKhoiChieu,1 FROM dbo.CUM_RAP c CROSS JOIN dbo.PHIM p;

-- Keep existing demo logins at TP.HCM, assign a separate manager to each cinema.
UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=2 WHERE TenDangNhap='ql.linh02';
UPDATE p SET MaCumRap=n.MaCumRapQuanLy, NguoiPhanCa=n.MaNhanVien
FROM dbo.PHAN_CONG_CA p JOIN dbo.NHAN_VIEN n ON n.MaNhanVien=p.MaNhanVien
WHERE n.TenDangNhap='ql.linh02';
UPDATE dbo.DON_NGHI_PHEP SET NgayBatDau=DATEADD(day,9,@today),NgayKetThuc=DATEADD(day,10,@today)
WHERE TrangThaiDuyet=N'Chờ duyệt';
INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,
    TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan,MaCumRapQuanLy,ChucVu)
SELECT n.LoaiNV,x.HoTen,n.NgaySinh,n.GioiTinh,CONCAT('0990000',x.Ma),CONCAT('09000',x.Ma),
    n.LuongCoBan,x.LoginName,n.MatKhauMaHoa,N'Hoạt động',x.Rap,n.ChucVu
FROM (VALUES
    ('10001',3,N'Đặng Minh Hà','ql.ha03','ql.nam01'),
    ('10002',2,N'Lâm Hồng Ngọc','q1.ve01','nv.banve01'),
    ('10003',2,N'Nguyễn Thanh Tú','q1.ve02','nv.banve02'),
    ('10004',2,N'Võ Thảo My','q1.dv01','nv.dichvu03'),
    ('10005',2,N'Trương Hải Đăng','q1.dv02','nv.dichvu01'),
    ('10006',2,N'Nguyễn Quang Phúc','q1.kt01','nv.kythuat01'),
    ('10007',2,N'Lê Văn Bình','q1.kt02','nv.kythuat03'),
    ('10008',3,N'Phạm Hải Anh','hn.ve01','nv.banve01'),
    ('10009',3,N'Đỗ Quỳnh Chi','hn.ve02','nv.banve02'),
    ('10010',3,N'Vũ Hồng Vân','hn.dv01','nv.dichvu03'),
    ('10011',3,N'Ngô Nam Sơn','hn.dv02','nv.dichvu01'),
    ('10012',3,N'Bùi Mạnh Hùng','hn.kt01','nv.kythuat01'),
    ('10013',3,N'Đỗ Quốc Bảo','hn.kt02','nv.kythuat03')
) x(Ma,Rap,HoTen,LoginName,TemplateLogin)
JOIN dbo.NHAN_VIEN n ON n.TenDangNhap=x.TemplateLogin;

UPDATE dbo.NHAN_VIEN SET LoaiHinhLamViec='Full-time',HinhThucLuong=N'Theo tháng'
WHERE LoaiNV<>N'Quản trị hệ thống';
INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien,MaViTri)
SELECT n.MaNhanVien,v.MaViTri FROM dbo.NHAN_VIEN n
CROSS APPLY dv.fn_ViTriTheoLoaiNhanVien(n.LoaiNV) v
WHERE NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI x WHERE x.MaNhanVien=n.MaNhanVien AND x.MaViTri=v.MaViTri);

INSERT dbo.TON_KHO(MaSanPham,MaCumRap,SoLuongTon,MucTonToiThieu)
SELECT p.MaSanPham,c.MaCumRap,120+(p.MaSanPham*17+c.MaCumRap*5)%100,20
FROM dbo.SAN_PHAM p CROSS JOIN dbo.CUM_RAP c;
INSERT dbo.BIEN_DONG_KHO(MaSanPham,MaCumRap,MaNhanVien,LoaiBienDong,SoLuong,ThoiGian,GhiChu)
SELECT k.MaSanPham,k.MaCumRap,n.MaNhanVien,N'Nhập đầu kỳ',k.SoLuongTon,DATEADD(day,-8,@today),N'Nhập kho đầu kỳ'
FROM dbo.TON_KHO k JOIN dbo.NHAN_VIEN n ON n.MaCumRapQuanLy=k.MaCumRap AND n.LoaiNV=N'Quản lý';

INSERT dbo.KY_LUONG(MaCumRap,Thang,Nam,GioCongChuan)
SELECT MaCumRap,MONTH(@today),YEAR(@today),208 FROM dbo.CUM_RAP;
INSERT dbo.BAO_TRI_GHE(MaGhe,MaNhanVien,ThoiGianBaoHong,MoTa)
SELECT g.MaGhe,n.MaNhanVien,DATEADD(day,-1,@today),N'Kiểm tra khớp tựa lưng'
FROM dbo.GHE g JOIN dbo.PHONG_CHIEU p ON p.MaPhong=g.MaPhong
JOIN dbo.NHAN_VIEN n ON n.MaCumRapQuanLy=p.MaCumRap AND n.TenDangNhap='nv.kythuat01'
WHERE g.TrangThai=N'Bảo trì';
GO

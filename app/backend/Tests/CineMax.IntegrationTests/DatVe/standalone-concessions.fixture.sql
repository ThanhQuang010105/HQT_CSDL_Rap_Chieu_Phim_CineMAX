SET NOCOUNT ON; SET XACT_ABORT ON;
INSERT dbo.KHACH_HANG(HoTen,DienThoai,Email,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
SELECT v.Ten,v.Sdt,v.Email,v.Login,'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg==',N'Hoạt động'
FROM(VALUES(N'CI Món riêng 1','0922700001','ci.mon.01@cinemax.test','ci.mon.01'),(N'CI Món riêng 2','0922700002','ci.mon.02@cinemax.test','ci.mon.02'))v(Ten,Sdt,Email,Login)
WHERE NOT EXISTS(SELECT 1 FROM dbo.KHACH_HANG WHERE TenDangNhap=v.Login);
IF NOT EXISTS(SELECT 1 FROM dbo.CUM_RAP WHERE TenCumRap=N'CineMax CI Món riêng')
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai) VALUES(N'CineMax CI Món riêng',N'TP.HCM',N'CI',N'Đang hoạt động');
DECLARE @rap INT=(SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap=N'CineMax CI Món riêng');
IF NOT EXISTS(SELECT 1 FROM dbo.SAN_PHAM WHERE TenSanPham=N'CI Món riêng Nước')
    INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia) VALUES(N'CI Món riêng Nước',N'Nước',N'Ly',20000);
IF NOT EXISTS(SELECT 1 FROM dbo.SAN_PHAM WHERE TenSanPham=N'CI Món riêng Bắp')
    INSERT dbo.SAN_PHAM(TenSanPham,LoaiSanPham,DonViTinh,DonGia) VALUES(N'CI Món riêng Bắp',N'Bắp',N'Hộp',50000);
DECLARE @nuoc INT=(SELECT MIN(MaSanPham) FROM dbo.SAN_PHAM WHERE TenSanPham=N'CI Món riêng Nước'),@bap INT=(SELECT MIN(MaSanPham) FROM dbo.SAN_PHAM WHERE TenSanPham=N'CI Món riêng Bắp');
IF NOT EXISTS(SELECT 1 FROM dbo.COMBO WHERE TenCombo=N'CI Món riêng Combo')
    INSERT dbo.COMBO(TenCombo,GiaCombo,TrangThai) VALUES(N'CI Món riêng Combo',75000,N'Đang bán');
DECLARE @combo INT=(SELECT MIN(MaCombo) FROM dbo.COMBO WHERE TenCombo=N'CI Món riêng Combo');
DELETE dbo.CHI_TIET_COMBO WHERE MaCombo=@combo;
INSERT dbo.CHI_TIET_COMBO VALUES(@combo,@nuoc,2),(@combo,@bap,1);
MERGE dbo.TON_KHO t USING(VALUES(@nuoc),(@bap))s(MaSanPham) ON t.MaCumRap=@rap AND t.MaSanPham=s.MaSanPham
WHEN MATCHED THEN UPDATE SET SoLuongTon=100
WHEN NOT MATCHED THEN INSERT(MaSanPham,MaCumRap,SoLuongTon) VALUES(s.MaSanPham,@rap,100);
SELECT CONCAT(@rap,'|',@nuoc,'|',@bap,'|',@combo);

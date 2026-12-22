SET ANSI_NULLS ON;
    SET QUOTED_IDENTIFIER ON;
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @HomNay DATE = CAST(@LucNay AS DATE);

    INSERT INTO dbo.KHACH_HANG (HoTen, NgaySinh, GioiTinh, DienThoai, Email, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
    SELECT v.HoTen, '2001-01-01', N'Nam', v.DienThoai, v.Email, v.TenDangNhap, v.HashMK, N'Hoạt động'
    FROM (VALUES
      (N'CI Khách Một', '0922600001', 'ci.f2.01@cinemax.test', 'ci.f2.01',
       'AQAAAAIAAYagAAAAECYT6WuMLg0dTguNN9UaO17iZWxpntQCJh8kI6CaVLU+oQOnD3/A0tDQIR0rFR37mg=='),
      (N'CI Khách Hai', '0922600002', 'ci.f2.02@cinemax.test', 'ci.f2.02',
       'AQAAAAIAAYagAAAAEJPWEIOCHtLr/GPE276q8YvN0eNYHC9s36Bjjw1kSSp7hd7II2AGPoNS1MKBZ3xM5Q==')
    ) v(HoTen, DienThoai, Email, TenDangNhap, HashMK)
    WHERE NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG kh WHERE kh.TenDangNhap = v.TenDangNhap);

    DECLARE @MaKh1 INT = (SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap = 'ci.f2.01');
    DECLARE @MaLoaiSV INT = (SELECT MaLoaiThe FROM dbo.LOAI_THE WHERE TenLoaiThe = N'Sinh viên');
    IF NOT EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WHERE MaKhachHang = @MaKh1 AND MaLoaiThe = @MaLoaiSV)
      INSERT INTO dbo.THE_UU_DAI (MaKhachHang, MaLoaiThe, NgayBatDau, NgayKetThuc, TrangThai)
      VALUES (@MaKh1, @MaLoaiSV, DATEADD(DAY, -10, @HomNay), DATEADD(DAY, 300, @HomNay), N'Còn hiệu lực');

    IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI MonKem')
      INSERT INTO dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi)
      VALUES (N'Đang hoạt động', N'CineMax CI MonKem', N'TP.HCM', N'Địa chỉ CI Món Kèm');
    DECLARE @Rap INT = (SELECT MIN(MaCumRap) FROM dbo.CUM_RAP WHERE TenCumRap = N'CineMax CI MonKem');

    IF NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU WHERE MaCumRap = @Rap AND TenPhong = N'Phòng CI MonKem')
      INSERT INTO dbo.PHONG_CHIEU (MaCumRap, TenPhong, LoaiPhong, TrangThai)
      VALUES (@Rap, N'Phòng CI MonKem', N'2D Standard', N'Sẵn sàng');
    DECLARE @Phong INT = (SELECT MIN(MaPhong) FROM dbo.PHONG_CHIEU WHERE MaCumRap = @Rap AND TenPhong = N'Phòng CI MonKem');

    INSERT INTO dbo.GHE (MaPhong, Hang, Cot, LoaiGhe, TrangThai)
    SELECT @Phong, 'A', c.Cot, N'Thường', N'Hoạt động'
    FROM (VALUES (1), (2), (3), (4), (5), (6), (7), (8)) c(Cot)
    WHERE NOT EXISTS (SELECT 1 FROM dbo.GHE g WHERE g.MaPhong = @Phong AND g.Hang = 'A' AND g.Cot = c.Cot);

    IF NOT EXISTS (SELECT 1 FROM dbo.PHIM WHERE TenPhim = N'CI Phim MonKem')
      INSERT INTO dbo.PHIM (TenPhim, ThoiLuong, DaoDien, TheLoai, GioiHanTuoi)
      VALUES (N'CI Phim MonKem', 110, N'CI Director', N'Hành động', 13);
    DECLARE @Phim INT = (SELECT MIN(MaPhim) FROM dbo.PHIM WHERE TenPhim = N'CI Phim MonKem');

    IF NOT EXISTS (SELECT 1 FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Cuối tuần' AND GiaVe = 80000)
      INSERT INTO dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung)
      VALUES (N'2D Standard', N'Suất sớm', N'Cuối tuần', 80000, '2026-01-01');
    DECLARE @Gia INT = (SELECT MIN(MaGia) FROM dbo.BANG_GIA WHERE LoaiPhong = N'2D Standard' AND KhungGio = N'Suất sớm' AND LoaiNgay = N'Cuối tuần' AND GiaVe = 80000);
    DECLARE @NV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin' ORDER BY MaNhanVien);

    DECLARE @BatDauMo DATETIME2(0) = DATEADD(HOUR, 16, CAST(DATEADD(DAY, 1, @HomNay) AS DATETIME2(0)));
    DECLARE @BatDauDong DATETIME2(0) = DATEADD(MINUTE, 5, @LucNay);

    IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @BatDauMo)
      INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
      VALUES (@Phim, @Phong, @Gia, @NV, @BatDauMo, DATEADD(MINUTE, 125, @BatDauMo), DATEADD(MINUTE, -15, @BatDauMo), N'Mở bán');

    IF NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @BatDauDong)
      INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
      VALUES (@Phim, @Phong, @Gia, @NV, @BatDauDong, DATEADD(MINUTE, 125, @BatDauDong), DATEADD(MINUTE, -15, @BatDauDong), N'Mở bán');

    DECLARE @SuatMo INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @BatDauMo);
    DECLARE @SuatDong INT = (SELECT MIN(MaSuatChieu) FROM dbo.SUAT_CHIEU WHERE MaPhong = @Phong AND ThoiGianBatDau = @BatDauDong);

    INSERT INTO dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
    SELECT sc.MaSuatChieu, g.MaGhe, 0
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.GHE g ON g.MaPhong = sc.MaPhong
    WHERE sc.MaSuatChieu IN (@SuatMo, @SuatDong)
      AND NOT EXISTS (
        SELECT 1 FROM dbo.TRANG_THAI_GHE ttg
        WHERE ttg.MaSuatChieu = sc.MaSuatChieu AND ttg.MaGhe = g.MaGhe
      );

    IF NOT EXISTS (SELECT 1 FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI MonKem Pepsi')
      INSERT INTO dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia, TrangThai)
      VALUES (N'CI MonKem Pepsi', N'Nước', N'Ly', 35000, N'Đang bán');
    IF NOT EXISTS (SELECT 1 FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI MonKem Bắp')
      INSERT INTO dbo.SAN_PHAM (TenSanPham, LoaiSanPham, DonViTinh, DonGia, TrangThai)
      VALUES (N'CI MonKem Bắp', N'Bắp', N'Hộp', 55000, N'Đang bán');

    DECLARE @Pepsi INT = (SELECT MIN(MaSanPham) FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI MonKem Pepsi');
    DECLARE @Bap INT = (SELECT MIN(MaSanPham) FROM dbo.SAN_PHAM WHERE TenSanPham = N'CI MonKem Bắp');

    IF NOT EXISTS (SELECT 1 FROM dbo.COMBO WHERE TenCombo = N'CI MonKem Combo')
      INSERT INTO dbo.COMBO (TenCombo, GiaCombo, MoTa, TrangThai)
      VALUES (N'CI MonKem Combo', 80000, N'2 Pepsi + 1 Bắp CI', N'Đang bán');
    DECLARE @Combo INT = (SELECT MIN(MaCombo) FROM dbo.COMBO WHERE TenCombo = N'CI MonKem Combo');

    DELETE FROM dbo.CHI_TIET_COMBO WHERE MaCombo = @Combo;
    INSERT INTO dbo.CHI_TIET_COMBO (MaCombo, MaSanPham, SoLuong)
    VALUES (@Combo, @Pepsi, 2), (@Combo, @Bap, 1);

    MERGE dbo.TON_KHO AS t
    USING (VALUES (@Pepsi, @Rap, 20), (@Bap, @Rap, 15)) AS s(MaSanPham, MaCumRap, Ton)
      ON t.MaSanPham = s.MaSanPham AND t.MaCumRap = s.MaCumRap
    WHEN MATCHED THEN UPDATE SET SoLuongTon = s.Ton
    WHEN NOT MATCHED THEN INSERT (MaSanPham, MaCumRap, SoLuongTon, MucTonToiThieu) VALUES (s.MaSanPham, s.MaCumRap, s.Ton, 5);

    SELECT CONCAT(@SuatMo, '|', @SuatDong, '|', @Rap, '|', @Pepsi, '|', @Bap, '|', @Combo);
    GO

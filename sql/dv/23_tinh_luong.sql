USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE dv.sp_LuuKyLuong
    @MaQuanLy INT, @MaCumRap INT, @Nam SMALLINT, @Thang TINYINT, @GioCongChuan DECIMAL(6,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @Nam IS NULL OR @Nam NOT BETWEEN 1900 AND 9998 OR @Thang IS NULL OR @Thang NOT BETWEEN 1 AND 12
       OR @GioCongChuan IS NULL OR @GioCongChuan <= 0 OR @GioCongChuan > 744
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    IF DATEFROMPARTS(@Nam, @Thang, 1) > @LucNay
    BEGIN
        SELECT 'KY_LUONG_TUONG_LAI' AS MaKetQua;
        RETURN;
    END;

    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @MaKyLuong INT;
        SELECT @MaKyLuong = MaKyLuong FROM dbo.KY_LUONG WITH (UPDLOCK, HOLDLOCK)
        WHERE MaCumRap = @MaCumRap AND Nam = @Nam AND Thang = @Thang;
        IF EXISTS (SELECT 1 FROM dbo.LAN_CHOT_LUONG WHERE MaKyLuong = @MaKyLuong AND ThoiGianMoLai IS NULL)
        BEGIN
            COMMIT TRANSACTION;
            SELECT 'KY_LUONG_DA_CHOT' AS MaKetQua;
            RETURN;
        END;

        IF @MaKyLuong IS NULL
            INSERT dbo.KY_LUONG (MaCumRap, Nam, Thang, GioCongChuan)
            VALUES (@MaCumRap, @Nam, @Thang, @GioCongChuan);
        ELSE
            UPDATE dbo.KY_LUONG SET GioCongChuan = @GioCongChuan WHERE MaKyLuong = @MaKyLuong;
        COMMIT TRANSACTION;
        SELECT 'OK' AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_NghiHuongLuong
    @MaQuanLy INT, @MaCumRap INT, @Nam SMALLINT, @Thang TINYINT,
    @MaDonNghiPhep INT, @NgayNghi DATE, @GioBatDau TIME(0) = NULL, @GioKetThuc TIME(0) = NULL, @Xoa BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @NgayNghi IS NULL OR YEAR(@NgayNghi) <> @Nam OR MONTH(@NgayNghi) <> @Thang
       OR (@Xoa = 0 AND (@GioBatDau IS NULL OR @GioKetThuc IS NULL OR @GioBatDau = @GioKetThuc
           OR (@GioKetThuc <> '00:00' AND @GioKetThuc <= @GioBatDau)))
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @MaKyLuong INT, @MaNhanVien INT, @MaKetQua VARCHAR(32) = 'OK';
        SELECT @MaKyLuong = MaKyLuong FROM dbo.KY_LUONG WITH (UPDLOCK, HOLDLOCK)
        WHERE MaCumRap = @MaCumRap AND Nam = @Nam AND Thang = @Thang;

        SELECT @MaNhanVien = d.MaNhanVien
        FROM dbo.DON_NGHI_PHEP d
        JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien
        WHERE d.MaDonNghiPhep = @MaDonNghiPhep AND nv.MaCumRapQuanLy = @MaCumRap
          AND nv.LoaiNV <> N'Quản trị hệ thống' AND d.TrangThaiDuyet = N'Đã duyệt'
          AND @NgayNghi BETWEEN d.NgayBatDau AND d.NgayKetThuc;

        DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
        DECLARE @BatDau DATETIME2(0), @KetThuc DATETIME2(0);
        SELECT @BatDau = gio.BatDau, @KetThuc = gio.KetThuc
        FROM dv.fn_KhungGioPhanCa(@NgayNghi, @GioBatDau, @GioKetThuc) gio;
        IF @GioKetThuc = '00:00' SET @KetThuc = DATEADD(DAY, 1, CONVERT(DATETIME2(0), @NgayNghi));

        SET @MaKetQua = CASE
            WHEN NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay)) THEN 'KHONG_CO_QUYEN'
            WHEN @MaKyLuong IS NULL THEN 'CHUA_TAO_KY_LUONG'
            WHEN EXISTS (SELECT 1 FROM dbo.LAN_CHOT_LUONG WHERE MaKyLuong = @MaKyLuong AND ThoiGianMoLai IS NULL) THEN 'KY_LUONG_DA_CHOT'
            WHEN @MaNhanVien IS NULL THEN 'KHONG_TIM_THAY_DON'
            WHEN @Xoa = 0 AND @KetThuc > @LucNay THEN 'GIO_NGHI_CHUA_KET_THUC'
            WHEN @Xoa = 0 AND EXISTS (
                SELECT 1 FROM dbo.CHAM_CONG cc
                JOIN dbo.PHAN_CONG_CA p ON p.MaPhanCong = cc.MaPhanCong
                WHERE p.MaNhanVien = @MaNhanVien AND cc.ThoiGianXacNhan IS NOT NULL
                  AND cc.GioVaoThucTe < @KetThuc AND cc.GioRaThucTe > @BatDau
            ) THEN 'GIO_NGHI_TRUNG_CHAM_CONG'
            WHEN @Xoa = 0 AND EXISTS (
                SELECT 1 FROM dbo.NGHI_HUONG_LUONG n
                JOIN dbo.DON_NGHI_PHEP d ON d.MaDonNghiPhep = n.MaDonNghiPhep
                WHERE d.MaNhanVien = @MaNhanVien AND d.TrangThaiDuyet = N'Đã duyệt'
                  AND n.NgayNghi = @NgayNghi AND n.MaDonNghiPhep <> @MaDonNghiPhep
                  AND n.BatDau < @KetThuc AND n.KetThuc > @BatDau
            ) THEN 'TRUNG_GIO_NGHI_HUONG_LUONG'
            ELSE 'OK' END;

        IF @MaKetQua = 'OK'
        BEGIN
            IF @Xoa = 1
                DELETE dbo.NGHI_HUONG_LUONG
                WHERE MaKyLuong = @MaKyLuong AND MaDonNghiPhep = @MaDonNghiPhep AND NgayNghi = @NgayNghi;
            ELSE
            BEGIN
                UPDATE dbo.NGHI_HUONG_LUONG SET MaKyLuong = @MaKyLuong, BatDau = @BatDau, KetThuc = @KetThuc,
                    NguoiXacNhan = @MaQuanLy, ThoiGianXacNhan = @LucNay
                WHERE MaDonNghiPhep = @MaDonNghiPhep AND NgayNghi = @NgayNghi;
                IF @@ROWCOUNT = 0
                    INSERT dbo.NGHI_HUONG_LUONG (MaKyLuong, MaDonNghiPhep, NgayNghi, BatDau, KetThuc, NguoiXacNhan, ThoiGianXacNhan)
                    VALUES (@MaKyLuong, @MaDonNghiPhep, @NgayNghi, @BatDau, @KetThuc, @MaQuanLy, @LucNay);
            END;
        END;

        COMMIT TRANSACTION;
        SELECT @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_DocBangLuong
    @MaQuanLy INT, @MaCumRap INT, @Nam SMALLINT, @Thang TINYINT,
    @MaLanChot INT = NULL, @KhoaDeChot BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @Nam IS NULL OR @Nam NOT BETWEEN 1900 AND 9998 OR @Thang IS NULL OR @Thang NOT BETWEEN 1 AND 12
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @TuNgay DATE = DATEFROMPARTS(@Nam, @Thang, 1), @DenNgay DATE,
            @MaKyLuong INT, @GioCongChuan DECIMAL(6,2), @HeSoTangCa DECIMAL(18,4),
            @LanHienHanh INT, @KyDaKetThuc BIT;
    SET @DenNgay = DATEADD(MONTH, 1, @TuNgay);
    IF @TuNgay > @LucNay
    BEGIN
        SELECT 'KY_LUONG_TUONG_LAI' AS MaKetQua;
        RETURN;
    END;

    SET @KyDaKetThuc = IIF(@DenNgay <= @LucNay, 1, 0);
    IF @KhoaDeChot = 1
        SELECT @MaKyLuong = MaKyLuong, @GioCongChuan = GioCongChuan
        FROM dbo.KY_LUONG WITH (UPDLOCK, HOLDLOCK) WHERE MaCumRap = @MaCumRap AND Nam = @Nam AND Thang = @Thang;
    ELSE
        SELECT @MaKyLuong = MaKyLuong, @GioCongChuan = GioCongChuan
        FROM dbo.KY_LUONG WHERE MaCumRap = @MaCumRap AND Nam = @Nam AND Thang = @Thang;

    SELECT @LanHienHanh = MaLanChot FROM dbo.LAN_CHOT_LUONG WHERE MaKyLuong = @MaKyLuong AND ThoiGianMoLai IS NULL;
    SET @MaLanChot = COALESCE(@MaLanChot, @LanHienHanh);
    IF @MaLanChot IS NOT NULL
    BEGIN
        SELECT @GioCongChuan = GioCongChuan, @HeSoTangCa = HeSoTangCa FROM dbo.LAN_CHOT_LUONG
        WHERE MaKyLuong = @MaKyLuong AND MaLanChot = @MaLanChot;
        IF @@ROWCOUNT = 0
        BEGIN
            SELECT 'KHONG_TIM_THAY_LAN_CHOT' AS MaKetQua;
            RETURN;
        END;
    END
    ELSE
        SELECT @HeSoTangCa = GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'HeSoTangCa' AND GiaTri BETWEEN 1 AND 5;

    SELECT 'OK' AS MaKetQua, @GioCongChuan AS GioCongChuan, @HeSoTangCa AS HeSoTangCa, @KyDaKetThuc AS KyDaKetThuc,
           @MaLanChot AS MaLanChot, @LanHienHanh AS LanHienHanh;
    IF @MaKyLuong IS NULL RETURN;

    SELECT MaLanChot, TenNguoiChot, ThoiGianChot, TenNguoiMoLai, ThoiGianMoLai, LyDoMoLai
    FROM dbo.LAN_CHOT_LUONG WHERE MaKyLuong = @MaKyLuong ORDER BY MaLanChot DESC;

    IF @MaLanChot IS NOT NULL
    BEGIN
        SELECT MaNhanVien, HoTen, TrangThaiNhanVien, HinhThucLuong, LuongCoBan, SoGiayLam, SoGiayNghi,
               SoGiayVuotDinhMuc, SoGiayTangCa, TienLuong, TienTangCa, TienHoaHong, TongDuTinh
        FROM dbo.CHI_TIET_CHOT_LUONG WHERE MaLanChot = @MaLanChot ORDER BY HoTen, MaNhanVien;
        RETURN;
    END;

    -- Ca qua đêm thuộc kỳ của ngày phân công. Tập hợp thêm ca lân cận để phát hiện giờ trùng.
    SELECT p.MaNhanVien, p.MaPhanCong, p.NgayLam, p.MaCumRap, cc.GioVaoThucTe, cc.GioRaThucTe,
           DATEDIFF_BIG(SECOND, cc.GioVaoThucTe, cc.GioRaThucTe) - CONVERT(BIGINT, cc.SoPhutNghiThucTe) * 60 AS SoGiay
    INTO #Cong
    FROM dbo.PHAN_CONG_CA p
    JOIN dbo.CHAM_CONG cc ON cc.MaPhanCong = p.MaPhanCong AND cc.ThoiGianXacNhan IS NOT NULL
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien AND nv.MaCumRapQuanLy = @MaCumRap
    WHERE p.TrangThai = N'Hoàn thành' AND cc.GioVaoThucTe < DATEADD(DAY, 1, @DenNgay)
      AND cc.GioRaThucTe > DATEADD(DAY, -1, @TuNgay);

    SELECT p.MaPhanCong, p.MaNhanVien, p.NgayLam, p.MaCa, CONVERT(BIT, 0) AS TrungGio
    INTO #CaCanDoiChieu
    FROM dbo.PHAN_CONG_CA p
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien AND nv.MaCumRapQuanLy = @MaCumRap
    LEFT JOIN dbo.CHAM_CONG cc ON cc.MaPhanCong = p.MaPhanCong
    WHERE p.MaCumRap = @MaCumRap AND p.NgayLam >= @TuNgay AND p.NgayLam < @DenNgay
      AND nv.LoaiNV <> N'Quản trị hệ thống'
      AND p.TrangThai <> N'Hủy' AND (p.TrangThai <> N'Hoàn thành' OR cc.ThoiGianXacNhan IS NULL)
    UNION ALL
    SELECT a.MaPhanCong, a.MaNhanVien, a.NgayLam, p.MaCa, CONVERT(BIT, 1)
    FROM #Cong a
    JOIN dbo.PHAN_CONG_CA p ON p.MaPhanCong = a.MaPhanCong
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = a.MaNhanVien AND nv.LoaiNV <> N'Quản trị hệ thống'
    WHERE a.MaCumRap = @MaCumRap AND a.NgayLam >= @TuNgay AND a.NgayLam < @DenNgay
      AND EXISTS (
          SELECT 1 FROM #Cong b WHERE b.MaNhanVien = a.MaNhanVien AND b.MaPhanCong <> a.MaPhanCong
            AND a.GioVaoThucTe < b.GioRaThucTe AND a.GioRaThucTe > b.GioVaoThucTe
      );

    SELECT n.MaDonNghiPhep, d.MaNhanVien, n.NgayNghi, n.BatDau, n.KetThuc,
           CONVERT(BIT, CASE WHEN EXISTS (
               SELECT 1 FROM #Cong c WHERE c.MaNhanVien = d.MaNhanVien
                 AND c.GioVaoThucTe < n.KetThuc AND c.GioRaThucTe > n.BatDau
           ) THEN 1 ELSE 0 END) AS TrungChamCong
    INTO #Nghi
    FROM dbo.NGHI_HUONG_LUONG n
    JOIN dbo.DON_NGHI_PHEP d ON d.MaDonNghiPhep = n.MaDonNghiPhep AND d.TrangThaiDuyet = N'Đã duyệt'
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien AND nv.MaCumRapQuanLy = @MaCumRap
    WHERE n.MaKyLuong = @MaKyLuong;

    ;WITH GioLam AS (
        SELECT MaNhanVien, SUM(SoGiay) AS SoGiayLam
        FROM #Cong WHERE MaCumRap = @MaCumRap AND NgayLam >= @TuNgay AND NgayLam < @DenNgay
        GROUP BY MaNhanVien
    ), GioNghi AS (
        SELECT MaNhanVien, SUM(CASE WHEN TrungChamCong = 0 THEN DATEDIFF_BIG(SECOND, BatDau, KetThuc) ELSE 0 END) AS SoGiayNghi,
               MAX(CONVERT(INT, TrungChamCong)) AS NghiTrungCong
        FROM #Nghi GROUP BY MaNhanVien
    ), CaCanDoiChieu AS (
        SELECT MaNhanVien, SUM(IIF(TrungGio = 0, 1, 0)) AS SoCaChuaXacNhan, MAX(CONVERT(INT, TrungGio)) AS TrungGio
        FROM #CaCanDoiChieu GROUP BY MaNhanVien
    )
    SELECT nv.MaNhanVien, nv.HoTen, nv.TrangThai,
           CASE WHEN muc.MaThayDoi IS NULL THEN nv.HinhThucLuong ELSE muc.HinhThucLuong END AS HinhThucLuong,
           COALESCE(muc.LuongCoBan, nv.LuongCoBan) AS LuongCoBan,
           COALESCE(c.SoGiayLam, 0) AS SoGiayLam, COALESCE(n.SoGiayNghi, 0) AS SoGiayNghi, h.TienHoaHong,
           CONVERT(BIT, COALESCE(cx.TrungGio, 0)) AS TrungGioLam,
           COALESCE(cx.SoCaChuaXacNhan, 0) AS SoCaChuaXacNhan,
           CONVERT(BIT, COALESCE(n.NghiTrungCong, 0)) AS NghiTrungCong,
           CONVERT(BIT, IIF(ds.MaNhanVien IS NOT NULL AND h.MaHoaHong IS NULL, 1, 0)) AS HoaHongChuaChot
    FROM dbo.NHAN_VIEN nv
    OUTER APPLY (
        SELECT TOP (1) l.MaThayDoi, l.HinhThucLuong, l.LuongCoBan
        FROM dbo.LICH_SU_MUC_LUONG l
        WHERE l.MaNhanVien = nv.MaNhanVien AND l.HieuLucTu < @DenNgay
        ORDER BY l.HieuLucTu DESC, l.MaThayDoi DESC
    ) muc
    LEFT JOIN GioLam c ON c.MaNhanVien = nv.MaNhanVien
    LEFT JOIN GioNghi n ON n.MaNhanVien = nv.MaNhanVien
    LEFT JOIN dbo.HOA_HONG h ON h.MaNhanVien = nv.MaNhanVien AND h.Nam = @Nam AND h.Thang = @Thang
    LEFT JOIN CaCanDoiChieu cx ON cx.MaNhanVien = nv.MaNhanVien
    LEFT JOIN dv.fn_DoanhSoHoaHong(@MaCumRap, @TuNgay, @DenNgay) ds ON ds.MaNhanVien = nv.MaNhanVien
    WHERE nv.MaCumRapQuanLy = @MaCumRap AND nv.LoaiNV <> N'Quản trị hệ thống'
      AND (nv.TrangThai = N'Đang làm' OR c.MaNhanVien IS NOT NULL OR n.MaNhanVien IS NOT NULL
           OR h.MaHoaHong IS NOT NULL OR cx.MaNhanVien IS NOT NULL OR ds.MaNhanVien IS NOT NULL)
    ORDER BY nv.HoTen, nv.MaNhanVien;

    SELECT d.MaDonNghiPhep, nv.HoTen, d.NgayBatDau, d.NgayKetThuc, nv.MaNhanVien
    FROM dbo.DON_NGHI_PHEP d
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien AND nv.MaCumRapQuanLy = @MaCumRap
    WHERE d.TrangThaiDuyet = N'Đã duyệt' AND d.NgayBatDau < @DenNgay AND d.NgayKetThuc >= @TuNgay
      AND nv.LoaiNV <> N'Quản trị hệ thống'
    ORDER BY nv.HoTen, d.NgayBatDau, d.MaDonNghiPhep;

    SELECT MaDonNghiPhep, NgayNghi, BatDau, KetThuc, TrungChamCong FROM #Nghi
    ORDER BY NgayNghi, MaDonNghiPhep;

    SELECT c.MaPhanCong, c.MaNhanVien, c.NgayLam, c.MaCa, ca.TenCa, c.TrungGio
    FROM #CaCanDoiChieu c JOIN dbo.CA_LAM ca ON ca.MaCa = c.MaCa
    ORDER BY c.NgayLam, ca.GioBatDau, c.MaPhanCong;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_GhiChotLuong
    @MaQuanLy INT, @MaCumRap INT, @Nam SMALLINT, @Thang TINYINT,
    @HeSoTangCa DECIMAL(18,4), @BangLuong NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- Cùng giao tác SERIALIZABLE với lần đọc và kiểm tra bảng lương bên API.
    IF @@TRANCOUNT = 0 THROW 51000, N'Ghi chốt lương cần giao tác đang mở.', 1;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    DECLARE @MaKyLuong INT, @GioCongChuan DECIMAL(6,2), @MaLanChot INT;
    SELECT @MaKyLuong = MaKyLuong, @GioCongChuan = GioCongChuan
    FROM dbo.KY_LUONG WITH (UPDLOCK, HOLDLOCK) WHERE MaCumRap = @MaCumRap AND Nam = @Nam AND Thang = @Thang;

    IF @MaKyLuong IS NULL
    BEGIN
        SELECT 'CHUA_TAO_KY_LUONG' AS MaKetQua;
        RETURN;
    END;
    IF DATEADD(MONTH, 1, DATEFROMPARTS(@Nam, @Thang, 1)) > @LucNay
    BEGIN
        SELECT 'KY_LUONG_CHUA_KET_THUC' AS MaKetQua;
        RETURN;
    END;
    IF EXISTS (SELECT 1 FROM dbo.LAN_CHOT_LUONG WHERE MaKyLuong = @MaKyLuong AND ThoiGianMoLai IS NULL)
    BEGIN
        SELECT 'KY_LUONG_DA_CHOT' AS MaKetQua;
        RETURN;
    END;

    INSERT dbo.LAN_CHOT_LUONG (MaKyLuong, GioCongChuan, HeSoTangCa, NguoiChot, TenNguoiChot, ThoiGianChot)
    SELECT @MaKyLuong, @GioCongChuan, @HeSoTangCa, @MaQuanLy, HoTen, @LucNay FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaQuanLy;
    SET @MaLanChot = SCOPE_IDENTITY();

    INSERT dbo.CHI_TIET_CHOT_LUONG (MaLanChot, MaNhanVien, HoTen, TrangThaiNhanVien, HinhThucLuong,
        LuongCoBan, SoGiayLam, SoGiayNghi, SoGiayVuotDinhMuc, SoGiayTangCa, TienLuong, TienTangCa, TienHoaHong)
    SELECT @MaLanChot, b.MaNhanVien, b.HoTen, b.TrangThaiNhanVien, b.HinhThucLuong, b.LuongCoBan,
           b.SoGiayLam, b.SoGiayNghi, b.SoGiayVuotDinhMuc, b.SoGiayTangCa, b.TienLuong, b.TienTangCa, b.TienHoaHong
    FROM OPENJSON(@BangLuong) WITH (
        MaNhanVien INT, HoTen NVARCHAR(100), TrangThaiNhanVien NVARCHAR(20), HinhThucLuong NVARCHAR(20),
        LuongCoBan DECIMAL(18,2), SoGiayLam BIGINT, SoGiayNghi BIGINT, SoGiayVuotDinhMuc BIGINT, SoGiayTangCa BIGINT,
        TienLuong DECIMAL(28,2), TienTangCa DECIMAL(28,2), TienHoaHong DECIMAL(18,2)
    ) b;
    IF @@ROWCOUNT = 0 THROW 51000, N'Không thể chốt bảng lương rỗng.', 1;
    SELECT 'OK' AS MaKetQua;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_MoLaiBangLuong
    @MaQuanLy INT, @MaCumRap INT, @Nam SMALLINT, @Thang TINYINT, @MaLanChot INT, @LyDo NVARCHAR(300)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @MaKyLuong INT, @MaKetQua VARCHAR(32), @LucNay DATETIME2(0);
        SELECT @MaKyLuong = MaKyLuong FROM dbo.KY_LUONG WITH (UPDLOCK, HOLDLOCK)
        WHERE MaCumRap = @MaCumRap AND Nam = @Nam AND Thang = @Thang;
        SET @LucNay = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
        IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF NULLIF(TRIM(@LyDo), N'') IS NULL
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        ELSE
        BEGIN
            UPDATE l SET NguoiMoLai = @MaQuanLy, TenNguoiMoLai = nv.HoTen, ThoiGianMoLai = @LucNay, LyDoMoLai = TRIM(@LyDo)
            FROM dbo.LAN_CHOT_LUONG l CROSS JOIN dbo.NHAN_VIEN nv
            WHERE l.MaKyLuong = @MaKyLuong AND l.MaLanChot = @MaLanChot AND l.ThoiGianMoLai IS NULL
              AND nv.MaNhanVien = @MaQuanLy;
            SET @MaKetQua = IIF(@@ROWCOUNT = 1, 'OK', 'BANG_LUONG_DA_DOI');
        END;
        COMMIT TRANSACTION;
        SELECT @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

/* =====================================================================
   CineMaxDB - Lap lich chieu (schema rap - TV1). Nghiep vu QL11, QL12.
     rap.sp_KhoiTaoGheSuat    : sinh trang thai ghe cho mot suat.
     rap.sp_TaoSuatChieu      : tao suat, tinh gio ket thuc, sinh so do ghe.
     rap.sp_DocDuLieuLapLich  : phim, phong, bang gia, tham so cho form.
     rap.sp_DocLichChieuNgay  : cac suat cua mot ngay tai cum rap.
   Quyen: Quan ly tai cum rap duoc phan cong, khong phu thuoc ca
   (dung dv.fn_QuyenNhanVienTrongCa, chay sau dv/16).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'rap') IS NULL
    EXEC(N'CREATE SCHEMA rap AUTHORIZATION dbo');
GO

/* ---------- 1. Sinh so do ghe: ghe tot = 0 (Trong), ghe hong = 3 (Bao tri) ----------
   Ma ket qua: OK, KHONG_TIM_THAY_SUAT, PHONG_CHUA_CO_GHE.
   Goi lai nhieu lan khong tao trung va khong ghi de trang thai da co. */
CREATE OR ALTER PROCEDURE rap.sp_KhoiTaoGheSuat
    @MaSuatChieu INT,
    @MaKetQua VARCHAR(32) = NULL OUTPUT,
    @TraVeResultSet BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MaPhong INT = (SELECT MaPhong FROM dbo.SUAT_CHIEU WHERE MaSuatChieu = @MaSuatChieu);

    IF @MaPhong IS NULL
        SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
    ELSE IF NOT EXISTS (SELECT 1 FROM dbo.GHE WHERE MaPhong = @MaPhong)
        SET @MaKetQua = 'PHONG_CHUA_CO_GHE';
    ELSE
    BEGIN
        SET @MaKetQua = 'OK';

        INSERT INTO dbo.TRANG_THAI_GHE (MaSuatChieu, MaGhe, TrangThaiGhe)
        SELECT @MaSuatChieu, g.MaGhe, CASE WHEN g.TrangThai = N'Bảo trì' THEN 3 ELSE 0 END
        FROM dbo.GHE g
        WHERE g.MaPhong = @MaPhong
          AND NOT EXISTS (
              SELECT 1 FROM dbo.TRANG_THAI_GHE t WITH (UPDLOCK, HOLDLOCK)
              WHERE t.MaSuatChieu = @MaSuatChieu AND t.MaGhe = g.MaGhe
          );
    END;

    IF @TraVeResultSet = 1
        SELECT @MaKetQua AS MaKetQua;
END;
GO

/* ---------- 2. Tao suat chieu ----------
   Gio ket thuc = bat dau + thoi luong phim + PhutDonDep.
   Han dong dang ky = bat dau - PhutDongBanTruocGio.
   Gio bat dau phai nam trong [GioMoCua, GioDongCua) va chua qua.
   Khong chong gio voi suat "Mo ban" khac cung phong.
   Dong gia phai cung loai phong, con ap dung vao ngay chieu va dung:
     - khung gio: bat dau tu GioBatDauSuatToi (mac dinh 17:00) la "Suat toi",
       som hon la "Suat som";
     - loai ngay: thu Bay, Chu nhat la "Cuoi tuan", con lai "Ngay thuong".
       Gia "Le" do quan ly tu chon vi chua co bang ngay le.
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, PHONG_BAO_TRI,
     GIA_KHONG_PHU_HOP, THOI_GIAN_DA_QUA, NGOAI_GIO_MO_CUA, TRUNG_LICH,
     TRUNG_SUAT_DA_HUY, PHONG_CHUA_CO_GHE, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_TaoSuatChieu
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaPhim INT,
    @MaPhong INT,
    @MaGia INT,
    @ThoiGianBatDau DATETIME2(0)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @MaSuatChieu INT, @ThoiGianKetThuc DATETIME2(0);
    DECLARE @TrungBatDau DATETIME2(0), @TrungKetThuc DATETIME2(0);

    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN nv
            CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
            WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
              AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
              AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
        )
            SET @MaKetQua = 'KHONG_CO_QUYEN';

        -- Khoa dong phong den het giao tac: hai quan ly tao suat cung phong phai
        -- xep hang, tranh ca hai cung thay "khong trung" roi cung chen (phantom).
        DECLARE @LoaiPhong NVARCHAR(20), @TrangThaiPhong NVARCHAR(20), @ThoiLuong INT, @KhoiChieu DATE;
        SELECT @LoaiPhong = LoaiPhong, @TrangThaiPhong = TrangThai
        FROM dbo.PHONG_CHIEU WITH (UPDLOCK, HOLDLOCK)
        WHERE MaPhong = @MaPhong AND MaCumRap = @MaCumRap;

        SELECT @ThoiLuong = ThoiLuong, @KhoiChieu = NgayKhoiChieu FROM dbo.PHIM WITH (HOLDLOCK)
        WHERE MaPhim = @MaPhim AND DangSuDung = 1 AND DaLuuTru = 0;

        IF @MaKetQua = 'OK' AND (@LoaiPhong IS NULL OR @ThoiGianBatDau IS NULL)
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        IF @MaKetQua = 'OK' AND @KhoiChieu > CAST(@LucNay AS DATE)
            SET @MaKetQua = 'CHUA_TOI_NGAY_KHOI_CHIEU';
        IF @MaKetQua = 'OK' AND CAST(@ThoiGianBatDau AS DATE) < @KhoiChieu
            SET @MaKetQua = 'TRUOC_NGAY_KHOI_CHIEU';
        IF @MaKetQua = 'OK' AND (@ThoiLuong IS NULL OR NOT EXISTS (
            SELECT 1 FROM dbo.PHIM_CUM_RAP WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @MaCumRap AND MaPhim = @MaPhim AND DangKhaiThac = 1
              AND NgayBatDauKhaiThac <= CAST(@ThoiGianBatDau AS DATE)
              AND (NgayKetThucDuKien IS NULL OR NgayKetThucDuKien >= CAST(@ThoiGianBatDau AS DATE))
        )) SET @MaKetQua = 'PHIM_KHONG_KHAI_THAC';
        IF @MaKetQua = 'OK' AND @TrangThaiPhong = N'Bảo trì'
            SET @MaKetQua = 'PHONG_BAO_TRI';
        DECLARE @GioSuatToi INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioBatDauSuatToi'), 1020);
        DECLARE @KhungGio NVARCHAR(20) = CASE
            WHEN DATEPART(HOUR, @ThoiGianBatDau) * 60 + DATEPART(MINUTE, @ThoiGianBatDau) >= @GioSuatToi
            THEN N'Suất tối' ELSE N'Suất sớm' END;
        -- 01/01/1900 la thu Hai: du 5, 6 la thu Bay, Chu nhat (khong phu thuoc DATEFIRST).
        DECLARE @LoaiNgay NVARCHAR(20) = CASE
            WHEN DATEDIFF(DAY, '19000101', @ThoiGianBatDau) % 7 >= 5
            THEN N'Cuối tuần' ELSE N'Ngày thường' END;

        IF @MaKetQua = 'OK' AND NOT EXISTS (
            SELECT 1 FROM dbo.BANG_GIA WITH (HOLDLOCK)
            WHERE MaGia = @MaGia AND LoaiPhong = @LoaiPhong
              AND KhungGio = @KhungGio AND LoaiNgay IN (@LoaiNgay, N'Lễ')
              AND NgayApDung <= CAST(@ThoiGianBatDau AS DATE)
              AND (NgayKetThuc IS NULL OR NgayKetThuc >= CAST(@ThoiGianBatDau AS DATE))
        )
            SET @MaKetQua = 'GIA_KHONG_PHU_HOP';
        IF @MaKetQua = 'OK' AND @ThoiGianBatDau <= @LucNay
            SET @MaKetQua = 'THOI_GIAN_DA_QUA';

        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @PhutTrongNgay INT = DATEPART(HOUR, @ThoiGianBatDau) * 60 + DATEPART(MINUTE, @ThoiGianBatDau);
            DECLARE @GioMoCua INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioMoCua'), 480);
            DECLARE @GioDongCua INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioDongCua'), 1440);
            DECLARE @PhutDonDep INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDonDep'), 15);
            DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);

            IF @PhutTrongNgay < @GioMoCua OR @PhutTrongNgay >= @GioDongCua
                SET @MaKetQua = 'NGOAI_GIO_MO_CUA';
            ELSE
            BEGIN
                SET @ThoiGianKetThuc = DATEADD(MINUTE, @ThoiLuong + @PhutDonDep, @ThoiGianBatDau);

                SELECT TOP (1) @TrungBatDau = ThoiGianBatDau, @TrungKetThuc = ThoiGianKetThuc
                FROM dbo.SUAT_CHIEU
                WHERE MaPhong = @MaPhong AND TrangThai <> N'Đã hủy'
                  AND ThoiGianBatDau < @ThoiGianKetThuc AND ThoiGianKetThuc > @ThoiGianBatDau
                ORDER BY ThoiGianBatDau;

                IF @TrungBatDau IS NOT NULL
                    SET @MaKetQua = 'TRUNG_LICH';
                -- UQ_SUAT_CHIEU_Phong_BatDau tinh ca suat da huy.
                ELSE IF EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @MaPhong AND ThoiGianBatDau = @ThoiGianBatDau)
                    SET @MaKetQua = 'TRUNG_SUAT_DA_HUY';
            END;
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            INSERT INTO dbo.SUAT_CHIEU (MaPhim, MaPhong, MaGia, MaNhanVien, ThoiGianBatDau, ThoiGianKetThuc, ThoiGianHetHanDangKy, TrangThai)
            VALUES (@MaPhim, @MaPhong, @MaGia, @MaNhanVien, @ThoiGianBatDau, @ThoiGianKetThuc,
                    DATEADD(MINUTE, -@PhutDongBan, @ThoiGianBatDau), N'Chưa mở bán');
            SET @MaSuatChieu = CONVERT(INT, SCOPE_IDENTITY());

            EXEC rap.sp_KhoiTaoGheSuat @MaSuatChieu = @MaSuatChieu, @MaKetQua = @MaKetQua OUTPUT, @TraVeResultSet = 0;
        END;

        IF @MaKetQua = 'OK'
            COMMIT TRANSACTION;
        ELSE
        BEGIN
            ROLLBACK TRANSACTION;
            SET @MaSuatChieu = NULL;
        END;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @MaSuatChieu = NULL;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaSuatChieu AS MaSuatChieu, @ThoiGianKetThuc AS ThoiGianKetThuc,
           @TrungBatDau AS TrungBatDau, @TrungKetThuc AS TrungKetThuc;
END;
GO

/* ---------- 3. Du lieu cho form lap lich ----------
   Tap 1: MaKetQua. Tap 2: phim. Tap 3: phong. Tap 4: bang gia. Tap 5: tham so. */
CREATE OR ALTER PROCEDURE rap.sp_DocDuLieuLapLich
    @MaNhanVien INT,
    @MaCumRap INT,
    @Ngay DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;

    SELECT p.MaPhim, p.TenPhim, p.ThoiLuong, p.GioiHanTuoi, k.NgayBatDauKhaiThac, k.NgayKetThucDuKien, a.ObjectKey,
           CASE WHEN k.NgayBatDauKhaiThac > CAST(@LucNay AS DATE) THEN N'Sắp chiếu'
                WHEN EXISTS (
                    SELECT 1 FROM dbo.SUAT_CHIEU sc JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
                    WHERE sc.MaPhim = p.MaPhim AND pc.MaCumRap = @MaCumRap
                      AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianKetThuc > @LucNay
                ) THEN N'Đang chiếu' ELSE N'Chưa có lịch chiếu' END
    FROM dbo.PHIM p JOIN dbo.PHIM_CUM_RAP k ON k.MaPhim = p.MaPhim
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhPoster
    WHERE k.MaCumRap = @MaCumRap AND p.DangSuDung = 1 AND p.DaLuuTru = 0 AND k.DangKhaiThac = 1 AND k.NgayBatDauKhaiThac IS NOT NULL
      AND (p.NgayKhoiChieu IS NULL OR p.NgayKhoiChieu <= CAST(@LucNay AS DATE))
      AND (k.NgayKetThucDuKien IS NULL OR k.NgayKetThucDuKien >= CAST(@LucNay AS DATE))
      AND (@Ngay IS NULL OR (k.NgayBatDauKhaiThac <= @Ngay
           AND (k.NgayKetThucDuKien IS NULL OR k.NgayKetThucDuKien >= @Ngay)))
    ORDER BY p.TenPhim;

    SELECT MaPhong, TenPhong, LoaiPhong, TrangThai
    FROM dbo.PHONG_CHIEU WHERE MaCumRap = @MaCumRap ORDER BY TenPhong;

    SELECT MaGia, LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung, NgayKetThuc
    FROM dbo.BANG_GIA
    WHERE NgayKetThuc IS NULL OR NgayKetThuc >= CAST(@LucNay AS DATE)
    ORDER BY LoaiPhong, KhungGio, LoaiNgay;

    SELECT
        COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDonDep'), 15) AS PhutDonDep,
        COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'PhutDongBanTruocGio'), 15) AS PhutDongBanTruocGio,
        COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioMoCua'), 480) AS GioMoCua,
        COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioDongCua'), 1440) AS GioDongCua,
        COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioBatDauSuatToi'), 1020) AS GioBatDauSuatToi;
END;
GO

/* ---------- 4. Lich chieu trong ngay ----------
   Tap 1: MaKetQua. Tap 2: cac suat (gom ca suat da huy). */
CREATE OR ALTER PROCEDURE rap.sp_DocLichChieuNgay
    @MaNhanVien INT,
    @MaCumRap INT,
    @Ngay DATE
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN nv
        CROSS APPLY dv.fn_QuyenNhanVienTrongCa(nv.MaNhanVien, @LucNay) ca
        WHERE nv.MaNhanVien = @MaNhanVien AND nv.LoaiNV = N'Quản lý'
          AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan = N'Hoạt động'
          AND ca.MaCumRap = @MaCumRap AND ca.LoaiNghiepVu = N'Quản lý'
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;

    SELECT sc.MaSuatChieu, pc.MaPhong, pc.TenPhong, p.TenPhim,
           sc.ThoiGianBatDau, sc.ThoiGianKetThuc,
           bg.LoaiPhong, bg.KhungGio, sc.TrangThai, sc.MaPhim, a.ObjectKey, sc.ThoiGianHetHanDangKy, bg.GiaVe
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    JOIN dbo.BANG_GIA bg ON bg.MaGia = sc.MaGia
    LEFT JOIN dbo.TEP_ANH a ON a.MaAnh = p.MaAnhPoster
    WHERE pc.MaCumRap = @MaCumRap
      AND sc.ThoiGianKetThuc > CAST(@Ngay AS DATETIME2(0))
      AND sc.ThoiGianBatDau < DATEADD(DAY, 1, CAST(@Ngay AS DATETIME2(0)))
    ORDER BY pc.TenPhong, sc.ThoiGianBatDau;
END;
GO

CREATE OR ALTER PROCEDURE rap.sp_XuLySuatChuaMoBan
    @MaNhanVien INT, @MaCumRap INT, @MaSuatChieu INT, @MoBan BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @Nay DATETIME2(7) = DATEADD(HOUR, 7, SYSUTCDATETIME()),
            @Phong INT, @Phim INT, @Ngay DATE, @Han DATETIME2(0), @Kq VARCHAR(32) = 'OK', @KhoiChieu DATE;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF rap.fn_QuanLyPhimTaiRap(@MaNhanVien, @MaCumRap, @Nay) = 0
            SET @Kq = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            SELECT @Phong = sc.MaPhong, @Phim = sc.MaPhim, @Ngay = CAST(sc.ThoiGianBatDau AS DATE)
            FROM dbo.SUAT_CHIEU sc JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE sc.MaSuatChieu = @MaSuatChieu AND pc.MaCumRap = @MaCumRap;
            IF @Phong IS NULL SET @Kq = 'KHONG_TIM_THAY_SUAT';
        END;
        IF @Kq = 'OK' AND @MoBan = 1
        BEGIN
            SELECT @KhoiChieu = NgayKhoiChieu FROM dbo.PHIM WITH (HOLDLOCK) WHERE MaPhim = @Phim;
            IF @KhoiChieu > CAST(@Nay AS DATE)
                SET @Kq = 'CHUA_TOI_NGAY_KHOI_CHIEU';
            ELSE IF @Ngay < @KhoiChieu
                SET @Kq = 'TRUOC_NGAY_KHOI_CHIEU';
            ELSE IF NOT EXISTS (SELECT 1 FROM dbo.PHONG_CHIEU WITH (UPDLOCK, HOLDLOCK)
                           WHERE MaPhong = @Phong AND TrangThai <> N'Bảo trì')
                SET @Kq = 'PHONG_BAO_TRI';
            ELSE IF NOT EXISTS (SELECT 1 FROM dbo.PHIM WITH (HOLDLOCK) WHERE MaPhim = @Phim AND DangSuDung = 1 AND DaLuuTru = 0)
                 OR NOT EXISTS (SELECT 1 FROM dbo.PHIM_CUM_RAP WITH (UPDLOCK, HOLDLOCK)
                                WHERE MaCumRap = @MaCumRap AND MaPhim = @Phim AND DangKhaiThac = 1
                                  AND NgayBatDauKhaiThac <= @Ngay AND (NgayKetThucDuKien IS NULL OR NgayKetThucDuKien >= @Ngay))
                SET @Kq = 'PHIM_KHONG_KHAI_THAC';
        END;
        IF @Kq = 'OK'
        BEGIN
            SELECT @Han = ThoiGianHetHanDangKy FROM dbo.SUAT_CHIEU WITH (UPDLOCK, HOLDLOCK)
            WHERE MaSuatChieu = @MaSuatChieu AND MaPhong = @Phong AND TrangThai = N'Chưa mở bán';
            IF @Han IS NULL SET @Kq = 'THU_LAI';
            ELSE IF @MoBan = 1 AND @Han <= DATEADD(HOUR, 7, SYSUTCDATETIME())
                SET @Kq = 'SUAT_DA_KET_THUC';
            ELSE
            BEGIN
                IF @MoBan = 1
                BEGIN
                    EXEC rap.sp_KhoiTaoGheSuat @MaSuatChieu, @Kq OUTPUT, 0;
                    UPDATE tt SET TrangThaiGhe = IIF(g.TrangThai = N'Bảo trì', 3, 0)
                    FROM dbo.TRANG_THAI_GHE tt JOIN dbo.GHE g ON g.MaGhe = tt.MaGhe
                    WHERE tt.MaSuatChieu = @MaSuatChieu AND tt.TrangThaiGhe IN (0, 3);
                END;
                IF @Kq = 'OK'
                    UPDATE dbo.SUAT_CHIEU SET TrangThai = IIF(@MoBan = 1, N'Mở bán', N'Đã hủy')
                    WHERE MaSuatChieu = @MaSuatChieu;
            END;
        END;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SET @Kq = 'THU_LAI';
    END CATCH;
    SELECT @Kq;
END;
GO

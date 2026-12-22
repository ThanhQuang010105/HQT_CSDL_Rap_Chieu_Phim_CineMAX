/* =====================================================================
   CineMaxDB - Xu ly su co suat chieu (schema rap - TV1). Nghiep vu QL13, QL14.
     rap.sp_HuySuat          : huy suat.
     rap.sp_ChuyenPhong      : chuyen suat sang phong khac cung gio.
     rap.sp_DocDuLieuSuCo    : suat chua ket thuc, phong thay the, lich su.
   Ca hai cach xu ly: ve da dat -> "Cho hoan tien/Doi suat" (goi
   datve.sp_HuyVeTheoSuat), giai phong ghe (rap.sp_TraGhe), ghi lich su.
   Chay sau datve/01 va rap/01..05.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'rap') IS NULL
    EXEC(N'CREATE SCHEMA rap AUTHORIZATION dbo');
GO

/* ---------- Giai phong moi ghe dang giu / da ban cua mot suat ----------
   Thu tuc noi bo, goi ben trong giao tac cua sp_HuySuat, sp_ChuyenPhong. */
CREATE OR ALTER PROCEDURE rap.sp_GiaiPhongGheCuaSuat
    @MaSuatChieu INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Ghe rap.DanhSachGheGiu;
    DECLARE @TrangThai TINYINT = 1, @MaKetQua VARCHAR(32), @SoGhe INT;

    WHILE @TrangThai <= 2
    BEGIN
        DELETE FROM @Ghe;
        INSERT INTO @Ghe (MaGhe)
        SELECT MaGhe FROM dbo.TRANG_THAI_GHE
        WHERE MaSuatChieu = @MaSuatChieu AND TrangThaiGhe = @TrangThai;

        IF EXISTS (SELECT 1 FROM @Ghe)
            EXEC rap.sp_TraGhe @MaSuatChieu = @MaSuatChieu, @DanhSachGhe = @Ghe,
                 @TrangThaiHopLe = @TrangThai, @MaKetQua = @MaKetQua OUTPUT,
                 @SoGheDaTra = @SoGhe OUTPUT, @TraVeResultSet = 0;

        SET @TrangThai += 1;
    END;
END;
GO

/* ---------- 1. Huy suat chieu (QL13) ----------
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE (thieu ly do),
     KHONG_TIM_THAY_SUAT, SUAT_DA_HUY, SUAT_DA_KET_THUC, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_HuySuat
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaSuatChieu INT,
    @LyDo NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoVe INT = 0;
    DECLARE @MaPhong INT, @TrangThai NVARCHAR(20), @KetThuc DATETIME2(0);
    SET @LyDo = TRIM(@LyDo);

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

        IF @MaKetQua = 'OK' AND (@LyDo IS NULL OR @LyDo = N'' OR LEN(@LyDo) > 300)
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';

        IF @MaKetQua = 'OK'
        BEGIN
            -- Khoa suat truoc, ghe sau: cung thu tu voi sp_GiuGhe va sp_BanGhe.
            SELECT @MaPhong = sc.MaPhong, @TrangThai = sc.TrangThai, @KetThuc = sc.ThoiGianKetThuc
            FROM dbo.SUAT_CHIEU sc WITH (UPDLOCK, HOLDLOCK)
            JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE sc.MaSuatChieu = @MaSuatChieu AND pc.MaCumRap = @MaCumRap;

            IF @MaPhong IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
            ELSE IF @TrangThai <> N'Mở bán'
                SET @MaKetQua = 'SUAT_DA_HUY';
            ELSE IF @KetThuc <= @LucNay
                SET @MaKetQua = 'SUAT_DA_KET_THUC';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            -- Doi trang thai truoc: tu day khong ai giu them duoc ghe cua suat.
            UPDATE dbo.SUAT_CHIEU SET TrangThai = N'Đã hủy' WHERE MaSuatChieu = @MaSuatChieu;

            EXEC quay.sp_XuLyHuySuat @MaSuatChieu = @MaSuatChieu, @MaNhanVien = @MaNhanVien;
            EXEC datve.sp_HuyVeTheoSuat @MaSuatChieu = @MaSuatChieu, @LyDo = @LyDo,
                 @SoVe = @SoVe OUTPUT, @TraVeResultSet = 0;

            EXEC rap.sp_GiaiPhongGheCuaSuat @MaSuatChieu = @MaSuatChieu;

            INSERT INTO dbo.LICH_SU_SUAT_CHIEU (MaSuatChieu, MaNhanVien, MaPhongCu, LoaiXuLy, ThoiGianXuLy, LyDo)
            VALUES (@MaSuatChieu, @MaNhanVien, @MaPhong, N'Hủy suất', @LucNay, @LyDo);

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @SoVe = 0;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @SoVe AS SoVe;
END;
GO

/* ---------- 2. Chuyen phong (QL14) ----------
   Phong moi: cung cum rap, cung loai phong (giu dung khung gia), khong bao
   tri, co ghe, trong trong khung gio cua suat.
   Ve da dat xu ly nhu huy suat; suat van "Mo ban" voi so do ghe cua phong moi.
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, KHONG_TIM_THAY_SUAT,
     SUAT_DA_HUY, SUAT_DA_KET_THUC, PHONG_KHONG_HOP_LE, KHAC_LOAI_PHONG,
     PHONG_BAO_TRI, PHONG_CHUA_CO_GHE, TRUNG_LICH, TRUNG_SUAT_DA_HUY, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_ChuyenPhong
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaSuatChieu INT,
    @MaPhongMoi INT,
    @LyDo NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @SoVe INT = 0;
    DECLARE @MaPhongCu INT, @TrangThai NVARCHAR(20), @BatDau DATETIME2(0), @KetThuc DATETIME2(0);
    DECLARE @LoaiPhongMoi NVARCHAR(20), @TrangThaiPhongMoi NVARCHAR(20);
    SET @LyDo = TRIM(@LyDo);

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

        IF @MaKetQua = 'OK' AND (@LyDo IS NULL OR @LyDo = N'' OR LEN(@LyDo) > 300)
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';

        IF @MaKetQua = 'OK'
        BEGIN
            -- Khoa phong moi truoc, suat sau: cung thu tu voi sp_TaoSuatChieu,
            -- de khong ai chen suat khac vao phong nay trong luc dang chuyen.
            SELECT @LoaiPhongMoi = LoaiPhong, @TrangThaiPhongMoi = TrangThai
            FROM dbo.PHONG_CHIEU WITH (UPDLOCK, HOLDLOCK)
            WHERE MaPhong = @MaPhongMoi AND MaCumRap = @MaCumRap;

            SELECT @MaPhongCu = sc.MaPhong, @TrangThai = sc.TrangThai,
                   @BatDau = sc.ThoiGianBatDau, @KetThuc = sc.ThoiGianKetThuc
            FROM dbo.SUAT_CHIEU sc WITH (UPDLOCK, HOLDLOCK)
            JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE sc.MaSuatChieu = @MaSuatChieu AND pc.MaCumRap = @MaCumRap;

            IF @MaPhongCu IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
            ELSE IF @TrangThai <> N'Mở bán'
                SET @MaKetQua = 'SUAT_DA_HUY';
            ELSE IF @KetThuc <= @LucNay
                SET @MaKetQua = 'SUAT_DA_KET_THUC';
            ELSE IF @LoaiPhongMoi IS NULL OR @MaPhongMoi = @MaPhongCu
                SET @MaKetQua = 'PHONG_KHONG_HOP_LE';
            ELSE IF @LoaiPhongMoi <> (SELECT LoaiPhong FROM dbo.PHONG_CHIEU WHERE MaPhong = @MaPhongCu)
                SET @MaKetQua = 'KHAC_LOAI_PHONG';
            ELSE IF @TrangThaiPhongMoi = N'Bảo trì'
                SET @MaKetQua = 'PHONG_BAO_TRI';
            ELSE IF NOT EXISTS (SELECT 1 FROM dbo.GHE WHERE MaPhong = @MaPhongMoi)
                SET @MaKetQua = 'PHONG_CHUA_CO_GHE';
            ELSE IF EXISTS (
                SELECT 1 FROM dbo.SUAT_CHIEU
                WHERE MaPhong = @MaPhongMoi AND TrangThai <> N'Đã hủy'
                  AND ThoiGianBatDau < @KetThuc AND ThoiGianKetThuc > @BatDau
            )
                SET @MaKetQua = 'TRUNG_LICH';
            -- UQ_SUAT_CHIEU_Phong_BatDau tinh ca suat da huy.
            ELSE IF EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong = @MaPhongMoi AND ThoiGianBatDau = @BatDau)
                SET @MaKetQua = 'TRUNG_SUAT_DA_HUY';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE dbo.SUAT_CHIEU SET MaPhong = @MaPhongMoi WHERE MaSuatChieu = @MaSuatChieu;

            EXEC quay.sp_XuLyHuySuat @MaSuatChieu = @MaSuatChieu, @MaNhanVien = @MaNhanVien;
            EXEC datve.sp_HuyVeTheoSuat @MaSuatChieu = @MaSuatChieu, @LyDo = @LyDo,
                 @SoVe = @SoVe OUTPUT, @TraVeResultSet = 0;

            EXEC rap.sp_GiaiPhongGheCuaSuat @MaSuatChieu = @MaSuatChieu;

            -- Bo dong ghe phong cu. Ghe da co ve phai giu lai (khoa ngoai cua VE);
            -- rap.vw_SoDoGhe chi hien ghe thuoc phong hien tai cua suat.
            DELETE ttg
            FROM dbo.TRANG_THAI_GHE ttg
            JOIN dbo.GHE g ON g.MaGhe = ttg.MaGhe
            WHERE ttg.MaSuatChieu = @MaSuatChieu AND g.MaPhong = @MaPhongCu
              AND NOT EXISTS (SELECT 1 FROM dbo.VE v WHERE v.MaSuatChieu = ttg.MaSuatChieu AND v.MaGhe = ttg.MaGhe);

            -- Chuyen ve phong tung dung: dong con lai lay lai tinh trang ghe hien tai.
            UPDATE ttg
            SET TrangThaiGhe = CASE WHEN g.TrangThai = N'Bảo trì' THEN 3 ELSE 0 END
            FROM dbo.TRANG_THAI_GHE ttg
            JOIN dbo.GHE g ON g.MaGhe = ttg.MaGhe
            WHERE ttg.MaSuatChieu = @MaSuatChieu AND g.MaPhong = @MaPhongMoi;

            EXEC rap.sp_KhoiTaoGheSuat @MaSuatChieu = @MaSuatChieu, @MaKetQua = @MaKetQua OUTPUT, @TraVeResultSet = 0;

            INSERT INTO dbo.LICH_SU_SUAT_CHIEU (MaSuatChieu, MaNhanVien, MaPhongCu, MaPhongMoi, LoaiXuLy, ThoiGianXuLy, LyDo)
            VALUES (@MaSuatChieu, @MaNhanVien, @MaPhongCu, @MaPhongMoi, N'Chuyển phòng', @LucNay, @LyDo);

            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @SoVe = 0;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @SoVe AS SoVe;
END;
GO

/* ---------- 3. Du lieu man hinh su co ----------
   Tap 1: MaKetQua. Tap 2: suat "Mo ban" chua ket thuc.
   Tap 3: phong thay the cua tung suat. Tap 4: 20 lan xu ly gan nhat. */
CREATE OR ALTER PROCEDURE rap.sp_DocDuLieuSuCo
    @MaNhanVien INT,
    @MaCumRap INT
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

    DECLARE @Suat TABLE (
        MaSuatChieu INT PRIMARY KEY, MaPhong INT, LoaiPhong NVARCHAR(20),
        BatDau DATETIME2(0), KetThuc DATETIME2(0)
    );
    INSERT INTO @Suat
    -- Suat cua phong dang Bao tri lay truoc de khong bi gioi han TOP cat mat.
    SELECT TOP (300) sc.MaSuatChieu, pc.MaPhong, pc.LoaiPhong, sc.ThoiGianBatDau, sc.ThoiGianKetThuc
    FROM dbo.SUAT_CHIEU sc
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    WHERE pc.MaCumRap = @MaCumRap AND sc.TrangThai = N'Mở bán' AND sc.ThoiGianKetThuc > @LucNay
    ORDER BY CASE WHEN pc.TrangThai = N'Bảo trì' THEN 0 ELSE 1 END, sc.ThoiGianBatDau, pc.TenPhong;

    SELECT s.MaSuatChieu, pc.TenPhong, p.TenPhim, s.BatDau, s.KetThuc,
           (SELECT COUNT(*) FROM dbo.VE v
            WHERE v.MaSuatChieu = s.MaSuatChieu AND v.TrangThai IN (N'Chưa xuất', N'Đã xuất')) AS SoVe,
           pc.MaPhong, pc.TrangThai AS TrangThaiPhong
    FROM @Suat s
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = s.MaSuatChieu
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    JOIN dbo.PHIM p ON p.MaPhim = sc.MaPhim
    ORDER BY s.BatDau, pc.TenPhong;

    -- Cung dieu kien voi sp_ChuyenPhong.
    SELECT s.MaSuatChieu, pc.MaPhong, pc.TenPhong, pc.LoaiPhong, ghe.SoGhe
    FROM @Suat s
    JOIN dbo.PHONG_CHIEU pc ON pc.MaCumRap = @MaCumRap AND pc.LoaiPhong = s.LoaiPhong
         AND pc.MaPhong <> s.MaPhong AND pc.TrangThai <> N'Bảo trì'
    CROSS APPLY (SELECT COUNT(*) AS SoGhe FROM dbo.GHE g WHERE g.MaPhong = pc.MaPhong) AS ghe
    WHERE ghe.SoGhe > 0
      AND NOT EXISTS (
          SELECT 1 FROM dbo.SUAT_CHIEU x
          WHERE x.MaPhong = pc.MaPhong
            AND (x.ThoiGianBatDau = s.BatDau
                 OR (x.TrangThai <> N'Đã hủy' AND x.ThoiGianBatDau < s.KetThuc AND x.ThoiGianKetThuc > s.BatDau))
      )
    ORDER BY s.MaSuatChieu, pc.TenPhong;

    SELECT TOP (20) ls.MaLichSu, ls.MaSuatChieu, ls.ThoiGianXuLy, nv.HoTen, ls.LoaiXuLy,
           cu.TenPhong AS TenPhongCu, moi.TenPhong AS TenPhongMoi, ls.LyDo
    FROM dbo.LICH_SU_SUAT_CHIEU ls
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = ls.MaNhanVien
    JOIN dbo.SUAT_CHIEU sc ON sc.MaSuatChieu = ls.MaSuatChieu
    JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
    LEFT JOIN dbo.PHONG_CHIEU cu ON cu.MaPhong = ls.MaPhongCu
    LEFT JOIN dbo.PHONG_CHIEU moi ON moi.MaPhong = ls.MaPhongMoi
    WHERE pc.MaCumRap = @MaCumRap
    ORDER BY ls.ThoiGianXuLy DESC, ls.MaLichSu DESC;
END;
GO

USE CineMaxDB;
GO
IF OBJECT_ID(N'dbo.PHIM_CUM_RAP', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PHIM_CUM_RAP (
        MaCumRap INT NOT NULL REFERENCES dbo.CUM_RAP(MaCumRap),
        MaPhim INT NOT NULL REFERENCES dbo.PHIM(MaPhim),
        NgayBatDauKhaiThac DATE NULL,
        NgayKetThucDuKien DATE NULL,
        DangKhaiThac BIT NOT NULL,
        GhiChu NVARCHAR(500) NULL,
        NgayTao DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        NgayCapNhat DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        PhienBan ROWVERSION,
        PRIMARY KEY (MaCumRap, MaPhim),
        CHECK (NgayKetThucDuKien IS NULL OR
            (NgayBatDauKhaiThac IS NOT NULL AND NgayKetThucDuKien >= NgayBatDauKhaiThac))
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_SUAT_CHIEU_TrangThai'
               AND definition LIKE N'%Chưa mở bán%')
BEGIN
    ALTER TABLE dbo.SUAT_CHIEU DROP CONSTRAINT CK_SUAT_CHIEU_TrangThai;
    ALTER TABLE dbo.SUAT_CHIEU WITH CHECK ADD CONSTRAINT CK_SUAT_CHIEU_TrangThai
        CHECK (TrangThai IN (N'Mở bán', N'Chưa mở bán', N'Đã hủy'));
END;
GO

-- Keep a record for historical pairs without inventing exhibition dates.
-- Active legacy pairs must have their dates confirmed before another show is created.
INSERT dbo.PHIM_CUM_RAP (MaCumRap, MaPhim, DangKhaiThac)
SELECT pc.MaCumRap, sc.MaPhim,
       MAX(CASE WHEN sc.TrangThai <> N'Đã hủy'
           AND sc.ThoiGianKetThuc > DATEADD(HOUR, 7, SYSUTCDATETIME()) THEN 1 ELSE 0 END)
FROM dbo.SUAT_CHIEU sc
JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
WHERE NOT EXISTS (SELECT 1 FROM dbo.PHIM_CUM_RAP k WHERE k.MaCumRap = pc.MaCumRap AND k.MaPhim = sc.MaPhim)
GROUP BY pc.MaCumRap, sc.MaPhim;
GO

CREATE OR ALTER FUNCTION rap.fn_QuanLyPhimTaiRap(@NhanVien INT, @Rap INT, @LucNay DATETIME2(7))
RETURNS BIT
AS
BEGIN
    RETURN CASE WHEN EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@NhanVien, @LucNay)
        WHERE LoaiNghiepVu = N'Quản lý' AND MaCumRap = @Rap
    ) THEN 1 ELSE 0 END;
END;
GO

CREATE OR ALTER PROCEDURE rap.sp_DocPhimTaiRap
    @NhanVien INT, @Rap INT, @Ma INT = NULL, @Chung BIT = 0, @Tim NVARCHAR(200) = NULL,
    @TrangThai NVARCHAR(30) = NULL, @Tuoi INT = NULL, @SapXep VARCHAR(20) = NULL,
    @Trang INT = 1, @CoTrang INT = 24
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Nay DATETIME2(7) = DATEADD(HOUR, 7, SYSUTCDATETIME());
    IF rap.fn_QuanLyPhimTaiRap(@NhanVien, @Rap, @Nay) = 0
    BEGIN
        SELECT 'KHONG_CO_QUYEN', CAST(NULL AS NVARCHAR(MAX));
        RETURN;
    END;

    SELECT p.MaPhim AS maPhim, p.TenPhim AS tenPhim, p.TenGoc AS tenGoc, p.ThoiLuong AS thoiLuong,
           p.GioiHanTuoi AS gioiHanTuoi, p.NgayKhoiChieu AS ngayKhoiChieu, p.ObjectKey AS objectKey,
           p.TrangThaiCongBo AS trangThaiCongBo, p.DangSuDung AS dangSuDung,
           k.NgayBatDauKhaiThac AS batDau, k.NgayKetThucDuKien AS ketThuc,
           k.DangKhaiThac AS dangKhaiThac, k.GhiChu AS ghiChu, k.PhienBan AS phienBan,
           s.SoSuat AS soSuat,
           CASE WHEN k.MaPhim IS NULL THEN N'Chưa bổ sung'
                WHEN k.DangKhaiThac = 0 THEN N'Đã ngừng khai thác'
                WHEN k.NgayKetThucDuKien < CAST(@Nay AS DATE) THEN N'Đã kết thúc khai thác'
                WHEN k.NgayBatDauKhaiThac > CAST(@Nay AS DATE) THEN N'Sắp chiếu'
                WHEN s.SoSuat > 0 THEN N'Đang chiếu'
                ELSE N'Chưa có lịch chiếu' END AS tinhTrang,
           p.TheLoai AS theLoai, p.DaoDien AS daoDien, p.DienVien AS dienVien,
           p.MoTa AS moTa, p.QuocGia AS quocGia, p.NgonNgu AS ngonNgu, p.LinkTrailer AS linkTrailer
    INTO #Phim
    FROM dbo.v_DanhMucPhimQuanTri p
    LEFT JOIN dbo.PHIM_CUM_RAP k ON k.MaPhim = p.MaPhim AND k.MaCumRap = @Rap
    CROSS APPLY (
        SELECT COUNT(*) AS SoSuat FROM dbo.SUAT_CHIEU sc
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE pc.MaCumRap = @Rap AND sc.MaPhim = p.MaPhim AND sc.TrangThai <> N'Đã hủy'
          AND sc.ThoiGianKetThuc > @Nay
    ) s
    WHERE (@Ma IS NULL OR p.MaPhim = @Ma)
      AND (@Chung = 1 OR k.MaPhim IS NOT NULL)
      AND (@Tuoi IS NULL OR p.GioiHanTuoi = @Tuoi)
      AND (@Tim IS NULL OR CHARINDEX(@Tim, p.TenPhim) > 0 OR CHARINDEX(@Tim, p.TenGoc) > 0
           OR CHARINDEX(@Tim, CONCAT('PH', p.MaPhim)) > 0);

    IF @TrangThai IS NOT NULL DELETE #Phim WHERE tinhTrang <> @TrangThai;
    IF @Ma IS NOT NULL AND NOT EXISTS (SELECT 1 FROM #Phim)
    BEGIN
        SELECT 'KHONG_TIM_THAY', CAST(NULL AS NVARCHAR(MAX));
        RETURN;
    END;

    SELECT 'OK', (SELECT
        (SELECT COUNT(*) FROM #Phim) AS tong,
        JSON_QUERY((SELECT * FROM #Phim
            ORDER BY CASE WHEN @SapXep = 'bat-dau' THEN batDau END DESC, tenPhim, maPhim
            OFFSET (@Trang - 1) * @CoTrang ROWS FETCH NEXT @CoTrang ROWS ONLY
            FOR JSON PATH)) AS items,
        JSON_QUERY((SELECT TOP (20) sc.MaSuatChieu AS maSuatChieu, pc.TenPhong AS tenPhong,
                   pc.LoaiPhong AS loaiPhong, sc.ThoiGianBatDau AS thoiGianBatDau,
                   sc.ThoiGianKetThuc AS thoiGianKetThuc, sc.TrangThai AS trangThai
            FROM dbo.SUAT_CHIEU sc JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE sc.MaPhim = @Ma AND pc.MaCumRap = @Rap AND sc.TrangThai <> N'Đã hủy'
              AND sc.ThoiGianKetThuc > @Nay
            ORDER BY sc.ThoiGianBatDau, sc.MaSuatChieu FOR JSON PATH)) AS lich
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER);
END;
GO

CREATE OR ALTER PROCEDURE rap.sp_GhiPhimTaiRap
    @NhanVien INT, @Rap INT, @Ma INT, @TacVu VARCHAR(12),
    @BatDau DATE = NULL, @KetThuc DATE = NULL, @GhiChu NVARCHAR(500) = NULL,
    @PhienBan BINARY(8) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @Nay DATETIME2(7) = DATEADD(HOUR, 7, SYSUTCDATETIME()),
            @Kq VARCHAR(32) = 'OK', @SuDung BIT, @DangKhaiThac BIT,
            @Cu BINARY(8), @SoSuat INT = 0;

    BEGIN TRY
        BEGIN TRANSACTION;
        IF rap.fn_QuanLyPhimTaiRap(@NhanVien, @Rap, @Nay) = 0
            SET @Kq = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            -- Same lock order as show creation: global film, then cinema assignment.
            SELECT @SuDung = DangSuDung FROM dbo.PHIM WITH (HOLDLOCK) WHERE MaPhim = @Ma;
            SELECT @Cu = PhienBan, @DangKhaiThac = DangKhaiThac
            FROM dbo.PHIM_CUM_RAP WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @Rap AND MaPhim = @Ma;

            IF @SuDung IS NULL OR (@TacVu <> 'them' AND @Cu IS NULL)
                SET @Kq = 'KHONG_TIM_THAY';
            ELSE IF @TacVu = 'them' AND @Cu IS NOT NULL
                SET @Kq = 'DA_CO';
            ELSE IF @TacVu NOT IN ('them', 'kiem-tra') AND (@PhienBan IS NULL OR @Cu <> @PhienBan)
                SET @Kq = 'XUNG_DOT';
            ELSE IF @TacVu IN ('them', 'mo-lai') AND @SuDung = 0
                SET @Kq = 'PHIM_NGUNG_SU_DUNG';
            ELSE IF (@TacVu = 'mo-lai' AND @DangKhaiThac = 1)
                 OR (@TacVu IN ('sua', 'ngung') AND @DangKhaiThac = 0)
                SET @Kq = 'XUNG_DOT';
            ELSE IF @TacVu IN ('them', 'sua', 'mo-lai') AND (@BatDau IS NULL OR @KetThuc < @BatDau)
                SET @Kq = 'NGAY_KHONG_HOP_LE';
        END;

        IF @Kq = 'OK' AND @TacVu IN ('sua', 'ngung', 'kiem-tra', 'mo-lai')
        BEGIN
            SET @Nay = DATEADD(HOUR, 7, SYSUTCDATETIME());
            SELECT @SoSuat = COUNT(*) FROM dbo.SUAT_CHIEU sc
            JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE pc.MaCumRap = @Rap AND sc.MaPhim = @Ma
              AND sc.TrangThai <> N'Đã hủy' AND sc.ThoiGianKetThuc > @Nay
              AND (@TacVu IN ('ngung', 'kiem-tra') OR CAST(sc.ThoiGianBatDau AS DATE) < @BatDau
                   OR CAST(sc.ThoiGianBatDau AS DATE) > @KetThuc);
            IF @SoSuat > 0 AND @TacVu <> 'kiem-tra' SET @Kq = 'CON_SUAT_CHIEU';
        END;

        IF @Kq = 'OK' AND @TacVu = 'them'
            INSERT dbo.PHIM_CUM_RAP (MaCumRap, MaPhim, NgayBatDauKhaiThac, NgayKetThucDuKien, DangKhaiThac, GhiChu)
            VALUES (@Rap, @Ma, @BatDau, @KetThuc, 1, @GhiChu);
        IF @Kq = 'OK' AND @TacVu = 'ngung'
            UPDATE dbo.PHIM_CUM_RAP SET DangKhaiThac = 0, NgayCapNhat = SYSUTCDATETIME()
            WHERE MaCumRap = @Rap AND MaPhim = @Ma;
        IF @Kq = 'OK' AND @TacVu IN ('sua', 'mo-lai')
            UPDATE dbo.PHIM_CUM_RAP SET NgayBatDauKhaiThac = @BatDau, NgayKetThucDuKien = @KetThuc,
                   DangKhaiThac = 1, GhiChu = @GhiChu, NgayCapNhat = SYSUTCDATETIME()
            WHERE MaCumRap = @Rap AND MaPhim = @Ma;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SET @Kq = 'THU_LAI';
    END CATCH;
    SELECT @Kq, @SoSuat;
END;
GO

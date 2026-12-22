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

IF COL_LENGTH('dbo.PHIM_CUM_RAP', 'KetThucThucTe') IS NULL
    ALTER TABLE dbo.PHIM_CUM_RAP ADD KetThucThucTe DATETIME2(0) NULL;
IF OBJECT_ID(N'dbo.DOT_KHAI_THAC_DA_KET_THUC', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DOT_KHAI_THAC_DA_KET_THUC (
        MaDot INT IDENTITY PRIMARY KEY,
        MaCumRap INT NOT NULL,
        MaPhim INT NOT NULL,
        NgayBatDau DATE NULL,
        NgayKetThucDuKien DATE NULL,
        KetThucThucTe DATETIME2(0) NULL,
        GhiChu NVARCHAR(500) NULL,
        CONSTRAINT FK_DotKhaiThac_PhimCumRap FOREIGN KEY (MaCumRap, MaPhim)
            REFERENCES dbo.PHIM_CUM_RAP(MaCumRap, MaPhim)
    );
    CREATE INDEX IX_DotKhaiThac_PhimCumRap ON dbo.DOT_KHAI_THAC_DA_KET_THUC(MaCumRap, MaPhim, MaDot DESC);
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
    @Trang INT = 1, @CoTrang INT = 24, @LichSu BIT = 0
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
           p.TrangThaiCongBo AS trangThaiCongBo, p.DangSuDung AS dangSuDung, p.DaLuuTru AS daLuuTru,
           p.NgayCapNhat AS capNhatPhim,
           k.NgayBatDauKhaiThac AS batDau, k.NgayKetThucDuKien AS ketThuc,
           k.DangKhaiThac AS dangKhaiThac, k.GhiChu AS ghiChu, k.PhienBan AS phienBan,
           s.SoSuat AS soSuat, s.SoSuatCu AS soSuatCu, s.ChieuGanNhat AS chieuGanNhat,
           k.KetThucThucTe AS ketThucThucTe, dot.MaDot AS maDotTruoc,
           dot.NgayBatDau AS batDauTruoc, dot.NgayKetThucDuKien AS ketThucTruoc, dot.KetThucThucTe AS ketThucThucTeTruoc,
           CAST(CASE WHEN k.DangKhaiThac = 1 AND k.NgayKetThucDuKien < CAST(@Nay AS DATE) AND s.SoSuat > 0 THEN 1 ELSE 0 END AS BIT) AS canKiemTraLich,
           CAST(CASE WHEN k.DangKhaiThac = 1 AND k.NgayKetThucDuKien IS NULL AND s.SoSuat = 0
                      AND (k.NgayBatDauKhaiThac IS NULL OR k.NgayBatDauKhaiThac <= CAST(@Nay AS DATE))
                      AND s.ChieuGanNhat <= DATEADD(DAY, -60, @Nay) THEN 1 ELSE 0 END AS BIT) AS deXuatKetThuc,
           CASE WHEN k.MaPhim IS NULL THEN N'Chưa bổ sung'
                WHEN k.DangKhaiThac = 0 THEN N'Đã ngừng khai thác'
                WHEN k.NgayKetThucDuKien < CAST(@Nay AS DATE) AND s.SoSuat = 0 THEN N'Đã kết thúc khai thác'
                WHEN p.NgayKhoiChieu > CAST(@Nay AS DATE) OR k.NgayBatDauKhaiThac > CAST(@Nay AS DATE) THEN N'Sắp chiếu'
                WHEN s.SoSuat > 0 THEN N'Đang chiếu'
                ELSE N'Chưa có lịch chiếu' END AS tinhTrang,
           p.TheLoai AS theLoai, p.DaoDien AS daoDien, p.DienVien AS dienVien,
           p.MoTa AS moTa, p.QuocGia AS quocGia, p.NgonNgu AS ngonNgu, p.LinkTrailer AS linkTrailer
    INTO #Phim
    FROM dbo.v_DanhMucPhimQuanTri p
    LEFT JOIN dbo.PHIM_CUM_RAP k ON k.MaPhim = p.MaPhim AND k.MaCumRap = @Rap
    OUTER APPLY (
        SELECT TOP (1) MaDot, NgayBatDau, NgayKetThucDuKien, KetThucThucTe
        FROM dbo.DOT_KHAI_THAC_DA_KET_THUC WHERE MaCumRap = @Rap AND MaPhim = p.MaPhim ORDER BY MaDot DESC
    ) dot
    CROSS APPLY (
        SELECT COUNT(CASE WHEN sc.ThoiGianKetThuc > @Nay THEN 1 END) AS SoSuat,
               COUNT(CASE WHEN sc.ThoiGianKetThuc <= @Nay AND sc.TrangThai = N'Mở bán' THEN 1 END) AS SoSuatCu,
               MAX(CASE WHEN sc.ThoiGianKetThuc <= @Nay AND sc.TrangThai = N'Mở bán' THEN sc.ThoiGianBatDau END) AS ChieuGanNhat
        FROM dbo.SUAT_CHIEU sc
        JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
        WHERE pc.MaCumRap = @Rap AND sc.MaPhim = p.MaPhim AND sc.TrangThai <> N'Đã hủy'
    ) s
    WHERE (@Ma IS NULL OR p.MaPhim = @Ma)
      AND (k.MaPhim IS NOT NULL OR (p.DaLuuTru = 0 AND p.DangSuDung = 1))
      AND (@Tuoi IS NULL OR p.GioiHanTuoi = @Tuoi)
      AND (@Tim IS NULL OR CHARINDEX(@Tim, p.TenPhim) > 0 OR CHARINDEX(@Tim, p.TenGoc) > 0
           OR CHARINDEX(@Tim, CONCAT('PH', p.MaPhim)) > 0);

    DECLARE @TongChung INT = (SELECT COUNT(*) FROM #Phim WHERE daLuuTru = 0 AND dangSuDung = 1 AND trangThaiCongBo = 2);
    DECLARE @TongCu INT = (SELECT COUNT(*) FROM #Phim WHERE maDotTruoc IS NOT NULL OR tinhTrang IN (N'Đã kết thúc khai thác', N'Đã ngừng khai thác'));
    DECLARE @TongHienHanh INT = (SELECT COUNT(*) FROM #Phim
        WHERE phienBan IS NOT NULL AND tinhTrang NOT IN (N'Đã kết thúc khai thác', N'Đã ngừng khai thác'));
    IF @Ma IS NULL AND @Chung = 0 DELETE #Phim WHERE phienBan IS NULL;
    IF @Ma IS NULL AND @Chung = 1 DELETE #Phim WHERE daLuuTru = 1 OR dangSuDung = 0 OR trangThaiCongBo <> 2;
    IF @Ma IS NULL AND @Chung = 0 AND @LichSu = 1 DELETE #Phim WHERE maDotTruoc IS NULL AND tinhTrang NOT IN (N'Đã kết thúc khai thác', N'Đã ngừng khai thác');
    IF @Ma IS NULL AND @Chung = 0 AND @LichSu = 0 DELETE #Phim WHERE tinhTrang IN (N'Đã kết thúc khai thác', N'Đã ngừng khai thác');
    IF @TrangThai IS NOT NULL DELETE #Phim WHERE tinhTrang <> @TrangThai
        AND NOT (@TrangThai = N'Đề xuất kết thúc' AND deXuatKetThuc = 1)
        AND NOT (@LichSu = 1 AND maDotTruoc IS NOT NULL
                 AND tinhTrang NOT IN (N'Đã kết thúc khai thác', N'Đã ngừng khai thác')
                 AND @TrangThai = CASE WHEN ketThucThucTeTruoc IS NULL THEN N'Đã kết thúc khai thác' ELSE N'Đã ngừng khai thác' END);
    IF @Ma IS NOT NULL AND NOT EXISTS (SELECT 1 FROM #Phim)
    BEGIN
        SELECT 'KHONG_TIM_THAY', CAST(NULL AS NVARCHAR(MAX));
        RETURN;
    END;

    SELECT 'OK', (SELECT
        (SELECT COUNT(*) FROM #Phim) AS tong,
        @TongChung AS tongChung, @TongCu AS tongLichSu, @TongHienHanh AS tongHienHanh,
        JSON_QUERY(COALESCE((SELECT * FROM #Phim
            ORDER BY CASE WHEN @SapXep = 'uu-tien' AND ngayKhoiChieu >= CAST(@Nay AS DATE) THEN 0 ELSE 1 END,
                CASE WHEN @SapXep = 'uu-tien' AND ngayKhoiChieu >= CAST(@Nay AS DATE) THEN ngayKhoiChieu END,
                CASE WHEN @SapXep = 'uu-tien' THEN capNhatPhim END DESC,
                CASE WHEN @SapXep = 'uu-tien' AND phienBan IS NULL THEN 0 ELSE 1 END,
                CASE WHEN @SapXep = 'gan-nhat' THEN chieuGanNhat END DESC,
                CASE WHEN @SapXep = 'bat-dau' THEN batDau END DESC, tenPhim, maPhim
            OFFSET (@Trang - 1) * @CoTrang ROWS FETCH NEXT @CoTrang ROWS ONLY
            FOR JSON PATH), N'[]')) AS items,
        JSON_QUERY((SELECT TOP (20) sc.MaSuatChieu AS maSuatChieu, pc.TenPhong AS tenPhong,
                   pc.LoaiPhong AS loaiPhong, sc.ThoiGianBatDau AS thoiGianBatDau,
                   sc.ThoiGianKetThuc AS thoiGianKetThuc, sc.TrangThai AS trangThai
            FROM dbo.SUAT_CHIEU sc JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE sc.MaPhim = @Ma AND pc.MaCumRap = @Rap AND sc.TrangThai <> N'Đã hủy'
              AND sc.ThoiGianKetThuc > @Nay
            ORDER BY sc.ThoiGianBatDau, sc.MaSuatChieu FOR JSON PATH)) AS lich,
        JSON_QUERY((SELECT MaDot AS maDot, NgayBatDau AS batDau, NgayKetThucDuKien AS ketThuc,
                           KetThucThucTe AS ketThucThucTe, GhiChu AS ghiChu
            FROM dbo.DOT_KHAI_THAC_DA_KET_THUC WHERE MaCumRap = @Rap AND MaPhim = @Ma
            ORDER BY MaDot DESC FOR JSON PATH)) AS cacDot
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
            @Kq VARCHAR(32) = 'OK', @SuDung BIT, @DangKhaiThac BIT, @DaLuuTru BIT, @NgayCu DATE,
            @Cu BINARY(8), @SoSuat INT = 0, @KhoiChieu DATE, @CongBo BIT, @NgayCongBo DATETIME2(0);

    BEGIN TRY
        BEGIN TRANSACTION;
        IF rap.fn_QuanLyPhimTaiRap(@NhanVien, @Rap, @Nay) = 0
            SET @Kq = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            -- Same lock order as show creation: global film, then cinema assignment.
            SELECT @SuDung = DangSuDung, @DaLuuTru = DaLuuTru, @KhoiChieu = NgayKhoiChieu,
                   @CongBo = ChoPhepCongBo, @NgayCongBo = NgayCongBo
            FROM dbo.PHIM WITH (HOLDLOCK) WHERE MaPhim = @Ma;
            SELECT @Cu = PhienBan, @DangKhaiThac = DangKhaiThac, @NgayCu = NgayKetThucDuKien
            FROM dbo.PHIM_CUM_RAP WITH (UPDLOCK, HOLDLOCK)
            WHERE MaCumRap = @Rap AND MaPhim = @Ma;

            IF @SuDung IS NULL OR (@TacVu <> 'them' AND @Cu IS NULL)
                SET @Kq = 'KHONG_TIM_THAY';
            ELSE IF @TacVu = 'them' AND @Cu IS NOT NULL
                SET @Kq = 'DA_CO';
            ELSE IF @TacVu NOT IN ('them', 'kiem-tra') AND (@PhienBan IS NULL OR @Cu <> @PhienBan)
                SET @Kq = 'XUNG_DOT';
            ELSE IF @TacVu IN ('them', 'mo-lai', 'sua') AND (@DaLuuTru = 1 OR (@TacVu <> 'sua' AND @SuDung = 0))
                SET @Kq = 'PHIM_NGUNG_SU_DUNG';
            ELSE IF @TacVu IN ('them', 'mo-lai', 'sua') AND (@CongBo = 0 OR @NgayCongBo IS NULL OR @NgayCongBo > @Nay)
                SET @Kq = 'PHIM_CHUA_CONG_BO';
            ELSE IF (@TacVu = 'mo-lai' AND @DangKhaiThac = 1 AND (@NgayCu IS NULL OR @NgayCu >= CAST(@Nay AS DATE)))
                 OR (@TacVu IN ('sua', 'ngung') AND @DangKhaiThac = 0)
                SET @Kq = 'XUNG_DOT';
            ELSE IF @TacVu IN ('them', 'sua', 'mo-lai') AND (@BatDau IS NULL OR @KetThuc < @BatDau)
                SET @Kq = 'NGAY_KHONG_HOP_LE';
            ELSE IF @TacVu IN ('them', 'sua', 'mo-lai') AND @KhoiChieu > CAST(@Nay AS DATE)
                SET @Kq = 'CHUA_TOI_NGAY_KHOI_CHIEU';
            ELSE IF @TacVu IN ('them', 'sua', 'mo-lai') AND @BatDau < @KhoiChieu
                SET @Kq = 'TRUOC_NGAY_KHOI_CHIEU';
        END;

        IF @Kq = 'OK' AND @TacVu IN ('sua', 'ngung', 'kiem-tra', 'mo-lai')
        BEGIN
            SET @Nay = DATEADD(HOUR, 7, SYSUTCDATETIME());
            SELECT @SoSuat = COUNT(*) FROM dbo.SUAT_CHIEU sc
            JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
            WHERE pc.MaCumRap = @Rap AND sc.MaPhim = @Ma
              AND sc.TrangThai <> N'Đã hủy' AND sc.ThoiGianKetThuc > @Nay
              AND (@TacVu IN ('ngung', 'kiem-tra', 'mo-lai') OR CAST(sc.ThoiGianBatDau AS DATE) < @BatDau
                   OR CAST(sc.ThoiGianBatDau AS DATE) > @KetThuc);
            IF @SoSuat > 0 AND @TacVu <> 'kiem-tra' SET @Kq = 'CON_SUAT_CHIEU';
            IF @Kq = 'OK' AND @TacVu = 'sua' AND @NgayCu < CAST(@Nay AS DATE)
               AND NOT EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU sc JOIN dbo.PHONG_CHIEU pc ON pc.MaPhong = sc.MaPhong
                   WHERE pc.MaCumRap = @Rap AND sc.MaPhim = @Ma AND sc.TrangThai <> N'Đã hủy' AND sc.ThoiGianKetThuc > @Nay)
                SET @Kq = 'XUNG_DOT';
        END;

        IF @Kq = 'OK' AND @TacVu = 'them'
            INSERT dbo.PHIM_CUM_RAP (MaCumRap, MaPhim, NgayBatDauKhaiThac, NgayKetThucDuKien, DangKhaiThac, GhiChu)
            VALUES (@Rap, @Ma, @BatDau, @KetThuc, 1, @GhiChu);
        IF @Kq = 'OK' AND @TacVu = 'ngung'
            UPDATE dbo.PHIM_CUM_RAP SET DangKhaiThac = 0, KetThucThucTe = @Nay, NgayCapNhat = SYSUTCDATETIME()
            WHERE MaCumRap = @Rap AND MaPhim = @Ma;
        IF @Kq = 'OK' AND @TacVu = 'mo-lai'
            INSERT dbo.DOT_KHAI_THAC_DA_KET_THUC
                (MaCumRap, MaPhim, NgayBatDau, NgayKetThucDuKien, KetThucThucTe, GhiChu)
            SELECT MaCumRap, MaPhim, NgayBatDauKhaiThac, NgayKetThucDuKien, KetThucThucTe, GhiChu
            FROM dbo.PHIM_CUM_RAP WHERE MaCumRap = @Rap AND MaPhim = @Ma;
        IF @Kq = 'OK' AND @TacVu IN ('sua', 'mo-lai')
            UPDATE dbo.PHIM_CUM_RAP SET NgayBatDauKhaiThac = @BatDau, NgayKetThucDuKien = @KetThuc,
                   DangKhaiThac = 1, KetThucThucTe = NULL, GhiChu = @GhiChu, NgayCapNhat = SYSUTCDATETIME()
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

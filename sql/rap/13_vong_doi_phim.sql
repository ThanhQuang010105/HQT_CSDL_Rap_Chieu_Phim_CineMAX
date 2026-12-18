USE CineMaxDB;
GO
CREATE OR ALTER FUNCTION dbo.fn_AnhHuongLuuTruPhim(@MaPhim INT, @Nay DATETIME2(7))
RETURNS TABLE
AS RETURN
(
    SELECT s.SoSuat, s.ChieuGanNhat, k.SoCumRap
    FROM (
        SELECT COUNT(CASE WHEN ThoiGianKetThuc > @Nay THEN 1 END) AS SoSuat,
               MAX(CASE WHEN ThoiGianKetThuc <= @Nay AND TrangThai = N'Mở bán' THEN ThoiGianKetThuc END) AS ChieuGanNhat
        FROM dbo.SUAT_CHIEU
        WHERE MaPhim = @MaPhim AND TrangThai <> N'Đã hủy'
    ) s CROSS JOIN (
        SELECT COUNT(*) AS SoCumRap FROM dbo.PHIM_CUM_RAP
        WHERE MaPhim = @MaPhim AND DangKhaiThac = 1
          AND (NgayKetThucDuKien IS NULL OR NgayKetThucDuKien >= CAST(@Nay AS DATE))
    ) k
);
GO

CREATE OR ALTER PROCEDURE dbo.sp_DeXuatLuuTruPhim
    @Tim NVARCHAR(200), @Trang INT, @CoTrang INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Nay DATETIME2(7) = DATEADD(HOUR, 7, SYSUTCDATETIME());
    DECLARE @Nguong INT = COALESCE((SELECT TRY_CONVERT(INT, GiaTri) FROM dbo.THAM_SO_HE_THONG
                                  WHERE TenThamSo = 'SoNgayDeXuatLuuTruPhim' AND GiaTri BETWEEN 1 AND 3650), 60);
    SELECT p.MaPhim AS maPhim, p.TenPhim AS tenPhim, p.ObjectKey AS objectKey, p.PhienBan AS phienBan,
           a.ChieuGanNhat AS chieuGanNhat, DATEDIFF(DAY, a.ChieuGanNhat, @Nay) AS soNgay
    INTO #DeXuat
    FROM dbo.v_DanhMucPhimQuanTri p
    CROSS APPLY dbo.fn_AnhHuongLuuTruPhim(p.MaPhim, @Nay) a
    WHERE p.DaLuuTru = 0 AND (p.NgayKhoiChieu IS NULL OR p.NgayKhoiChieu <= CAST(@Nay AS DATE))
      AND a.SoSuat = 0 AND a.SoCumRap = 0
      AND a.ChieuGanNhat <= DATEADD(DAY, -@Nguong, @Nay)
      AND (@Tim = N'' OR CHARINDEX(@Tim, p.TenPhim) > 0 OR CHARINDEX(@Tim, p.TenGoc) > 0
           OR CHARINDEX(@Tim, CONCAT('PH',p.MaPhim)) > 0);

    SELECT (SELECT COUNT(*) FROM #DeXuat) AS tong, @Nguong AS nguong,
           JSON_QUERY((SELECT * FROM #DeXuat ORDER BY chieuGanNhat, maPhim
                OFFSET (@Trang - 1) * @CoTrang ROWS FETCH NEXT @CoTrang ROWS ONLY FOR JSON PATH)) AS items
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_DoiLuuTruPhim
    @Ma INT, @PhienBan BINARY(8), @NhanVien INT, @TacVu VARCHAR(12), @LyDo NVARCHAR(500),
    @Kq VARCHAR(32) OUTPUT, @SoSuat INT OUTPUT, @SoRap INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @Cu BINARY(8), @DaLuuTru BIT, @Nay DATETIME2(7);
    SELECT @Kq = 'OK', @SoSuat = 0, @SoRap = 0;
    BEGIN TRY
        BEGIN TRANSACTION;
        -- An exclusive film lock serializes this change with cinema assignment and scheduling.
        SELECT @Cu = PhienBan, @DaLuuTru = DaLuuTru
        FROM dbo.PHIM WITH (XLOCK, HOLDLOCK) WHERE MaPhim = @Ma;

        SET @Nay = DATEADD(HOUR, 7, SYSUTCDATETIME());
        IF @Cu IS NULL
            SET @Kq = 'KHONG_TIM_THAY';
        ELSE IF @PhienBan IS NULL OR @Cu <> @PhienBan OR @DaLuuTru <> IIF(@TacVu = 'khoi-phuc', 1, 0)
            SET @Kq = 'XUNG_DOT';
        ELSE IF @TacVu <> 'khoi-phuc'
        BEGIN
            SELECT @SoSuat = SoSuat, @SoRap = SoCumRap FROM dbo.fn_AnhHuongLuuTruPhim(@Ma, @Nay);
            IF @SoSuat > 0 OR @SoRap > 0 SET @Kq = 'CON_RANG_BUOC';
        END;

        IF @Kq = 'OK' AND @TacVu = 'luu-tru'
            UPDATE dbo.PHIM
            SET DaLuuTru = 1, NgayLuuTru = @Nay, NguoiLuuTru = @NhanVien, LyDoLuuTru = @LyDo,
                ChoPhepCongBo = 0, NgayCongBo = NULL, NgayCapNhat = @Nay
            WHERE MaPhim = @Ma;
        IF @Kq = 'OK' AND @TacVu = 'khoi-phuc'
            UPDATE dbo.PHIM
            SET DaLuuTru = 0, NgayLuuTru = NULL, NguoiLuuTru = NULL, LyDoLuuTru = NULL, NgayCapNhat = @Nay
            WHERE MaPhim = @Ma;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SET @Kq = 'THU_LAI';
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_XuLyLuuTruPhim
    @DanhSach NVARCHAR(MAX), @NhanVien INT, @TacVu VARCHAR(12), @LyDo NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Phim TABLE (Ma INT PRIMARY KEY, PhienBan BINARY(8));
    INSERT @Phim
    SELECT ma, CONVERT(BINARY(8), phienBan, 2)
    FROM OPENJSON(@DanhSach) WITH (ma INT, phienBan VARCHAR(16));
    DECLARE @KetQua TABLE (maPhim INT PRIMARY KEY, maKetQua VARCHAR(32), soSuat INT, soCumRap INT);
    DECLARE @Ma INT = (SELECT MIN(Ma) FROM @Phim), @PhienBan BINARY(8),
            @Kq VARCHAR(32), @SoSuat INT, @SoRap INT;
    WHILE @Ma IS NOT NULL
    BEGIN
        SELECT @PhienBan = PhienBan FROM @Phim WHERE Ma = @Ma;
        EXEC dbo.sp_DoiLuuTruPhim @Ma, @PhienBan, @NhanVien, @TacVu, @LyDo,
            @Kq OUTPUT, @SoSuat OUTPUT, @SoRap OUTPUT;
        INSERT @KetQua VALUES (@Ma, @Kq, @SoSuat, @SoRap);
        SELECT @Ma = MIN(Ma) FROM @Phim WHERE Ma > @Ma;
    END;
    SELECT (SELECT COUNT(*) FROM @KetQua WHERE maKetQua = 'OK') AS thanhCong,
           (SELECT COUNT(*) FROM @KetQua WHERE maKetQua <> 'OK') AS thatBai,
           JSON_QUERY((SELECT * FROM @KetQua ORDER BY maPhim FOR JSON PATH)) AS items
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO

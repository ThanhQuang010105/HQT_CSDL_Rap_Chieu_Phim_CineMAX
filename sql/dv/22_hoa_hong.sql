USE CineMaxDB;
GO

CREATE OR ALTER FUNCTION dv.fn_DoanhSoHoaHong(@MaCumRap INT, @TuNgay DATE, @DenNgay DATE)
RETURNS TABLE
AS RETURN (
    SELECT d.MaNhanVien, SUM(d.TongTien) AS DoanhSo
    FROM dbo.THANH_TOAN t
    JOIN dbo.HOA_DON h ON h.MaHoaDon = t.MaHoaDon AND h.TrangThai = N'Đã thanh toán'
    JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon = h.MaHoaDon
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien AND nv.MaCumRapQuanLy = @MaCumRap
    WHERE d.MaCumRap = @MaCumRap
      AND t.ThoiGianThanhToan >= @TuNgay AND t.ThoiGianThanhToan < @DenNgay
      AND t.TrangThai = N'Thành công' AND d.TrangThai IN (N'Đã thanh toán', N'Đã giao')
      AND d.TongTien > 0 AND d.TongTien <= t.SoTien
    GROUP BY d.MaNhanVien
);
GO

CREATE OR ALTER PROCEDURE dv.sp_TinhHoaHongThang
    @MaQuanLy INT,
    @MaCumRap INT,
    @Nam SMALLINT,
    @Thang TINYINT,
    @Chot BIT = 0,
    @TyLeDaXem DECIMAL(5,4) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @Nam IS NULL OR @Nam NOT BETWEEN 1900 AND 9998 OR @Thang IS NULL OR @Thang NOT BETWEEN 1 AND 12
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @TuNgay DATE = DATEFROMPARTS(@Nam, @Thang, 1), @DenNgay DATE,
            @LucNay DATETIME2(7), @TyLeHienTai DECIMAL(18,4), @MaKetQua VARCHAR(32) = 'OK';
    SET @DenNgay = DATEADD(MONTH, 1, @TuNgay);

    DECLARE @DoanhSo TABLE (MaNhanVien INT PRIMARY KEY, DoanhSo DECIMAL(18,2) NOT NULL);

    BEGIN TRY
        IF @Chot = 1
        BEGIN
            BEGIN TRANSACTION;
            DECLARE @Khoa INT, @TaiNguyen NVARCHAR(255) = CONCAT(N'HoaHong:', @MaCumRap, ':', CONVERT(CHAR(8), @TuNgay, 112));
            EXEC @Khoa = sys.sp_getapplock @Resource = @TaiNguyen, @LockMode = 'Exclusive',
                @LockOwner = 'Transaction', @LockTimeout = 5000;
            IF @Khoa < 0 SET @MaKetQua = 'THU_LAI';
        END;

        SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
        SELECT @TyLeHienTai = GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'TyLeHoaHong';

        IF @MaKetQua = 'OK'
            SET @MaKetQua = CASE
                WHEN NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay)) THEN 'KHONG_CO_QUYEN'
                WHEN @TuNgay > @LucNay THEN 'KY_HOA_HONG_TUONG_LAI'
                WHEN @Chot = 1 AND @DenNgay > @LucNay THEN 'KY_HOA_HONG_CHUA_KET_THUC'
                WHEN @TyLeHienTai IS NULL OR @TyLeHienTai NOT BETWEEN 0 AND 1 THEN 'TY_LE_HOA_HONG_KHONG_HOP_LE'
                WHEN @Chot = 1 AND (@TyLeDaXem IS NULL OR @TyLeDaXem <> @TyLeHienTai) THEN 'TY_LE_HOA_HONG_DA_DOI'
                ELSE 'OK' END;

        IF @MaKetQua <> 'OK'
        BEGIN
            IF @Chot = 1 ROLLBACK TRANSACTION;
            SELECT @MaKetQua AS MaKetQua;
            RETURN;
        END;

        -- Mỗi hóa đơn có tối đa một khoản thu thành công. Hoa hồng lấy tổng tiền đơn món
        -- và ghi nhận cho người lập đơn, kể cả khi người khác thu tiền hoặc giao.
        INSERT @DoanhSo (MaNhanVien, DoanhSo)
        SELECT MaNhanVien, DoanhSo FROM dv.fn_DoanhSoHoaHong(@MaCumRap, @TuNgay, @DenNgay);

        IF @Chot = 1
        BEGIN
            INSERT dbo.HOA_HONG (MaNhanVien, Thang, Nam, DoanhSo, TyLeHoaHong, TienHoaHong)
            SELECT ds.MaNhanVien, @Thang, @Nam, ds.DoanhSo, @TyLeHienTai, ROUND(ds.DoanhSo * @TyLeHienTai, 2)
            FROM @DoanhSo ds
            WHERE NOT EXISTS (
                SELECT 1 FROM dbo.HOA_HONG h WITH (UPDLOCK, HOLDLOCK)
                WHERE h.MaNhanVien = ds.MaNhanVien AND h.Thang = @Thang AND h.Nam = @Nam
            );
            COMMIT TRANSACTION;
        END;

        SELECT 'OK' AS MaKetQua, CAST(@TyLeHienTai AS DECIMAL(5,4)) AS TyLeHienTai,
               CONVERT(BIT, CASE WHEN @DenNgay <= @LucNay THEN 1 ELSE 0 END) AS KyDaKetThuc;

        SELECT nv.MaNhanVien, nv.HoTen, nv.TrangThai,
               COALESCE(h.DoanhSo, ds.DoanhSo) AS DoanhSo,
               COALESCE(h.TyLeHoaHong, @TyLeHienTai) AS TyLeHoaHong,
               COALESCE(h.TienHoaHong, ROUND(ds.DoanhSo * @TyLeHienTai, 2)) AS TienHoaHong,
               CONVERT(BIT, CASE WHEN h.MaHoaHong IS NOT NULL THEN 1 ELSE 0 END) AS DaChot
        FROM dbo.NHAN_VIEN nv
        LEFT JOIN @DoanhSo ds ON ds.MaNhanVien = nv.MaNhanVien
        LEFT JOIN dbo.HOA_HONG h ON h.MaNhanVien = nv.MaNhanVien AND h.Thang = @Thang AND h.Nam = @Nam
        WHERE nv.MaCumRapQuanLy = @MaCumRap
          AND (ds.MaNhanVien IS NOT NULL OR h.MaHoaHong IS NOT NULL)
        ORDER BY nv.HoTen, nv.MaNhanVien;
    END TRY
    BEGIN CATCH
        IF @Chot = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

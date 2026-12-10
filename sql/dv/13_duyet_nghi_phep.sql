USE CineMaxDB;
GO

-- QL3. Lọc theo nhân viên và trạng thái hoặc lấy chi tiết theo mã đơn.
CREATE OR ALTER PROCEDURE dv.sp_DocDonNghiPhep
    @MaQuanLy INT,
    @MaCumRap INT,
    @MaDonNghiPhep INT = NULL,
    @TuKhoa NVARCHAR(100) = NULL,
    @TrangThaiDuyet NVARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @MaDonNghiPhep IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM dbo.DON_NGHI_PHEP d
        JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien
        WHERE d.MaDonNghiPhep = @MaDonNghiPhep
          AND nv.MaCumRapQuanLy = @MaCumRap AND nv.LoaiNV <> N'Quản trị hệ thống'
    )
    BEGIN
        SELECT 'KHONG_TIM_THAY_DON' AS MaKetQua;
        RETURN;
    END;

    SET @TuKhoa = NULLIF(TRIM(@TuKhoa), N'');
    DECLARE @MaTimKiem INT = TRY_CONVERT(INT, CASE WHEN LEFT(@TuKhoa, 2) = N'NV' THEN SUBSTRING(@TuKhoa, 3, 100) ELSE @TuKhoa END);
    SELECT 'OK' AS MaKetQua;
    SELECT d.MaDonNghiPhep, d.MaNhanVien, nv.HoTen, nv.LoaiNV,
           d.NgayBatDau, d.NgayKetThuc, d.LyDo, d.TrangThaiDuyet,
           d.MaNguoiDuyet, ql.HoTen AS TenNguoiDuyet, d.NgayDuyet
    FROM dbo.DON_NGHI_PHEP d
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = d.MaNhanVien
    LEFT JOIN dbo.NHAN_VIEN ql ON ql.MaNhanVien = d.MaNguoiDuyet
    WHERE nv.MaCumRapQuanLy = @MaCumRap AND nv.LoaiNV <> N'Quản trị hệ thống'
      AND (@MaDonNghiPhep = d.MaDonNghiPhep OR (
            @MaDonNghiPhep IS NULL
            AND (@TrangThaiDuyet IS NULL OR d.TrangThaiDuyet = @TrangThaiDuyet)
            AND (@TuKhoa IS NULL OR d.MaNhanVien = @MaTimKiem OR CHARINDEX(@TuKhoa, nv.HoTen) > 0)
      ))
    ORDER BY CASE WHEN d.TrangThaiDuyet = N'Chờ duyệt' THEN 0 ELSE 1 END, d.NgayBatDau DESC, d.MaDonNghiPhep DESC;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_XuLyDonNghiPhep
    @MaQuanLy INT,
    @MaCumRap INT,
    @MaDonNghiPhep INT,
    @ChapNhan BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @MaDonNghiPhep IS NULL OR @MaDonNghiPhep <= 0 OR @ChapNhan IS NULL
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    DECLARE @MaNhanVien INT, @MaKetQua VARCHAR(32) = 'OK', @TrangThai NVARCHAR(20),
            @NgayBatDau DATE, @NgayKetThuc DATE, @MaNhanVienDaKhoa INT;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION XuLyDonNghiPhep;

        SELECT @MaNhanVien = MaNhanVien FROM dbo.DON_NGHI_PHEP WHERE MaDonNghiPhep = @MaDonNghiPhep;

        -- Cùng khóa hồ sơ với phân ca để hai giao tác không tạo lịch và duyệt nghỉ trùng nhau.
        SELECT @MaNhanVienDaKhoa = MaNhanVien
        FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
        WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap AND LoaiNV <> N'Quản trị hệ thống';

        IF @MaNhanVienDaKhoa IS NOT NULL
            SELECT @TrangThai = TrangThaiDuyet, @NgayBatDau = NgayBatDau, @NgayKetThuc = NgayKetThuc
            FROM dbo.DON_NGHI_PHEP WITH (UPDLOCK, ROWLOCK)
            WHERE MaDonNghiPhep = @MaDonNghiPhep AND MaNhanVien = @MaNhanVienDaKhoa;

        SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
        IF @TrangThai IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_DON';
        ELSE IF @MaNhanVien = @MaQuanLy
             OR NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThai <> N'Chờ duyệt'
            SET @MaKetQua = 'DON_DA_XU_LY';
        ELSE IF @ChapNhan = 1 AND EXISTS (
            SELECT 1 FROM dbo.PHAN_CONG_CA p
            JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
            CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
            WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai = N'Đã phân công'
              AND p.NgayLam <= @NgayKetThuc AND gio.KetThuc > @LucNay
              AND CONVERT(DATE, DATEADD(SECOND, -1, gio.KetThuc)) >= @NgayBatDau
        )
            SET @MaKetQua = 'CON_CA_TRONG_KY_NGHI';
        ELSE IF @ChapNhan = 1 AND EXISTS (
            SELECT 1 FROM dbo.DON_NGHI_PHEP
            WHERE MaNhanVien = @MaNhanVien AND TrangThaiDuyet = N'Đã duyệt'
              AND NgayBatDau <= @NgayKetThuc AND NgayKetThuc >= @NgayBatDau
        )
            SET @MaKetQua = 'TRUNG_KY_NGHI_PHEP';

        IF @MaKetQua = 'OK'
        BEGIN
            SET @TrangThai = CASE WHEN @ChapNhan = 1 THEN N'Đã duyệt' ELSE N'Từ chối' END;
            UPDATE dbo.DON_NGHI_PHEP
            SET TrangThaiDuyet = @TrangThai, MaNguoiDuyet = @MaQuanLy, NgayDuyet = @LucNay
            WHERE MaDonNghiPhep = @MaDonNghiPhep;
        END;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION XuLyDonNghiPhep;
        THROW;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua,
           CASE WHEN @MaKetQua = 'OK' THEN @MaDonNghiPhep END AS MaDonNghiPhep,
           @TrangThai AS TrangThaiDuyet,
           CASE WHEN @MaKetQua = 'OK' THEN CONVERT(DATETIME2(0), @LucNay) END AS NgayDuyet;
END;
GO

USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* Danh sach loai the + lan cap nhat gan nhat ---------- */
CREATE OR ALTER PROCEDURE quay.sp_LayDanhSachLoaiThe
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @HomNay DATE = CAST(quay.fn_BayGio() AS DATE);

    SELECT lt.MaLoaiThe, lt.TenLoaiThe, lt.TyLeGiam,
           (SELECT COUNT(*) FROM dbo.THE_UU_DAI t
            WHERE t.MaLoaiThe = lt.MaLoaiThe AND t.TrangThai = N'Còn hiệu lực'
              AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc) AS SoTheConHieuLuc,
           ls.ThoiGianCapNhat AS LanCapNhatCuoi, ls.HoTen AS NguoiCapNhatCuoi
    FROM dbo.LOAI_THE lt
    OUTER APPLY (
        SELECT TOP (1) l.ThoiGianCapNhat, nv.HoTen
        FROM dbo.LICH_SU_TY_LE_GIAM l JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = l.MaNhanVien
        WHERE l.MaLoaiThe = lt.MaLoaiThe
        ORDER BY l.ThoiGianCapNhat DESC, l.MaLichSu DESC
    ) ls
    ORDER BY lt.MaLoaiThe;
END;
GO

/* ---------- Cap nhat ty le giam ----------
   Tra 1 dong: MaKetQua, MaLoaiThe, TenLoaiThe, TyLeGiamCu, TyLeGiamMoi, MaLichSu, ThoiGianCapNhat.
   Ma ket qua: OK, KHONG_CO_QUYEN, TY_LE_KHONG_HOP_LE, KHONG_TIM_THAY, TY_LE_KHONG_DOI,
     TY_LE_DA_THAY_DOI. Loi khoa (1205/1222) nem len de API thu lai. */
CREATE OR ALTER PROCEDURE quay.sp_CapNhatTyLeGiam
    @MaLoaiThe INT,
    @TyLeGiamMoi DECIMAL(9,6),
    @MaNhanVien INT,
    @TyLeGiamCuDaXem DECIMAL(4,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @TenLoaiThe NVARCHAR(30) = NULL, @TyLeCu DECIMAL(4,2) = NULL,
            @MaLichSu INT = NULL, @LucNay DATETIME2(0) = quay.fn_BayGio();

    IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE LoaiNghiepVu = N'Quản lý'
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';
    ELSE IF @TyLeGiamMoi IS NULL OR @TyLeGiamMoi < 0.05 OR @TyLeGiamMoi > 0.20
            OR @TyLeGiamMoi <> ROUND(@TyLeGiamMoi, 2)
        SET @MaKetQua = 'TY_LE_KHONG_HOP_LE';

    IF @MaKetQua = 'OK'
    BEGIN
        BEGIN TRY
            BEGIN TRANSACTION;

            SELECT @TenLoaiThe = TenLoaiThe, @TyLeCu = TyLeGiam
            FROM dbo.LOAI_THE WITH (UPDLOCK, HOLDLOCK)
            WHERE MaLoaiThe = @MaLoaiThe;

            IF @TenLoaiThe IS NULL SET @MaKetQua = 'KHONG_TIM_THAY';
            ELSE IF @TyLeGiamCuDaXem IS NOT NULL AND @TyLeGiamCuDaXem <> @TyLeCu SET @MaKetQua = 'TY_LE_DA_THAY_DOI';
            ELSE IF @TyLeCu = CAST(@TyLeGiamMoi AS DECIMAL(4,2)) SET @MaKetQua = 'TY_LE_KHONG_DOI';
            ELSE
            BEGIN
                UPDATE dbo.LOAI_THE SET TyLeGiam = CAST(@TyLeGiamMoi AS DECIMAL(4,2)) WHERE MaLoaiThe = @MaLoaiThe;

                INSERT dbo.LICH_SU_TY_LE_GIAM (MaLoaiThe, MaNhanVien, TyLeGiamCu, TyLeGiamMoi, ThoiGianCapNhat)
                VALUES (@MaLoaiThe, @MaNhanVien, @TyLeCu, CAST(@TyLeGiamMoi AS DECIMAL(4,2)), @LucNay);
                SET @MaLichSu = CONVERT(INT, SCOPE_IDENTITY());
            END;

            IF @MaKetQua = 'OK' COMMIT TRANSACTION; ELSE ROLLBACK TRANSACTION;
        END TRY
        BEGIN CATCH
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            THROW;
        END CATCH;
    END;

    SELECT @MaKetQua AS MaKetQua, @MaLoaiThe AS MaLoaiThe, @TenLoaiThe AS TenLoaiThe,
           @TyLeCu AS TyLeGiamCu,
           CASE WHEN @MaKetQua = 'OK' THEN CAST(@TyLeGiamMoi AS DECIMAL(4,2)) END AS TyLeGiamMoi,
           @MaLichSu AS MaLichSu, CASE WHEN @MaKetQua = 'OK' THEN @LucNay END AS ThoiGianCapNhat;
END;
GO

/* ---------- Lich su cap nhat (moi nhat truoc) ---------- */
CREATE OR ALTER PROCEDURE quay.sp_LayLichSuTyLeGiam
    @MaLoaiThe INT = NULL,
    @TuNgay DATE = NULL,
    @DenNgay DATE = NULL,
    @SoDongToiDa INT = 200
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP (CASE WHEN @SoDongToiDa BETWEEN 1 AND 1000 THEN @SoDongToiDa ELSE 200 END)
           l.MaLichSu, l.ThoiGianCapNhat, l.MaLoaiThe, lt.TenLoaiThe, l.TyLeGiamCu, l.TyLeGiamMoi,
           l.MaNhanVien, nv.HoTen AS TenNguoiCapNhat, nv.LoaiNV, nv.ChucVu
    FROM dbo.LICH_SU_TY_LE_GIAM l
    JOIN dbo.LOAI_THE lt ON lt.MaLoaiThe = l.MaLoaiThe
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = l.MaNhanVien
    WHERE (@MaLoaiThe IS NULL OR l.MaLoaiThe = @MaLoaiThe)
      AND (@TuNgay IS NULL OR l.ThoiGianCapNhat >= CAST(@TuNgay AS DATETIME2(0)))
      AND (@DenNgay IS NULL OR l.ThoiGianCapNhat < DATEADD(DAY, 1, CAST(@DenNgay AS DATETIME2(0))))
    ORDER BY l.ThoiGianCapNhat DESC, l.MaLichSu DESC;
END;
GO


/* UNREPEATABLE READ - BAN LOI - T2: quan ly doi ty le giam (web, man Uu dai).
   Giong het ban goc trong sql/quay/05 va giong nhau o Loi, SuaLoi. Bam luu trong luc T1 dang cho 10 giay. */
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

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

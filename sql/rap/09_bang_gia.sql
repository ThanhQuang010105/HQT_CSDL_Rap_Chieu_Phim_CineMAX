/* =====================================================================
   CineMaxDB - Bang gia ve (schema rap - TV1). Nghiep vu AD2.
     rap.sp_DocBangGia     : moi dong gia.
     rap.sp_ThemBangGia    : them dong gia.
     rap.sp_KetThucBangGia : dat ngay ket thuc cho mot dong gia.
   Quyen: Quan tri he thong (khong gan cum rap, khong theo ca).
   Hai dong cung loai phong, khung gio, loai ngay khong duoc chong khoang ngay.
   Khong sua GiaVe cua dong cu: suat va ve da tao giu nguyen gia.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'rap') IS NULL
    EXEC(N'CREATE SCHEMA rap AUTHORIZATION dbo');
GO

CREATE OR ALTER FUNCTION rap.fn_LaQuanTri (@MaNhanVien INT)
RETURNS BIT
AS
BEGIN
    RETURN IIF(EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN
        WHERE MaNhanVien = @MaNhanVien AND LoaiNV = N'Quản trị hệ thống'
          AND TrangThai = N'Đang làm' AND TrangThaiTaiKhoan = N'Hoạt động'
    ), 1, 0);
END;
GO

/* ---------- 1. Doc bang gia: tap 1 MaKetQua, tap 2 cac dong ---------- */
CREATE OR ALTER PROCEDURE rap.sp_DocBangGia
    @MaNhanVien INT
AS
BEGIN
    SET NOCOUNT ON;

    IF rap.fn_LaQuanTri(@MaNhanVien) = 0
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;

    SELECT MaGia, LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung, NgayKetThuc
    FROM dbo.BANG_GIA
    ORDER BY LoaiPhong, KhungGio DESC, LoaiNgay DESC, NgayApDung DESC;
END;
GO

/* ---------- 2. Them dong gia ----------
   Ma ket qua: OK, KHONG_CO_QUYEN, DU_LIEU_KHONG_HOP_LE, TRUNG_KHOANG_NGAY, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_ThemBangGia
    @MaNhanVien INT,
    @LoaiPhong NVARCHAR(20),
    @KhungGio NVARCHAR(20),
    @LoaiNgay NVARCHAR(20),
    @GiaVe DECIMAL(18,2),
    @NgayApDung DATE,
    @NgayKetThuc DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @MaGia INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaQuanTri(@MaNhanVien) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @LoaiPhong IS NULL OR @LoaiPhong NOT IN (N'2D Standard', N'3D', N'IMAX', N'ScreenX')
             OR @KhungGio IS NULL OR @KhungGio NOT IN (N'Suất sớm', N'Suất tối')
             OR @LoaiNgay IS NULL OR @LoaiNgay NOT IN (N'Ngày thường', N'Cuối tuần', N'Lễ')
             OR @GiaVe IS NULL OR @GiaVe <= 0 OR @NgayApDung IS NULL OR @NgayKetThuc < @NgayApDung
            SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        -- Khoa khoang khoa den khi COMMIT: hai nguoi them cung luc khong lot duoc dong trung.
        ELSE IF EXISTS (
            SELECT 1 FROM dbo.BANG_GIA WITH (UPDLOCK, HOLDLOCK)
            WHERE LoaiPhong = @LoaiPhong AND KhungGio = @KhungGio AND LoaiNgay = @LoaiNgay
              AND NgayApDung <= COALESCE(@NgayKetThuc, '9999-12-31')
              AND COALESCE(NgayKetThuc, '9999-12-31') >= @NgayApDung
        )
            SET @MaKetQua = 'TRUNG_KHOANG_NGAY';

        IF @MaKetQua = 'OK'
        BEGIN
            INSERT INTO dbo.BANG_GIA (LoaiPhong, KhungGio, LoaiNgay, GiaVe, NgayApDung, NgayKetThuc)
            VALUES (@LoaiPhong, @KhungGio, @LoaiNgay, @GiaVe, @NgayApDung, @NgayKetThuc);
            SET @MaGia = SCOPE_IDENTITY();
            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SELECT @MaKetQua = 'THU_LAI', @MaGia = NULL;
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaGia AS MaGia;
END;
GO

/* ---------- 3. Ket thuc ap dung ----------
   Ngay ket thuc: tu hom qua tro di (de gia moi bat dau tu hom nay) va khong
   truoc ngay ap dung.
   Ma ket qua: OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_GIA, GIA_DA_KET_THUC,
     NGAY_KHONG_HOP_LE, TRUNG_KHOANG_NGAY, THU_LAI. */
CREATE OR ALTER PROCEDURE rap.sp_KetThucBangGia
    @MaNhanVien INT,
    @MaGia INT,
    @NgayKetThuc DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @LoaiPhong NVARCHAR(20), @KhungGio NVARCHAR(20), @LoaiNgay NVARCHAR(20), @ApDung DATE, @KetThucCu DATE;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF rap.fn_LaQuanTri(@MaNhanVien) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE
        BEGIN
            SELECT @LoaiPhong = LoaiPhong, @KhungGio = KhungGio, @LoaiNgay = LoaiNgay,
                   @ApDung = NgayApDung, @KetThucCu = NgayKetThuc
            FROM dbo.BANG_GIA WITH (UPDLOCK, HOLDLOCK)
            WHERE MaGia = @MaGia;

            IF @ApDung IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_GIA';
            ELSE IF @KetThucCu < @HomNay
                SET @MaKetQua = 'GIA_DA_KET_THUC';
            ELSE IF @NgayKetThuc IS NULL OR @NgayKetThuc < @ApDung OR @NgayKetThuc < DATEADD(DAY, -1, @HomNay)
                SET @MaKetQua = 'NGAY_KHONG_HOP_LE';
            -- Doi ngay ket thuc ra xa hon co the de len dong gia ke tiep.
            ELSE IF EXISTS (
                SELECT 1 FROM dbo.BANG_GIA WITH (UPDLOCK, HOLDLOCK)
                WHERE MaGia <> @MaGia AND LoaiPhong = @LoaiPhong AND KhungGio = @KhungGio AND LoaiNgay = @LoaiNgay
                  AND NgayApDung <= @NgayKetThuc AND COALESCE(NgayKetThuc, '9999-12-31') >= @ApDung
            )
                SET @MaKetQua = 'TRUNG_KHOANG_NGAY';
        END;

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE dbo.BANG_GIA SET NgayKetThuc = @NgayKetThuc WHERE MaGia = @MaGia;
            COMMIT TRANSACTION;
        END
        ELSE
            ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() NOT IN (1205, 1222) THROW;
        SET @MaKetQua = 'THU_LAI';
    END CATCH;

    SELECT @MaKetQua AS MaKetQua, @MaGia AS MaGia;
END;
GO

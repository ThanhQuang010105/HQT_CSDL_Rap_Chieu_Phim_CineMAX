/* =====================================================================
   CineMaxDB - Tham so he thong (bang THAM_SO_HE_THONG thuoc TV4).
     dv.sp_DocThamSo     : danh sach tham so va nguoi cap nhat gan nhat.
     dv.sp_CapNhatThamSo : doi gia tri mot tham so, chi Quan tri he thong.
   Các tham số do hệ thống định nghĩa. Quản trị chỉ cập nhật giá trị.
   Chay sau rap/09 (dung rap.fn_LaQuanTri).
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

INSERT dbo.THAM_SO_HE_THONG (TenThamSo, MaNhanVien, GiaTri, MoTa)
SELECT 'HeSoTangCa', admin.MaNhanVien, 1.5, N'Hệ số tính tiền tăng ca cho giờ thực làm vượt định mức lương tháng.'
FROM (
    SELECT TOP (1) MaNhanVien
    FROM dbo.NHAN_VIEN
    WHERE LoaiNV = N'Quản trị hệ thống'
    ORDER BY CASE WHEN TenDangNhap = 'admin' THEN 0 ELSE 1 END, MaNhanVien
) AS admin
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.THAM_SO_HE_THONG WITH (UPDLOCK, HOLDLOCK) WHERE TenThamSo = 'HeSoTangCa'
);
GO

CREATE OR ALTER PROCEDURE dv.sp_DocThamSo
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

    SELECT ts.TenThamSo, ts.MoTa, ts.GiaTri, ts.NgayCapNhat, nv.HoTen AS NguoiCapNhat
    FROM dbo.THAM_SO_HE_THONG ts
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = ts.MaNhanVien
    ORDER BY ts.TenThamSo;
END;
GO

/* Ma ket qua: OK, KHONG_CO_QUYEN, KHONG_TIM_THAY_THAM_SO,
   GIA_TRI_KHONG_HOP_LE (ngoai khoang, sai so le), GIO_MO_CUA_KHONG_HOP_LE, THU_LAI. */
CREATE OR ALTER PROCEDURE dv.sp_CapNhatThamSo
    @MaNhanVien INT,
    @TenThamSo VARCHAR(50),
    @GiaTri DECIMAL(28,10)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @NhoNhat DECIMAL(18,4), @LonNhat DECIMAL(18,4), @SoLe INT;

    -- Khoang hop le cua tung tham so: (nho nhat, lon nhat, so chu so le).
    SELECT @NhoNhat = k.NhoNhat, @LonNhat = k.LonNhat, @SoLe = k.SoLe
    FROM (VALUES
        ('ThoiGianGiuGhe',      1,      60, 0),
        ('PhutDonDep',          0,     120, 0),
        ('PhutDongBanTruocGio', 0,     120, 0),
        ('PhutKiemTraPhong',    0,     120, 0),
        ('VeToiDaMoiNgay',      1,      20, 0),
        ('SoGioHuySom',         0,      72, 0),
        ('TyLePhatHuySom',      0,       1, 4),
        ('TyLePhatHuyMuon',     0,       1, 4),
        ('TyLeHoaHong',         0,       1, 4),
        ('GioMoCua',            0,    1439, 0),
        ('GioDongCua',          1,    1440, 0),
        ('GioBatDauSuatToi',    0,    1439, 0),
        ('PhuThuGheVIP',        0, 1000000, 0),
        ('HeSoGheDoi',          1,       5, 4),
        ('HeSoTangCa',          1,       5, 4)
    ) AS k (Ten, NhoNhat, LonNhat, SoLe)
    WHERE k.Ten = @TenThamSo;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- Khoa ca bang (it dong) de gio mo va gio dong cua khong bi sua cheo nhau.
        DECLARE @SoDong INT = (SELECT COUNT(*) FROM dbo.THAM_SO_HE_THONG WITH (UPDLOCK, HOLDLOCK));

        IF rap.fn_LaQuanTri(@MaNhanVien) = 0
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF NOT EXISTS (SELECT 1 FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = @TenThamSo)
            SET @MaKetQua = 'KHONG_TIM_THAY_THAM_SO';
        ELSE IF @GiaTri IS NULL OR @NhoNhat IS NULL
             OR @GiaTri < @NhoNhat OR @GiaTri > @LonNhat OR ROUND(@GiaTri, @SoLe) <> @GiaTri
            SET @MaKetQua = 'GIA_TRI_KHONG_HOP_LE';
        ELSE IF (@TenThamSo = 'GioMoCua' AND @GiaTri >=
                    (SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioDongCua'))
             OR (@TenThamSo = 'GioDongCua' AND @GiaTri <=
                    (SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo = 'GioMoCua'))
            SET @MaKetQua = 'GIO_MO_CUA_KHONG_HOP_LE';

        IF @MaKetQua = 'OK'
        BEGIN
            UPDATE dbo.THAM_SO_HE_THONG
            SET GiaTri = @GiaTri, MaNhanVien = @MaNhanVien, NgayCapNhat = @LucNay
            WHERE TenThamSo = @TenThamSo;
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

    SELECT @MaKetQua AS MaKetQua;
END;
GO

USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE dv.sp_DocChamCong
    @MaQuanLy INT,
    @MaCumRap INT,
    @NgayLam DATE
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    IF @NgayLam IS NULL OR @NgayLam NOT BETWEEN '19000101' AND '99991230'
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;
    SELECT p.MaPhanCong, p.MaNhanVien, nv.HoTen, ca.TenCa, gio.BatDau, gio.KetThuc, p.TrangThai,
           cc.GioVaoThucTe, cc.GioRaThucTe, cc.SoPhutNghiThucTe,
           DATEDIFF_BIG(SECOND, cc.GioVaoThucTe, cc.GioRaThucTe)
               - CONVERT(BIGINT, cc.SoPhutNghiThucTe) * 60 AS SoGiayLamThucTe,
           ql.HoTen AS TenNguoiXacNhan, cc.ThoiGianXacNhan,
           CONVERT(BIT, CASE WHEN p.TrangThai <> N'Hủy' AND gio.KetThuc <= @LucNay
                                  AND cc.ThoiGianXacNhan IS NULL THEN 1 ELSE 0 END) AS CoTheXacNhan,
           ca.MaCa, ca.SoPhutNghi AS SoPhutNghiTheoLich
    FROM dbo.PHAN_CONG_CA p
    JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien
    JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
    CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
    LEFT JOIN dbo.CHAM_CONG cc ON cc.MaPhanCong = p.MaPhanCong
    LEFT JOIN dbo.NHAN_VIEN ql ON ql.MaNhanVien = cc.NguoiXacNhan
    WHERE p.MaCumRap = @MaCumRap AND p.NgayLam = @NgayLam
    ORDER BY gio.BatDau, nv.HoTen, p.MaPhanCong;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_XacNhanChamCong
    @MaQuanLy INT,
    @MaCumRap INT,
    @MaPhanCong INT,
    @GioVaoThucTe DATETIME2(0),
    @GioRaThucTe DATETIME2(0),
    @SoPhutNghiThucTe SMALLINT,
    @NgayLam DATE = NULL,
    @MaCa INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @MaKetQua VARCHAR(32) = 'OK', @TrangThai NVARCHAR(20),
                @BatDau DATETIME2(0), @KetThuc DATETIME2(0), @LucNay DATETIME2(7);

        -- Khóa phân công trước bản ghi chấm công để tuần tự hóa xác nhận cùng một ca.
        SELECT @TrangThai = p.TrangThai, @BatDau = gio.BatDau, @KetThuc = gio.KetThuc
        FROM dbo.PHAN_CONG_CA p WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
        CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE p.MaPhanCong = @MaPhanCong AND p.MaCumRap = @MaCumRap
          AND (@NgayLam IS NULL OR p.NgayLam = @NgayLam)
          AND (@MaCa IS NULL OR p.MaCa = @MaCa);

        SET @LucNay = CONVERT(DATETIME2(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
        IF NOT EXISTS (SELECT 1 FROM dv.fn_QuanLyNhanSuDangTruc(@MaQuanLy, @MaCumRap, @LucNay))
            SET @MaKetQua = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThai IS NULL
            SET @MaKetQua = 'KHONG_TIM_THAY_PHAN_CONG';
        ELSE IF @TrangThai = N'Hủy'
            SET @MaKetQua = 'PHAN_CONG_DA_HUY';
        ELSE IF @KetThuc > @LucNay
            SET @MaKetQua = 'CA_CHUA_KET_THUC';
        ELSE IF @GioVaoThucTe IS NULL OR @GioRaThucTe IS NULL OR @SoPhutNghiThucTe IS NULL
             OR @GioRaThucTe <= @GioVaoThucTe OR @GioRaThucTe > @LucNay
             OR @GioVaoThucTe >= @KetThuc OR @GioRaThucTe <= @BatDau
             OR @SoPhutNghiThucTe < 0
             OR CONVERT(BIGINT, @SoPhutNghiThucTe) * 60 >= DATEDIFF_BIG(SECOND, @GioVaoThucTe, @GioRaThucTe)
            SET @MaKetQua = 'GIO_CHAM_CONG_KHONG_HOP_LE';

        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @GioVaoDaLuu DATETIME2(0), @GioRaDaLuu DATETIME2(0),
                    @PhutNghiDaLuu SMALLINT, @DaXacNhan DATETIME2(0);
            SELECT @GioVaoDaLuu = GioVaoThucTe, @GioRaDaLuu = GioRaThucTe,
                   @PhutNghiDaLuu = SoPhutNghiThucTe, @DaXacNhan = ThoiGianXacNhan
            FROM dbo.CHAM_CONG WITH (UPDLOCK, HOLDLOCK)
            WHERE MaPhanCong = @MaPhanCong;

            IF @DaXacNhan IS NOT NULL
            BEGIN
                IF @GioVaoDaLuu <> @GioVaoThucTe OR @GioRaDaLuu <> @GioRaThucTe OR @PhutNghiDaLuu <> @SoPhutNghiThucTe
                    SET @MaKetQua = 'CA_DA_XAC_NHAN';
            END
            ELSE
            BEGIN
                IF @GioVaoDaLuu IS NULL
                    INSERT dbo.CHAM_CONG (MaPhanCong, GioVaoThucTe, GioRaThucTe, SoPhutNghiThucTe, NguoiXacNhan, ThoiGianXacNhan)
                    VALUES (@MaPhanCong, @GioVaoThucTe, @GioRaThucTe, @SoPhutNghiThucTe, @MaQuanLy, @LucNay);
                ELSE
                    UPDATE dbo.CHAM_CONG
                    SET GioVaoThucTe = @GioVaoThucTe, GioRaThucTe = @GioRaThucTe, SoPhutNghiThucTe = @SoPhutNghiThucTe,
                        NguoiXacNhan = @MaQuanLy, ThoiGianXacNhan = @LucNay
                    WHERE MaPhanCong = @MaPhanCong;

                UPDATE dbo.PHAN_CONG_CA SET TrangThai = N'Hoàn thành' WHERE MaPhanCong = @MaPhanCong;
            END;
        END;

        COMMIT TRANSACTION;
        SELECT @MaKetQua AS MaKetQua;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

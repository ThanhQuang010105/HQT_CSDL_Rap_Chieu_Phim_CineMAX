USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE dv.sp_CumRapCanLapLichTuanTiep
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @DauTuan DATE = DATEADD(DAY, 7, dv.fn_ThuHai(CONVERT(DATE,
        SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time')));
    SELECT DISTINCT n.MaCumRapQuanLy AS MaCumRap, @DauTuan AS DauTuan
    FROM dbo.NHAN_VIEN n
    WHERE n.MaCumRapQuanLy IS NOT NULL AND n.TrangThai = N'Đang làm'
      AND n.TrangThaiTaiKhoan <> N'Khóa'
      AND EXISTS (SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI WHERE MaNhanVien = n.MaNhanVien)
      AND NOT EXISTS (SELECT 1 FROM dbo.LICH_TUAN_TU_DONG l
                      WHERE l.MaCumRap = n.MaCumRapQuanLy AND l.DauTuan = @DauTuan)
    ORDER BY MaCumRap;
END;
GO

CREATE OR ALTER PROCEDURE dv.sp_TuLapLichTuan
    @MaCumRap INT,
    @DauTuan DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
    IF @DauTuan IS NULL OR @DauTuan <= CONVERT(DATE, @LucNay)
       OR @DauTuan > '99991213' OR @DauTuan <> dv.fn_ThuHai(@DauTuan)
        RETURN;

    DECLARE @TuMoGiaoTac BIT = IIF(@@TRANCOUNT = 0, 1, 0);
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION TuLapLichTuan;

        DECLARE @Khoa INT, @TaiNguyen NVARCHAR(255) = CONCAT(N'PhanCongTuan:', @MaCumRap, N':', CONVERT(CHAR(8), @DauTuan, 112));
        EXEC @Khoa = sys.sp_getapplock @Resource = @TaiNguyen, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 5000;
        IF @Khoa < 0 OR EXISTS (SELECT 1 FROM dbo.LICH_TUAN_TU_DONG WHERE MaCumRap = @MaCumRap AND DauTuan = @DauTuan)
        BEGIN
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            RETURN;
        END;

        -- Dùng cùng thứ tự khóa hồ sơ với phân ca thủ công và duyệt nghỉ.
        DECLARE @NhanSu TABLE (MaNhanVien INT PRIMARY KEY);
        INSERT @NhanSu SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE MaCumRapQuanLy = @MaCumRap;
        DECLARE @Nguoi INT = (SELECT MIN(MaNhanVien) FROM @NhanSu), @DaKhoa INT;
        WHILE @Nguoi IS NOT NULL
        BEGIN
            SELECT @DaKhoa = MaNhanVien FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK) WHERE MaNhanVien = @Nguoi;
            SELECT @Nguoi = MIN(MaNhanVien) FROM @NhanSu WHERE MaNhanVien > @Nguoi;
        END;

        DECLARE @UngVien TABLE (
            MaNhanVien INT NOT NULL, MaViTri VARCHAR(20) NOT NULL, UuTien BIT NOT NULL,
            PRIMARY KEY (MaViTri, MaNhanVien)
        );
        INSERT @UngVien
        SELECT nv.MaNhanVien, vt.MaViTri, IIF(vt.MaViTri = CASE nv.LoaiNV
            WHEN N'Bán vé' THEN 'BOX_OFFICE' WHEN N'Dịch vụ' THEN 'CONCESSION' WHEN N'Soát vé' THEN 'FLOOR'
            WHEN N'Kỹ thuật' THEN 'TECHNICAL' WHEN N'Quản lý' THEN 'MANAGER' END, 1, 0)
        FROM @NhanSu n
        JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = n.MaNhanVien
        CROSS APPLY dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) vt
        JOIN dbo.NHAN_VIEN_VI_TRI x ON x.MaNhanVien = n.MaNhanVien AND x.MaViTri = vt.MaViTri
        WHERE nv.MaCumRapQuanLy = @MaCumRap AND nv.TrangThai = N'Đang làm' AND nv.TrangThaiTaiKhoan <> N'Khóa';

        IF NOT EXISTS (SELECT 1 FROM @UngVien)
        BEGIN
            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
            RETURN;
        END;

        DECLARE @O TABLE (
            NgayLam DATE, MaCa INT, ThuTu INT, BatDau DATETIME2(0), KetThuc DATETIME2(0),
            NghiTuPhut SMALLINT, SoPhutNghi SMALLINT, PRIMARY KEY (NgayLam, MaCa)
        );
        -- Ca cao điểm được lập từ thứ Sáu đến Chủ Nhật. Mọi ô đã có dữ liệu đều do quản lý tự điều chỉnh.
        INSERT @O
        SELECT ngay.NgayLam, ca.MaCa, ca.ThuTu, gio.BatDau, gio.KetThuc, ca.NghiTuPhut, ca.SoPhutNghi
        FROM (VALUES (0),(1),(2),(3),(4),(5),(6)) d(Thu)
        CROSS JOIN dv.v_CaPhanCongCoDinh ca
        CROSS APPLY (VALUES (DATEADD(DAY, d.Thu, @DauTuan))) ngay(NgayLam)
        CROSS APPLY dv.fn_KhungGioPhanCa(ngay.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
        WHERE (ca.ThuTu <> 4 OR d.Thu >= 4)
          AND NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA p
                          WHERE p.MaCumRap = @MaCumRap AND p.MaCa = ca.MaCa AND p.NgayLam = ngay.NgayLam);

        DECLARE @MucTieu TABLE (
            NgayLam DATE, MaCa INT, MaViTri VARCHAR(20), SoNguoi INT, DaXep INT DEFAULT 0, ThuTuViTri INT,
            PRIMARY KEY (NgayLam, MaCa, MaViTri)
        );
        INSERT @MucTieu (NgayLam, MaCa, MaViTri, SoNguoi, ThuTuViTri)
        SELECT o.NgayLam, o.MaCa, m.MaViTri, m.SoNguoiDeXuat, m.ThuTu
        FROM @O o CROSS APPLY dv.fn_DinhMucNhanSuCa(@MaCumRap, o.BatDau, o.KetThuc) m
        UNION ALL
        SELECT NgayLam, MaCa, 'MANAGER', 1, 0 FROM @O WHERE ThuTu <> 4;

        DECLARE @Ngay DATE, @MaCa INT, @ViTri VARCHAR(20), @BatDau DATETIME2(0), @KetThuc DATETIME2(0),
                @NghiTu SMALLINT, @PhutNghi SMALLINT;
        WHILE EXISTS (SELECT 1 FROM @MucTieu)
        BEGIN
            SELECT TOP (1) @Ngay = m.NgayLam, @MaCa = m.MaCa, @ViTri = m.MaViTri,
                   @BatDau = o.BatDau, @KetThuc = o.KetThuc, @NghiTu = o.NghiTuPhut, @PhutNghi = o.SoPhutNghi
            FROM @MucTieu m JOIN @O o ON o.NgayLam = m.NgayLam AND o.MaCa = m.MaCa
            -- Phủ mỗi vị trí một lượt trước khi tăng quân số. Ưu tiên ngày cuối tuần có nhu cầu cao.
            ORDER BY m.DaXep, IIF(DATEDIFF(DAY, @DauTuan, m.NgayLam) >= 4, 0, 1), m.NgayLam,
                     CASE o.ThuTu WHEN 1 THEN 1 WHEN 4 THEN 2 WHEN 3 THEN 3 ELSE 4 END, m.ThuTuViTri;

            SET @Nguoi = NULL;
            SELECT TOP (1) @Nguoi = u.MaNhanVien
            FROM @UngVien u
            CROSS APPLY dv.fn_KiemTraQuyTacCa(u.MaNhanVien, @Ngay, @MaCa, @MaCumRap, @BatDau, @KetThuc, @NghiTu, @PhutNghi) q
            OUTER APPLY dv.fn_XungDotPhanCa(u.MaNhanVien, @Ngay, @MaCa, @MaCumRap, @BatDau, @KetThuc) x
            OUTER APPLY (
                SELECT COUNT(*) AS SoCa
                FROM dbo.PHAN_CONG_CA p
                WHERE p.MaNhanVien = u.MaNhanVien AND p.TrangThai <> N'Hủy'
                  AND p.NgayLam >= @DauTuan AND p.NgayLam < DATEADD(DAY, 7, @DauTuan)
            ) lich
            WHERE u.MaViTri = @ViTri AND q.MaLyDo IS NULL AND x.MaLyDo IS NULL
              AND NOT EXISTS (SELECT 1 FROM dbo.PHAN_CONG_CA p
                              WHERE p.MaNhanVien = u.MaNhanVien AND p.MaCa = @MaCa AND p.NgayLam = @Ngay)
            ORDER BY lich.SoCa, u.UuTien DESC, u.MaNhanVien;

            IF @Nguoi IS NOT NULL
            BEGIN
                INSERT dbo.PHAN_CONG_CA (MaNhanVien, MaCumRap, MaCa, NgayLam, NgayPhanCong, MaViTri)
                VALUES (@Nguoi, @MaCumRap, @MaCa, @Ngay, @LucNay, @ViTri);
                UPDATE @MucTieu SET DaXep = DaXep + 1 WHERE NgayLam = @Ngay AND MaCa = @MaCa AND MaViTri = @ViTri;
            END;
            DELETE @MucTieu WHERE NgayLam = @Ngay AND MaCa = @MaCa AND MaViTri = @ViTri
              AND (@Nguoi IS NULL OR DaXep >= SoNguoi);
        END;

        INSERT dbo.LICH_TUAN_TU_DONG (MaCumRap, DauTuan, LucLap) VALUES (@MaCumRap, @DauTuan, @LucNay);
        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION TuLapLichTuan;
        THROW;
    END CATCH;
END;
GO

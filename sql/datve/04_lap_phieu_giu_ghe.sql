/* =====================================================================
   CineMaxDB - Giao tac 1: Lap phieu dat ve & Giu ghe (TV2 - PA2)
   Phu trach: TV2 (schema datve), dung chung cho kenh Online (TV2) va Quay (TV3).
   Chay SAU 01_taoCSDL.sql, rap/01_giu_ghe.sql, datve/02_tra_cuu_dat_ve.sql
   va datve/03_khach_vang_lai_va_han_muc.sql.

   Quy uoc PA2 (doc tu dbo.THAM_SO_HE_THONG):
     - Ghe Thuong: GiaVe
     - Ghe VIP:    GiaVe + PhuThuGheVIP (mac dinh +20.000)
     - Ghe Doi:    ROUND(GiaVe * HeSoGheDoi, 0) (mac dinh x2; tinh 1 ve)
   Han thanh toan thong nhat cho ca Online va Quay:
     - min(ThoiGianDat + ThoiGianGiuGhe, ThoiGianHetHanDangKy)
   Ho tro giao tac long nhau (khi TV3 goi trong giao tac ban ve tai quay):
     - Dung @TuMoGiaoTac + SAVE TRANSACTION de khong lam hong giao tac ngoai.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SCHEMA_ID(N'datve') IS NULL
    EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

IF TYPE_ID(N'datve.DanhSachGheDat') IS NULL
    EXEC(N'CREATE TYPE datve.DanhSachGheDat AS TABLE (
        MaGhe INT NOT NULL PRIMARY KEY
    );');
GO

CREATE OR ALTER PROCEDURE datve.sp_TaoPhieuDat
    @KenhDat NVARCHAR(10) = N'Online',
    @MaKhachHang INT = NULL,
    @MaNhanVien INT = NULL,
    @MaSuatChieu INT,
    @MaThe INT = NULL,
    @DanhSachGhe datve.DanhSachGheDat READONLY,
    @HoTenKhachVangLai NVARCHAR(100) = NULL,
    @DienThoaiKhachVangLai VARCHAR(20) = NULL,
    @EmailKhachVangLai VARCHAR(100) = NULL,
    @MaBiMatPhienHash VARBINARY(32) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0), @HomNay DATE;
    DECLARE @SoGheChon INT = (SELECT COUNT(*) FROM @DanhSachGhe);

    -- 1. Kiem tra dau vao nhanh truoc khi mo giao tac
    IF @KenhDat IS NULL OR @KenhDat NOT IN (N'Online', N'Quầy')
       OR @MaSuatChieu IS NULL OR @MaSuatChieu <= 0
       OR @SoGheChon = 0
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
               CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
        RETURN;
    END;

    DECLARE @HoTenClean NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@HoTenKhachVangLai)), N'');
    DECLARE @DienThoaiClean VARCHAR(20) = NULLIF(LTRIM(RTRIM(@DienThoaiKhachVangLai)), '');
    DECLARE @EmailClean VARCHAR(100) = NULLIF(LTRIM(RTRIM(@EmailKhachVangLai)), '');
    DECLARE @CoThongTinVangLai BIT = CASE
        WHEN @HoTenClean IS NOT NULL OR @DienThoaiClean IS NOT NULL OR @EmailClean IS NOT NULL THEN 1
        ELSE 0
    END;

    IF @KenhDat = N'Online'
    BEGIN
        IF @MaNhanVien IS NOT NULL
        BEGIN
            SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                   CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
            RETURN;
        END;

        -- Cho phep khach vang lai giu ghe ngay tai Buoc 1 voi MaKhachHang = NULL (khi chua gui thong tin),
        -- sau do bo sung thong tin nguoi nhan ve tai Buoc 3 qua datve.sp_CapNhatKhachVangLaiPhieuDat.
        IF @MaKhachHang IS NULL AND @CoThongTinVangLai = 1
           AND (@HoTenClean IS NULL
                OR @DienThoaiClean IS NULL
                OR LEN(@DienThoaiClean) <> 10
                OR @DienThoaiClean NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
                OR (@EmailClean IS NOT NULL AND (@EmailClean LIKE '% %' OR @EmailClean NOT LIKE '_%@_%._%')))
        BEGIN
            SELECT 'THONG_TIN_KHACH_KHONG_HOP_LE' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                   CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
            RETURN;
        END;
    END
    ELSE -- Kenh Quay
    BEGIN
        IF @MaNhanVien IS NULL OR NOT EXISTS (
            SELECT 1 FROM dbo.NHAN_VIEN
            WHERE MaNhanVien = @MaNhanVien AND TrangThai = N'Đang làm'
        )
        BEGIN
            SELECT 'KHONG_CO_QUYEN' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                   CAST(NULL AS INT) AS SoVeDaDatHomNay, CAST(NULL AS INT) AS VeToiDaMoiNgay;
            RETURN;
        END;
    END;

    DECLARE @MaKetQua VARCHAR(32) = 'OK';
    DECLARE @GheTrung NVARCHAR(500) = NULL;
    DECLARE @SoVeDaDatHomNay INT = NULL;
    DECLARE @VeToiDaMoiNgay INT = 6;
    DECLARE @MaDatVe INT = NULL;
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    -- Giai phong truoc cac phieu da het han cua suat chieu nay trong giao tac doc lap
    -- de ke ca luot dat moi that bai (vd. vuot han muc), ghe het han van duoc tra ve Trong (0).
    BEGIN TRY
        IF @TuMoGiaoTac = 1
        BEGIN
            EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = @MaSuatChieu, @MaDatVe = NULL, @TraVeResultSet = 0;
            BEGIN TRANSACTION;
        END
        ELSE
        BEGIN
            SAVE TRANSACTION sp_TaoPhieuDat_Save;
            EXEC datve.sp_DonDepGiuChoHetHan @MaSuatChieu = @MaSuatChieu, @MaDatVe = NULL, @TraVeResultSet = 0;
        END;

        -- Doc tham so he thong trong giao tac (HOLDLOCK) de gia & han muc nhat quan suot phien.
        DECLARE @ThoiGianGiuGhe INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'ThoiGianGiuGhe'), 10);
        DECLARE @PhutDongBan INT = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'PhutDongBanTruocGio'), 15);
        SET @VeToiDaMoiNgay = COALESCE((SELECT CAST(GiaTri AS INT) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'VeToiDaMoiNgay'), 6);
        DECLARE @PhuThuGheVIP DECIMAL(18,2) = COALESCE((SELECT CAST(GiaTri AS DECIMAL(18,2)) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'PhuThuGheVIP'), 20000);
        DECLARE @HeSoGheDoi DECIMAL(18,4) = COALESCE((SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo = 'HeSoGheDoi'), 2);

        IF @KenhDat = N'Online' AND @SoGheChon > @VeToiDaMoiNgay
        BEGIN
            SET @MaKetQua = 'VUOT_HAN_MUC_VE';
        END;

        -- 2. Xac dinh & khoa dong khach hang (chong Phantom Read cho han muc 6 ve/ngay)
        IF @MaKetQua = 'OK' AND @MaKhachHang IS NOT NULL
        BEGIN
            DECLARE @TrangThaiTK NVARCHAR(20) = NULL;
            SELECT @TrangThaiTK = TrangThaiTaiKhoan
            FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK)
            WHERE MaKhachHang = @MaKhachHang;

            IF @TrangThaiTK IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_KHACH_HANG';
            ELSE IF @TrangThaiTK <> N'Hoạt động'
                SET @MaKetQua = 'TAI_KHOAN_BI_KHOA';
        END
        ELSE IF @MaKetQua = 'OK' AND @KenhDat = N'Online' AND @CoThongTinVangLai = 1
        BEGIN
            EXEC datve.sp_XacDinhHoacTaoKhachVangLai
                @HoTenClean = @HoTenClean,
                @DienThoaiClean = @DienThoaiClean,
                @EmailClean = @EmailClean,
                @MaKhachHang = @MaKhachHang OUTPUT,
                @MaKetQua = @MaKetQua OUTPUT;
        END;

        -- 3. Kiem tra suat chieu & tinh han thanh toan thong nhat (HOLDLOCK giu gia & trang thai suat on dinh)
        DECLARE @TrangThaiSuat NVARCHAR(20), @TrangThaiPhong NVARCHAR(20);
        DECLARE @ThoiGianBatDau DATETIME2(0), @ThoiGianHetHanDangKy DATETIME2(0), @GiaVeCoBan DECIMAL(18,2);
        DECLARE @MocDongBan DATETIME2(0), @HanThanhToan DATETIME2(0);

        IF @MaKetQua = 'OK'
        BEGIN
            SELECT @TrangThaiSuat = sc.TrangThai,
                   @TrangThaiPhong = pc.TrangThai,
                   @ThoiGianBatDau = sc.ThoiGianBatDau,
                   @ThoiGianHetHanDangKy = sc.ThoiGianHetHanDangKy,
                   @GiaVeCoBan = bg.GiaVe
            FROM dbo.SUAT_CHIEU sc WITH (HOLDLOCK)
            JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
            JOIN dbo.BANG_GIA bg WITH (HOLDLOCK) ON bg.MaGia = sc.MaGia
            WHERE sc.MaSuatChieu = @MaSuatChieu;

            -- Lấy giờ sau khi chờ khóa khách và suất. Ngày hiện tại chỉ dùng cho thẻ ưu đãi.
            SET @LucNay = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
            SET @HomNay = CONVERT(DATE, @LucNay);

            IF @TrangThaiSuat IS NULL
                SET @MaKetQua = 'KHONG_TIM_THAY_SUAT';
            ELSE IF @TrangThaiSuat <> N'Mở bán'
                SET @MaKetQua = 'SUAT_DA_HUY';
            ELSE IF @TrangThaiPhong = N'Bảo trì'
                SET @MaKetQua = 'PHONG_BAO_TRI';
            ELSE
            BEGIN
                SET @MocDongBan = CASE
                    WHEN @ThoiGianHetHanDangKy < DATEADD(MINUTE, -@PhutDongBan, @ThoiGianBatDau)
                        THEN @ThoiGianHetHanDangKy
                    ELSE DATEADD(MINUTE, -@PhutDongBan, @ThoiGianBatDau)
                END;

                IF @LucNay >= @MocDongBan
                    SET @MaKetQua = 'SUAT_DA_DONG_BAN';
                ELSE
                BEGIN
                    DECLARE @HanTheoGiuGhe DATETIME2(0) = DATEADD(MINUTE, @ThoiGianGiuGhe, @LucNay);
                    SET @HanThanhToan = CASE WHEN @HanTheoGiuGhe < @MocDongBan THEN @HanTheoGiuGhe ELSE @MocDongBan END;
                END;
            END;
        END;

        -- 4. Cộng vé Online của mọi suất cùng ngày chiếu, kể cả khi đặt vào ngày khác.
        IF @MaKetQua = 'OK' AND @KenhDat = N'Online' AND @MaKhachHang IS NOT NULL
        BEGIN
            DECLARE @NgayChieu DATE = CONVERT(DATE, @ThoiGianBatDau);
            EXEC datve.sp_DemVeHopLeTrongNgay
                @MaKhachHang = @MaKhachHang,
                @NgayChieu = @NgayChieu,
                @LucNay = @LucNay,
                @BoQuaMaDatVe = NULL,
                @SoVeDaDatHomNay = @SoVeDaDatHomNay OUTPUT;

            IF @SoVeDaDatHomNay + @SoGheChon > @VeToiDaMoiNgay
                SET @MaKetQua = 'VUOT_HAN_MUC_VE';
        END;

        -- 5. Kiem tra the uu dai (neu co) - uu dai chi ap dung cho ve (HOLDLOCK tranh doi ty le giam giua giao tac)
        DECLARE @TyLeGiam DECIMAL(4,2) = 0;
        IF @MaKetQua = 'OK' AND @MaThe IS NOT NULL
        BEGIN
            IF @MaKhachHang IS NULL
                SET @MaKetQua = 'THE_UU_DAI_KHONG_HOP_LE';
            ELSE
            BEGIN
                SELECT @TyLeGiam = lt.TyLeGiam
                FROM dbo.THE_UU_DAI t WITH (HOLDLOCK)
                JOIN dbo.LOAI_THE lt WITH (HOLDLOCK) ON lt.MaLoaiThe = t.MaLoaiThe
                WHERE t.MaThe = @MaThe
                  AND t.MaKhachHang = @MaKhachHang
                  AND t.TrangThai = N'Còn hiệu lực'
                  AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc;

                IF @@ROWCOUNT = 0
                    SET @MaKetQua = 'THE_UU_DAI_KHONG_HOP_LE';
            END;
        END;

        -- 6. Goi hop dong rap.sp_GiuGhe (TV1) de khoa & giu toan bo ghe trong cung giao tac
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @GheCanGiu rap.DanhSachGheGiu;
            INSERT INTO @GheCanGiu (MaGhe) SELECT MaGhe FROM @DanhSachGhe;

            EXEC rap.sp_GiuGhe
                @MaSuatChieu = @MaSuatChieu,
                @DanhSachGhe = @GheCanGiu,
                @MaKetQua = @MaKetQua OUTPUT,
                @DanhSachGheTrung = @GheTrung OUTPUT,
                @TraVeResultSet = 0;
        END;

        -- 7. Tinh gia tung ve theo PA2 + TienThucTra, tao HOA_DON -> DAT_VE -> VE
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @VeTinhTien TABLE (
                MaGhe INT NOT NULL PRIMARY KEY,
                GiaVeApDung DECIMAL(18,2) NOT NULL,
                TienGiam DECIMAL(18,2) NOT NULL,
                TienThucTra DECIMAL(18,2) NOT NULL
            );

            INSERT INTO @VeTinhTien (MaGhe, GiaVeApDung, TienGiam, TienThucTra)
            SELECT g.MaGhe,
                   gia.GiaGoc,
                   ROUND(gia.GiaGoc * @TyLeGiam, 0),
                   gia.GiaGoc - ROUND(gia.GiaGoc * @TyLeGiam, 0)
            FROM @DanhSachGhe d
            JOIN dbo.GHE g ON g.MaGhe = d.MaGhe
            CROSS APPLY (VALUES (
                CAST(CASE g.LoaiGhe
                    WHEN N'VIP' THEN @GiaVeCoBan + @PhuThuGheVIP
                    WHEN N'Đôi' THEN ROUND(@GiaVeCoBan * @HeSoGheDoi, 0)
                    ELSE @GiaVeCoBan
                END AS DECIMAL(18,2))
            )) gia(GiaGoc);

            DECLARE @TongTienGoc DECIMAL(18,2), @TongGiam DECIMAL(18,2), @TongThanhToan DECIMAL(18,2);
            SELECT @TongTienGoc = TRY_CONVERT(DECIMAL(18,2), SUM(GiaVeApDung)),
                   @TongGiam = TRY_CONVERT(DECIMAL(18,2), SUM(TienGiam)),
                   @TongThanhToan = TRY_CONVERT(DECIMAL(18,2), SUM(TienThucTra))
            FROM @VeTinhTien;

            IF @TongTienGoc IS NULL OR @TongGiam IS NULL OR @TongThanhToan IS NULL
                SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
            ELSE
            BEGIN
                INSERT INTO dbo.HOA_DON (MaThe, TongTienGoc, TongGiam, TongThanhToan, NgayLap, NgayXuat, TrangThai)
                VALUES (@MaThe, @TongTienGoc, @TongGiam, @TongThanhToan, @LucNay, NULL, N'Chờ thanh toán');
                DECLARE @MaHoaDon INT = CONVERT(INT, SCOPE_IDENTITY());

                INSERT INTO dbo.DAT_VE (MaKhachHang, MaNhanVien, MaHoaDon, ThoiGianDat, KenhDat, TrangThai, ThoiGianHetHan)
                VALUES (@MaKhachHang, @MaNhanVien, @MaHoaDon, @LucNay, @KenhDat, N'Đang giữ chỗ', @HanThanhToan);
                SET @MaDatVe = CONVERT(INT, SCOPE_IDENTITY());

                INSERT INTO dbo.VE (MaDatVe, MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, TrangThai, ThoiGianXuat)
                SELECT @MaDatVe, @MaSuatChieu, MaGhe, GiaVeApDung, TienThucTra, N'Chưa xuất', NULL
                FROM @VeTinhTien
                ORDER BY MaGhe ASC;

                IF @KenhDat = N'Online' AND @MaBiMatPhienHash IS NOT NULL AND DATALENGTH(@MaBiMatPhienHash) = 32
                BEGIN
                    INSERT INTO datve.PHIEN_PHIEU_VANG_LAI (MaDatVe, MaBiMatHash)
                    VALUES (@MaDatVe, @MaBiMatPhienHash);
                END;

                IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
                EXEC datve.sp_DocChiTietPhieuDat @MaDatVe = @MaDatVe, @MaKhachHang = NULL;
                RETURN;
            END;
        END;

        IF @TuMoGiaoTac = 1
            ROLLBACK TRANSACTION;
        ELSE
            ROLLBACK TRANSACTION sp_TaoPhieuDat_Save;

        SELECT @MaKetQua AS MaKetQua,
               @GheTrung AS DanhSachGheTrung,
               @SoVeDaDatHomNay AS SoVeDaDatHomNay,
               @VeToiDaMoiNgay AS VeToiDaMoiNgay;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1
        BEGIN
            IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;

            IF ERROR_NUMBER() IN (1205, 1222)
            BEGIN
                SELECT 'THU_LAI' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_VE_Suat_Ghe_ConHieuLuc%'
            BEGIN
                SELECT 'GHE_DA_CO_NGUOI' AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;

            IF ERROR_NUMBER() IN (2601, 2627) AND ERROR_MESSAGE() LIKE '%UX_KHACH_HANG_Email%'
            BEGIN
                DECLARE @MaLoiEmail VARCHAR(32) = CASE
                    WHEN @EmailClean IS NOT NULL AND EXISTS (
                        SELECT 1 FROM dbo.KHACH_HANG WHERE Email = @EmailClean AND TenDangNhap IS NOT NULL
                    ) THEN 'EMAIL_DA_CO_TAI_KHOAN'
                    ELSE 'THU_LAI'
                END;
                SELECT @MaLoiEmail AS MaKetQua, CAST(NULL AS NVARCHAR(500)) AS DanhSachGheTrung,
                       @SoVeDaDatHomNay AS SoVeDaDatHomNay, @VeToiDaMoiNgay AS VeToiDaMoiNgay;
                RETURN;
            END;
        END
        ELSE IF XACT_STATE() = 1
        BEGIN
            ROLLBACK TRANSACTION sp_TaoPhieuDat_Save;
        END;

        THROW;
    END CATCH;
END;
GO

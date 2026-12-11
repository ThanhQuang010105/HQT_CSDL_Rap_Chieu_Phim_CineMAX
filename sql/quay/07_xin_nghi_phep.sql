USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* Luu y: sp_ThuHoiDonNghiPhep can trang thai "Đã thu hồi" trong CK_DNP_TrangThai va CK_DNP_Duyet cua DON_NGHI_PHEP.
   CSDL tao moi tu 00_contracts/01_taoCSDL.sql da co san; CSDL cu chay 00_contracts/07_them_trang_thai_thu_hoi_nghi_phep.sql
   (giu du lieu) truoc file nay. */

CREATE OR ALTER PROCEDURE quay.sp_GuiDonNghiPhep
    @MaNhanVien INT,
    @MaCumRap INT,
    @NgayBatDau DATE,
    @NgayKetThuc DATE,
    @LyDo NVARCHAR(1000) = NULL   -- rong hon cot (300) de bat duoc ly do qua dai thay vi cat am tham
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
    DECLARE @HomNay DATE = CONVERT(DATE, @LucNay);
    DECLARE @MaKetQua VARCHAR(32) = 'OK', @ChiTiet NVARCHAR(200) = NULL;
    DECLARE @MaDon INT = NULL, @SoCaTrongKy INT = 0, @MaNhanVienDaKhoa INT;
    DECLARE @NgayToiDaBatDau DATE = DATEADD(DAY, 365, @HomNay);
    DECLARE @SoNgayToiDa INT = 30;

    SET @LyDo = NULLIF(LTRIM(RTRIM(@LyDo)), N'');

    IF @MaNhanVien IS NULL OR @MaNhanVien <= 0 OR @MaCumRap IS NULL OR @MaCumRap <= 0
       OR @NgayBatDau IS NULL OR @NgayKetThuc IS NULL OR @NgayKetThuc < @NgayBatDau OR LEN(@LyDo) > 300
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
        WHERE MaCumRap = @MaCumRap AND LoaiNghiepVu IN (N'Bán vé', N'Dịch vụ', N'Kỹ thuật')
    )
    -- Quan ly duyet don theo NHAN_VIEN.MaCumRapQuanLy (dv.sp_DocDonNghiPhep / sp_XuLyDonNghiPhep), nen chi nhan don
    -- cua nhan vien thuoc dung cum dang truc; ho so cu chua co cum quan ly se tao don khong ai duyet duoc.
    OR NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap)
        SET @MaKetQua = 'KHONG_CO_QUYEN';
    ELSE IF @NgayBatDau <= @HomNay OR @NgayBatDau > @NgayToiDaBatDau
         OR DATEDIFF(DAY, @NgayBatDau, @NgayKetThuc) + 1 > @SoNgayToiDa
        SET @MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE';

    IF @MaKetQua = 'OK'
    BEGIN
        DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
        BEGIN TRY
            IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
            ELSE SAVE TRANSACTION GuiDonNghiPhep;

            -- Cung khoa ho so voi phan ca va duyet don de cac giao tac cua mot nhan vien xep hang.
            SELECT @MaNhanVienDaKhoa = MaNhanVien
            FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
            WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap;

            -- Doc lai gio, quyen va ngay sau khi co khoa: cho khoa co the keo qua nua dem, ca vua ket thuc
            -- hoac ho so vua bi doi (ke ca doi cum quan ly) thi khong ghi. Ngay "hom nay" cung phai tinh lai, neu khong don xin nghi
            -- "ngay mai" luc 23:59:58 se thanh nghi "hom nay" khi nhan duoc khoa luc 00:00:01.
            SET @LucNay = quay.fn_BayGio();
            SET @HomNay = CONVERT(DATE, @LucNay);
            SET @NgayToiDaBatDau = DATEADD(DAY, 365, @HomNay);
            IF @MaNhanVienDaKhoa IS NULL OR NOT EXISTS (
                SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, @LucNay)
                WHERE MaCumRap = @MaCumRap AND LoaiNghiepVu IN (N'Bán vé', N'Dịch vụ', N'Kỹ thuật')
            )
                SET @MaKetQua = 'KHONG_CO_QUYEN';
            ELSE IF @NgayBatDau <= @HomNay OR @NgayBatDau > @NgayToiDaBatDau
                SET @MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE';
            ELSE
            BEGIN
                SELECT TOP (1) @MaKetQua = 'TRUNG_DON_NGHI_PHEP',
                       @ChiTiet = CONCAT(N'Đơn #', d.MaDonNghiPhep, N' (', d.TrangThaiDuyet, N') ',
                                         CONVERT(CHAR(10), d.NgayBatDau, 103), N' – ', CONVERT(CHAR(10), d.NgayKetThuc, 103))
                FROM dbo.DON_NGHI_PHEP d
                WHERE d.MaNhanVien = @MaNhanVien AND d.TrangThaiDuyet IN (N'Chờ duyệt', N'Đã duyệt')
                  AND d.NgayBatDau <= @NgayKetThuc AND d.NgayKetThuc >= @NgayBatDau
                ORDER BY d.NgayBatDau, d.MaDonNghiPhep;
            END;

            IF @MaKetQua = 'OK'
            BEGIN
                -- Cung dieu kien voi buoc duyet (CON_CA_TRONG_KY_NGHI) de bao truoc cho nhan vien.
                SELECT @SoCaTrongKy = COUNT(*)
                FROM dbo.PHAN_CONG_CA p
                JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
                CROSS APPLY dv.fn_KhungGioPhanCa(p.NgayLam, ca.GioBatDau, ca.GioKetThuc) gio
                WHERE p.MaNhanVien = @MaNhanVien AND p.TrangThai = N'Đã phân công'
                  AND p.NgayLam <= @NgayKetThuc AND gio.KetThuc > @LucNay
                  AND CONVERT(DATE, DATEADD(SECOND, -1, gio.KetThuc)) >= @NgayBatDau;

                INSERT dbo.DON_NGHI_PHEP (MaNhanVien, NgayBatDau, NgayKetThuc, LyDo)
                VALUES (@MaNhanVien, @NgayBatDau, @NgayKetThuc, @LyDo);
                SET @MaDon = CONVERT(INT, SCOPE_IDENTITY());
            END;

            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        END TRY
        BEGIN CATCH
            IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION GuiDonNghiPhep;
            THROW;
        END CATCH;
    END;

    SELECT @MaKetQua AS MaKetQua,
           @MaDon AS MaDonNghiPhep,
           CASE WHEN @MaKetQua = 'OK' THEN N'Chờ duyệt' END AS TrangThaiDuyet,
           CASE WHEN @MaKetQua = 'OK' THEN @SoCaTrongKy END AS SoCaTrongKy,
           @ChiTiet AS ChiTiet;
END;
GO

/* ---------- Nhan vien xem cac don nghi phep cua chinh minh ---------- */
CREATE OR ALTER PROCEDURE quay.sp_LayDonNghiPhepCuaToi
    @MaNhanVien INT,
    @MaCumRap INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @MaNhanVien IS NULL OR @MaCumRap IS NULL OR NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE MaCumRap = @MaCumRap AND LoaiNghiepVu IN (N'Bán vé', N'Dịch vụ', N'Kỹ thuật')
    )
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;

    SELECT 'OK' AS MaKetQua;
    -- Tra ve TAT CA don "Chờ duyệt" (nhan vien phai thay nut thu hoi cua tung don, va moi don cho deu chan gui trung ky),
    -- chi gioi han 50 don da xu ly. Don cho xep truoc, ngay nghi gan nhat len dau; don da xu ly xep theo ngay bat dau nghi
    -- tu muon den som (khong phai theo thoi diem duyet/thu hoi).
    WITH Don AS (
        SELECT d.MaDonNghiPhep, d.NgayBatDau, d.NgayKetThuc, d.LyDo, d.TrangThaiDuyet,
               ql.HoTen AS TenNguoiDuyet, d.NgayDuyet,
               CASE WHEN d.TrangThaiDuyet = N'Chờ duyệt' THEN 0 ELSE 1 END AS Nhom
        FROM dbo.DON_NGHI_PHEP d
        LEFT JOIN dbo.NHAN_VIEN ql ON ql.MaNhanVien = d.MaNguoiDuyet
        WHERE d.MaNhanVien = @MaNhanVien
    ), XepHang AS (
        SELECT Don.*,
               ROW_NUMBER() OVER (
                   PARTITION BY Nhom
                   ORDER BY CASE WHEN Nhom = 0 THEN NgayBatDau END ASC,
                            CASE WHEN Nhom = 1 THEN NgayBatDau END DESC,
                            CASE WHEN Nhom = 0 THEN MaDonNghiPhep END ASC,
                            MaDonNghiPhep DESC) AS Hang
        FROM Don
    )
    SELECT MaDonNghiPhep, NgayBatDau, NgayKetThuc, LyDo, TrangThaiDuyet, TenNguoiDuyet, NgayDuyet
    FROM XepHang
    WHERE Nhom = 0 OR Hang <= 50
    ORDER BY Nhom, Hang;
END;
GO

/* ---------- Nhan vien thu hoi don nghi phep dang cho duyet cua chinh minh ----------
   Chi chu don, chi khi con "Chờ duyệt". Don thu hoi van luu lai de xem lich su (MaNguoiDuyet, NgayDuyet van NULL)
   va khong con chan don moi trung ky nghi. Khoa nhan vien roi khoa don theo cung thu tu voi dv.sp_XuLyDonNghiPhep:
   khi quan ly duyet va nhan vien thu hoi dong thoi, chi mot thao tac thanh cong, thao tac sau nhan DON_DA_XU_LY. */
CREATE OR ALTER PROCEDURE quay.sp_ThuHoiDonNghiPhep
    @MaNhanVien INT,
    @MaCumRap INT,
    @MaDonNghiPhep INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @MaKetQua VARCHAR(32) = 'OK', @TrangThai NVARCHAR(20) = NULL, @MaNhanVienDaKhoa INT;

    IF @MaNhanVien IS NULL OR @MaNhanVien <= 0 OR @MaCumRap IS NULL OR @MaCumRap <= 0
       OR @MaDonNghiPhep IS NULL OR @MaDonNghiPhep <= 0
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
    ELSE IF NOT EXISTS (
        SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
        WHERE MaCumRap = @MaCumRap AND LoaiNghiepVu IN (N'Bán vé', N'Dịch vụ', N'Kỹ thuật')
    )
        SET @MaKetQua = 'KHONG_CO_QUYEN';

    IF @MaKetQua = 'OK'
    BEGIN
        DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
        BEGIN TRY
            IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
            ELSE SAVE TRANSACTION ThuHoiDonNghiPhep;

            SELECT @MaNhanVienDaKhoa = MaNhanVien
            FROM dbo.NHAN_VIEN WITH (UPDLOCK, ROWLOCK)
            WHERE MaNhanVien = @MaNhanVien AND MaCumRapQuanLy = @MaCumRap;

            -- Doc lai quyen sau khi co khoa (ca co the vua ket thuc trong luc cho khoa).
            IF @MaNhanVienDaKhoa IS NULL OR NOT EXISTS (
                SELECT 1 FROM dv.fn_QuyenNhanVienTrongCa(@MaNhanVien, quay.fn_BayGio())
                WHERE MaCumRap = @MaCumRap AND LoaiNghiepVu IN (N'Bán vé', N'Dịch vụ', N'Kỹ thuật')
            )
                SET @MaKetQua = 'KHONG_CO_QUYEN';
            ELSE
            BEGIN
                -- Don cua nguoi khac cung bao "khong tim thay" de khong lo don nao ton tai.
                SELECT @TrangThai = TrangThaiDuyet
                FROM dbo.DON_NGHI_PHEP WITH (UPDLOCK, ROWLOCK)
                WHERE MaDonNghiPhep = @MaDonNghiPhep AND MaNhanVien = @MaNhanVien;

                IF @TrangThai IS NULL
                    SET @MaKetQua = 'KHONG_TIM_THAY_DON';
                ELSE IF @TrangThai <> N'Chờ duyệt'
                    SET @MaKetQua = 'DON_DA_XU_LY';
                ELSE
                BEGIN
                    UPDATE dbo.DON_NGHI_PHEP
                    SET TrangThaiDuyet = N'Đã thu hồi', MaNguoiDuyet = NULL, NgayDuyet = NULL
                    WHERE MaDonNghiPhep = @MaDonNghiPhep AND MaNhanVien = @MaNhanVien AND TrangThaiDuyet = N'Chờ duyệt';
                    SET @TrangThai = N'Đã thu hồi';
                END;
            END;

            IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        END TRY
        BEGIN CATCH
            IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
            ELSE IF XACT_STATE() = 1 ROLLBACK TRANSACTION ThuHoiDonNghiPhep;
            THROW;
        END CATCH;
    END;

    SELECT @MaKetQua AS MaKetQua,
           CASE WHEN @MaKetQua = 'OK' THEN @MaDonNghiPhep END AS MaDonNghiPhep,
           @TrangThai AS TrangThaiDuyet;
END;
GO

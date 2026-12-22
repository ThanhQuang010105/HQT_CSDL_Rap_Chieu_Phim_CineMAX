/* =====================================================================
   TV3 - Hop dong thanh toan qua cong (vi / the / QR) cho F3 va quay.
   Chay SAU quay/00_khoi_tao_quay.sql va 00_contracts/04_cap_nhat_csdl_da_chot.sql
   (bang HOAN_GIAO_DICH_TRE).

     quay.sp_KhoaMaGiaoDich            khoa ung dung theo MaGiaoDich (dung chung).
     quay.sp_GhiNhanThanhToan          ghi THANH_TOAN + cap nhat HOA_DON trong giao tac ben goi.
     quay.sp_TiepNhanHoanGiaoDichTre   ghi "Chờ duyệt" sau khi don phieu het han hoac su co suat Online.

   Chong trung theo MaGiaoDich: moi luong ghi THANH_TOAN co ma hoac ghi HOAN_GIAO_DICH_TRE
   khoa theo thu tu  ma giao dich -> HOA_DON -> DAT_VE.
   Ben goi KHONG duoc khoa HOA_DON / DAT_VE truoc khi CO khoa ma giao dich: neu khoa truoc,
   thu tuc lay khoa ma sau HOA_DON va tao duong cho nguoc voi luong khac.
   BV5 (quay.sp_XacNhanThanhToanQuay, QR) goi sp_KhoaMaGiaoDich truoc, khoa HOA_DON -> DAT_VE,
   kiem tra cum rap roi moi goi sp_GhiNhanThanhToan (khoa ma lay lai ngay vi giao tac da giu):
   dung dung thu tu ma -> HOA_DON -> DAT_VE va dung chung mot logic chong trung.
   MaGiaoDich la ma do CONG cap (cong thanh toan gia lap o backend), khong phai ma tham chieu
   chong gui trung cua backend va khong do nguoi dung nhap.

   Chu hoa / thuong: "gd001" va "GD001" la CUNG mot giao dich. Cot MaGiaoDich dung collation
   mac dinh cua CSDL (SQL_Latin1_General_CP1_CI_AS, khong phan biet hoa thuong) nen so sanh
   trong bang da khong phan biet; ten khoa ung dung (sp_getapplock) lai SO SANH NHI PHAN,
   nen thu tuc khoa dua ma ve chu HOA truoc khi khoa. Ma luu vao bang giu nguyen nhu cong gui.

   Loi khoa -> ben goi ROLLBACK va thu lai TOAN BO giao tac bang cung ma:
     1205  bi chon lam nan nhan deadlock (khoa dong HOA_DON / DAT_VE)
     1222  het thoi gian cho khoa dong (SET LOCK_TIMEOUT 5000)
     51222 het thoi gian cho khoa ma giao dich (sp_getapplock tra -1)
     51205 bi chon lam nan nhan deadlock khi cho khoa ma giao dich (sp_getapplock tra -3)
   Loi KHONG thu lai (loi lap trinh / tham so):
     51000 goi ngoai giao tac, 51001 thieu ma, 51223 sp_getapplock tra -2 / -999.
   ===================================================================== */
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF SCHEMA_ID(N'quay') IS NULL EXEC(N'CREATE SCHEMA quay AUTHORIZATION dbo');
GO

/* ---------- Khoa theo ma giao dich ----------
   Khoa do giao tac so huu: tu nha khi ben goi COMMIT / ROLLBACK.
   Goi lai trong cung giao tac (vd. BV5 khoa ma roi goi sp_TiepNhanHoanGiaoDichTre) van an toan:
   giao tac da giu khoa thi sp_getapplock tra ngay. */
CREATE OR ALTER PROCEDURE quay.sp_KhoaMaGiaoDich
    @MaGiaoDich VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    IF @@TRANCOUNT = 0
        THROW 51000, N'quay.sp_KhoaMaGiaoDich phải được gọi trong giao tác.', 1;
    IF NULLIF(LTRIM(RTRIM(@MaGiaoDich)), '') IS NULL
        THROW 51001, N'quay.sp_KhoaMaGiaoDich: thiếu mã giao dịch.', 1;

    -- Ten khoa so sanh nhi phan: dua ve chu HOA de "gd001" va "GD001" cho cung mot khoa.
    DECLARE @TaiNguyen NVARCHAR(255) = CONCAT(N'CineMax.MaGiaoDich:', UPPER(LTRIM(RTRIM(@MaGiaoDich))));
    DECLARE @KetQua INT;
    EXEC @KetQua = sys.sp_getapplock @Resource = @TaiNguyen, @LockMode = 'Exclusive',
                                     @LockOwner = 'Transaction', @LockTimeout = 5000;

    -- 0: lay duoc ngay; 1: lay duoc sau khi cho.
    IF @KetQua = -1
        THROW 51222, N'Hết thời gian chờ khóa mã giao dịch. Thử lại toàn bộ giao tác bằng cùng mã.', 1;
    IF @KetQua = -3
        THROW 51205, N'Bị chọn hủy do deadlock khi chờ khóa mã giao dịch. Thử lại toàn bộ giao tác bằng cùng mã.', 1;
    IF @KetQua < 0
        THROW 51223, N'Không lấy được khóa mã giao dịch (yêu cầu khóa bị hủy hoặc tham số sai).', 1;
END;
GO

/* ---------- Ghi nhan khoan thu da duoc cong xac nhan ----------
   Ben goi MO giao tac va goi thu tuc nay TRUOC moi lenh khoa HOA_DON / DAT_VE.
   - OK: thu tuc da ghi THANH_TOAN "Thành công" va HOA_DON -> "Đã thanh toán"; ben goi chot phieu,
     ve, ghe, mon trong cung giao tac roi COMMIT.
   - Ma khac OK: thu tuc khong ghi gi; khoa van giu den het giao tac, ben goi tu COMMIT / ROLLBACK.
   Khong tra result set. Thu tu xu ly: khoa ma -> tra ket qua cu theo ma (truoc khi xet han)
   -> khoa HOA_DON -> DAT_VE -> lay gio may chu (quay.fn_BayGio) -> xet trang thai, han, so tien.
   @MaNhanVien: NULL khi khach tu tra Online; nguoi thuc te thu tien khi thu tai quay.
   @MaKetQua:
     OK
     DA_GHI_NHAN            cung ma, cung du lieu, da thanh toan thanh cong (tra lai @MaThanhToan cu;
                            ben goi KHONG chot ve lan nua).
     DA_CHUYEN_HOAN         cung ma, cung du lieu, da co yeu cau trong HOAN_GIAO_DICH_TRE.
     GIAO_DICH_KHONG_KHOP   cung ma nhung khac hoa don, phuong thuc hoac so tien.
     PHIEU_HET_HAN, PHIEU_DA_HUY, PHIEU_DA_THANH_TOAN,
     SAI_SO_TIEN            so tien cong thu khac tong hoa don (ke ca hoa don 0 dong).
     KHONG_TIM_THAY_HOA_DON hoa don khong ton tai hoac khong gan phieu dat ve.
     DU_LIEU_KHONG_HOP_LE */
CREATE OR ALTER PROCEDURE quay.sp_GhiNhanThanhToan
    @MaHoaDon INT,
    @PhuongThuc NVARCHAR(20),
    @SoTien DECIMAL(18,2),
    @MaGiaoDich VARCHAR(50),
    @MaNhanVien INT = NULL,
    @MaKetQua VARCHAR(32) = NULL OUTPUT,
    @MaThanhToan INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SELECT @MaKetQua = 'OK', @MaThanhToan = NULL;
    SET @MaGiaoDich = NULLIF(LTRIM(RTRIM(@MaGiaoDich)), '');

    IF @@TRANCOUNT = 0
        THROW 51002, N'quay.sp_GhiNhanThanhToan phải được gọi trong giao tác của bên gọi.', 1;

    IF @MaHoaDon IS NULL OR @MaGiaoDich IS NULL
       OR @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Ví điện tử', N'Thẻ', N'QR')
       OR @SoTien IS NULL OR @SoTien <= 0
       OR (@MaNhanVien IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien = @MaNhanVien))
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        RETURN;
    END;

    EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = @MaGiaoDich;

    /* 1. Ket qua cu theo ma (da giu khoa ma nen khong luong nao ghi them ma nay). */
    DECLARE @CuMaThanhToan INT, @CuMaHoaDon INT, @CuPhuongThuc NVARCHAR(20), @CuSoTien DECIMAL(18,2),
            @CuTrangThai NVARCHAR(30);

    SELECT @CuMaThanhToan = MaThanhToan, @CuMaHoaDon = MaHoaDon, @CuPhuongThuc = PhuongThuc,
           @CuSoTien = SoTien, @CuTrangThai = TrangThai
    FROM dbo.THANH_TOAN WHERE MaGiaoDich = @MaGiaoDich;

    IF @CuMaThanhToan IS NOT NULL
    BEGIN
        IF @CuMaHoaDon = @MaHoaDon AND @CuPhuongThuc = @PhuongThuc AND @CuSoTien = @SoTien
           AND @CuTrangThai = N'Thành công'
            SELECT @MaKetQua = 'DA_GHI_NHAN', @MaThanhToan = @CuMaThanhToan;
        ELSE
            SET @MaKetQua = 'GIAO_DICH_KHONG_KHOP';
        RETURN;
    END;

    SELECT @CuMaHoaDon = MaHoaDon, @CuPhuongThuc = PhuongThuc, @CuSoTien = SoTienDaThu, @CuTrangThai = TrangThai
    FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaGiaoDich;

    IF @CuTrangThai IS NOT NULL
    BEGIN
        SET @MaKetQua = CASE WHEN @CuMaHoaDon = @MaHoaDon AND @CuPhuongThuc = @PhuongThuc AND @CuSoTien = @SoTien
                             THEN 'DA_CHUYEN_HOAN' ELSE 'GIAO_DICH_KHONG_KHOP' END;
        RETURN;
    END;

    /* 2. Khoa theo thu tu chung HOA_DON -> DAT_VE. */
    DECLARE @TrangThaiHD NVARCHAR(20), @TongThanhToan DECIMAL(18,2),
            @MaDatVe INT, @TrangThaiDV NVARCHAR(30), @HetHan DATETIME2(0);

    SELECT @TrangThaiHD = TrangThai, @TongThanhToan = TongThanhToan
    FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

    SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan
    FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

    -- Gio may chu SAU khi giu du khoa: thoi gian cho khoa khong lam sai ket qua xet han.
    DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();

    SET @MaKetQua = CASE
        WHEN @TrangThaiHD IS NULL OR @MaDatVe IS NULL THEN 'KHONG_TIM_THAY_HOA_DON'
        WHEN @TrangThaiDV = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán' THEN 'PHIEU_DA_THANH_TOAN'
        WHEN @TrangThaiDV = N'Hết hạn'
             OR (@TrangThaiDV = N'Đang giữ chỗ' AND @LucNay >= @HetHan) THEN 'PHIEU_HET_HAN'
        WHEN @TrangThaiDV <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán' THEN 'PHIEU_DA_HUY'
        WHEN @SoTien <> @TongThanhToan THEN 'SAI_SO_TIEN'
        ELSE 'OK'
    END;

    IF @MaKetQua <> 'OK' RETURN;

    /* 3. Ghi khoan thu. */
    INSERT dbo.THANH_TOAN (MaHoaDon, MaNhanVien, PhuongThuc, SoTien, ThoiGianThanhToan, MaGiaoDich, TrangThai)
    VALUES (@MaHoaDon, @MaNhanVien, @PhuongThuc, @SoTien, @LucNay, @MaGiaoDich, N'Thành công');
    SET @MaThanhToan = CONVERT(INT, SCOPE_IDENTITY());

    UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán', NgayXuat = @LucNay WHERE MaHoaDon = @MaHoaDon;
END;
GO

/* ---------- Tiep nhan hoan khoan cong thu khi chua chot duoc phieu ----------
   Tu mo giao tac neu ben goi chua mo; neu dang trong giao tac thi dung diem luu va khong COMMIT.
   Chi ghi "Chờ duyệt" sau khi don phieu "Hết hạn" hoac phieu Online "Đã hủy" do huy suat /
   chuyen phong: hoa don, ve va mon da huy. Khong don tai nguyen lan hai.
   @SoTienDaThu: so tien cong THUC TE da thu, gom ca tien mon neu khach da tra.
   @MaKetQua:
     OK                     da tao yeu cau "Chờ duyệt".
     DA_TIEP_NHAN           cung ma, cung du lieu, da co yeu cau.
     DA_GHI_NHAN_THANH_TOAN ma nay da la khoan thanh toan hop le (khong dua di hoan).
     GIAO_DICH_KHONG_KHOP   cung ma nhung khac hoa don, phuong thuc hoac so tien.
     PHIEU_CHUA_DON_XONG    chua don xong: ben goi giu thong bao cong, xu ly lai sau.
     Ca nhom chua chot, chua nhan hoan tu dong:
       PHIEU_CON_HAN (cong thu thieu/du khi phieu con han), PHIEU_DA_HUY (khach chu dong huy),
       PHIEU_DA_THANH_TOAN (thu them bang ma moi).
     KHONG_TIM_THAY_HOA_DON, DU_LIEU_KHONG_HOP_LE. */
CREATE OR ALTER PROCEDURE quay.sp_TiepNhanHoanGiaoDichTre
    @MaGiaoDich VARCHAR(50),
    @MaHoaDon INT,
    @PhuongThuc NVARCHAR(20),
    @SoTienDaThu DECIMAL(18,2),
    @MaKetQua VARCHAR(32) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    SET @MaKetQua = 'OK';
    SET @MaGiaoDich = NULLIF(LTRIM(RTRIM(@MaGiaoDich)), '');

    IF @MaHoaDon IS NULL OR @MaGiaoDich IS NULL
       OR @PhuongThuc IS NULL OR @PhuongThuc NOT IN (N'Ví điện tử', N'Thẻ', N'QR')
       OR @SoTienDaThu IS NULL OR @SoTienDaThu <= 0
    BEGIN
        SET @MaKetQua = 'DU_LIEU_KHONG_HOP_LE';
        RETURN;
    END;

    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;

    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION; ELSE SAVE TRANSACTION quay_TiepNhanHoan_Save;

        EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = @MaGiaoDich;

        /* 1. Ket qua cu theo ma. */
        DECLARE @CuMaHoaDon INT, @CuPhuongThuc NVARCHAR(20), @CuSoTien DECIMAL(18,2), @CuTrangThai NVARCHAR(30);

        SELECT @CuMaHoaDon = MaHoaDon, @CuPhuongThuc = PhuongThuc, @CuSoTien = SoTienDaThu, @CuTrangThai = TrangThai
        FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich = @MaGiaoDich;

        IF @CuTrangThai IS NOT NULL
            SET @MaKetQua = CASE WHEN @CuMaHoaDon = @MaHoaDon AND @CuPhuongThuc = @PhuongThuc AND @CuSoTien = @SoTienDaThu
                                 THEN 'DA_TIEP_NHAN' ELSE 'GIAO_DICH_KHONG_KHOP' END;
        ELSE
        BEGIN
            SELECT @CuMaHoaDon = MaHoaDon, @CuPhuongThuc = PhuongThuc, @CuSoTien = SoTien, @CuTrangThai = TrangThai
            FROM dbo.THANH_TOAN WHERE MaGiaoDich = @MaGiaoDich;

            IF @CuTrangThai IS NOT NULL
                SET @MaKetQua = CASE WHEN @CuTrangThai = N'Thành công' AND @CuMaHoaDon = @MaHoaDon
                                          AND @CuPhuongThuc = @PhuongThuc AND @CuSoTien = @SoTienDaThu
                                     THEN 'DA_GHI_NHAN_THANH_TOAN' ELSE 'GIAO_DICH_KHONG_KHOP' END;
        END;

        /* 2. Khoa HOA_DON -> DAT_VE va xet dieu kien tiep nhan sau khi don. */
        IF @MaKetQua = 'OK'
        BEGIN
            DECLARE @TrangThaiHD NVARCHAR(20), @MaDatVe INT, @TrangThaiDV NVARCHAR(30), @HetHan DATETIME2(0),
                    @KenhDat NVARCHAR(10), @ThoiGianDat DATETIME2(0), @SuCoOnline BIT = 0;

            SELECT @TrangThaiHD = TrangThai
            FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

            SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai, @HetHan = ThoiGianHetHan,
                   @KenhDat = KenhDat, @ThoiGianDat = ThoiGianDat
            FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;

            DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();

            -- Rạp ghi lịch sử sau khi trả ghế, cùng giao tác hủy vé và hoàn kho.
            -- Khi chuyển phòng, suất vẫn mở bán và ghế cũ có thể được dùng lại.
            IF @TrangThaiDV = N'Đã hủy' AND @KenhDat = N'Online' AND EXISTS (
                SELECT 1
                FROM dbo.VE v
                JOIN dbo.GHE g ON g.MaGhe = v.MaGhe
                JOIN dbo.LICH_SU_SUAT_CHIEU ls ON ls.MaSuatChieu = v.MaSuatChieu AND ls.MaPhongCu = g.MaPhong
                WHERE v.MaDatVe = @MaDatVe AND ls.ThoiGianXuLy >= @ThoiGianDat
                  AND ls.LoaiXuLy IN (N'Hủy suất', N'Chuyển phòng'))
                SET @SuCoOnline = 1;

            SET @MaKetQua = CASE
                WHEN @TrangThaiHD IS NULL OR @MaDatVe IS NULL THEN 'KHONG_TIM_THAY_HOA_DON'
                WHEN (@TrangThaiDV = N'Hết hạn' OR @SuCoOnline = 1) AND @TrangThaiHD = N'Đã hủy'
                     AND NOT EXISTS (SELECT 1 FROM dbo.VE
                                     WHERE MaDatVe = @MaDatVe AND TrangThai <> N'Đã hủy')
                     AND NOT EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU
                                     WHERE MaHoaDon = @MaHoaDon AND TrangThai <> N'Đã hủy') THEN 'OK'
                -- Xet hoa don truoc: sp_GhiNhanThanhToan chot HOA_DON, phieu do ben goi chot sau.
                WHEN @TrangThaiHD = N'Đã thanh toán'
                     OR @TrangThaiDV NOT IN (N'Đang giữ chỗ', N'Hết hạn', N'Đã hủy') THEN 'PHIEU_DA_THANH_TOAN'
                WHEN @TrangThaiDV = N'Hết hạn' OR @SuCoOnline = 1
                     OR (@TrangThaiDV = N'Đang giữ chỗ' AND @LucNay >= @HetHan) THEN 'PHIEU_CHUA_DON_XONG'
                WHEN @TrangThaiDV = N'Đang giữ chỗ' THEN 'PHIEU_CON_HAN'
                WHEN @TrangThaiDV = N'Đã hủy' THEN 'PHIEU_DA_HUY'
                ELSE 'PHIEU_DA_THANH_TOAN'
            END;

            IF @MaKetQua = 'OK'
                INSERT dbo.HOAN_GIAO_DICH_TRE (MaGiaoDich, MaHoaDon, PhuongThuc, SoTienDaThu, TrangThai, ThoiGianTiepNhan)
                VALUES (@MaGiaoDich, @MaHoaDon, @PhuongThuc, @SoTienDaThu, N'Chờ duyệt', @LucNay);
        END;

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        ELSE IF @TuMoGiaoTac = 0 AND XACT_STATE() = 1 ROLLBACK TRANSACTION quay_TiepNhanHoan_Save;
        THROW;
    END CATCH;
END;
GO

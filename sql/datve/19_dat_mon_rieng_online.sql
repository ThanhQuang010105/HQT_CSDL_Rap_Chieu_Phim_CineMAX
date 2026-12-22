USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
-- Metadata riêng cho đơn online; không dùng phiếu vé hoặc giả lập nhân viên.
IF OBJECT_ID(N'datve.DON_MON_ONLINE', N'U') IS NULL
BEGIN
    CREATE TABLE datve.DON_MON_ONLINE (
        MaDonHang INT NOT NULL PRIMARY KEY REFERENCES dbo.DON_HANG_DICH_VU(MaDonHang),
        MaKhachHang INT NOT NULL REFERENCES dbo.KHACH_HANG(MaKhachHang),
        MaYeuCau UNIQUEIDENTIFIER NOT NULL,
        NoiDungYeuCau NVARCHAR(MAX) NOT NULL,
        ThoiGianHetHan DATETIME2(0) NOT NULL,
        LyDoHuy VARCHAR(20) NULL,
        CONSTRAINT UQ_DonMonOnline_YeuCau UNIQUE (MaKhachHang, MaYeuCau),
        CONSTRAINT CK_DonMonOnline_LyDo CHECK (LyDoHuy IN ('KHACH_HUY','HET_HAN'))
    );
END;
GO
-- Nâng cấp đơn đã có: chủ đơn thành viên và phiên khách vãng lai là hai cách sở hữu riêng.
IF COL_LENGTH(N'datve.DON_MON_ONLINE',N'MaBiMatPhienHash') IS NULL
    ALTER TABLE datve.DON_MON_ONLINE ADD MaBiMatPhienHash VARBINARY(32) NULL,
        HoTenNhan NVARCHAR(100) NULL,DienThoaiNhan VARCHAR(20) NULL,EmailNhan VARCHAR(100) NULL;
GO
IF EXISTS(SELECT 1 FROM sys.key_constraints WHERE name=N'UQ_DonMonOnline_YeuCau' AND parent_object_id=OBJECT_ID(N'datve.DON_MON_ONLINE'))
    ALTER TABLE datve.DON_MON_ONLINE DROP CONSTRAINT UQ_DonMonOnline_YeuCau;
IF EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'datve.DON_MON_ONLINE') AND name=N'MaKhachHang' AND is_nullable=0)
    ALTER TABLE datve.DON_MON_ONLINE ALTER COLUMN MaKhachHang INT NULL;
GO
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE name=N'UX_DonMonOnline_ThanhVien' AND object_id=OBJECT_ID(N'datve.DON_MON_ONLINE'))
    CREATE UNIQUE INDEX UX_DonMonOnline_ThanhVien ON datve.DON_MON_ONLINE(MaKhachHang,MaYeuCau) WHERE MaKhachHang IS NOT NULL;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE name=N'UX_DonMonOnline_VangLai' AND object_id=OBJECT_ID(N'datve.DON_MON_ONLINE'))
    CREATE UNIQUE INDEX UX_DonMonOnline_VangLai ON datve.DON_MON_ONLINE(MaBiMatPhienHash,MaYeuCau) WHERE MaBiMatPhienHash IS NOT NULL;
IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name=N'CK_DonMonOnline_ChuDon')
    ALTER TABLE datve.DON_MON_ONLINE ADD CONSTRAINT CK_DonMonOnline_ChuDon CHECK (
        (MaKhachHang IS NOT NULL AND MaBiMatPhienHash IS NULL) OR
        (MaKhachHang IS NULL AND MaBiMatPhienHash IS NOT NULL AND DATALENGTH(MaBiMatPhienHash)=32));
GO
CREATE OR ALTER PROCEDURE datve.sp_TaoDonMonOnline
    @MaCumRap INT, @MaKhachHang INT, @MaYeuCau UNIQUEIDENTIFIER,
    @ChiTiet dv.ChiTietLapPhieuDichVu READONLY, @MaBiMatPhienHash VARBINARY(32)=NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    IF (@MaKhachHang IS NULL AND (@MaBiMatPhienHash IS NULL OR DATALENGTH(@MaBiMatPhienHash)<>32))
       OR (@MaKhachHang IS NOT NULL AND @MaBiMatPhienHash IS NOT NULL)
       OR @MaYeuCau IS NULL OR NOT EXISTS (SELECT 1 FROM @ChiTiet)
       OR (SELECT COUNT(*) FROM @ChiTiet) > 50
       OR EXISTS (SELECT 1 FROM @ChiTiet WHERE SoLuong NOT BETWEEN 1 AND 99
          OR (MaSanPham IS NULL AND MaCombo IS NULL) OR (MaSanPham IS NOT NULL AND MaCombo IS NOT NULL))
    BEGIN SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua; RETURN; END;
    DECLARE @noiDung NVARCHAR(MAX) = (SELECT @MaCumRap AS rap,
        JSON_QUERY((SELECT MaSanPham, MaCombo, SUM(SoLuong) AS SoLuong FROM @ChiTiet
                    GROUP BY MaSanPham, MaCombo ORDER BY MaSanPham, MaCombo FOR JSON PATH)) AS mon FOR JSON PATH, WITHOUT_ARRAY_WRAPPER);
    DECLARE @don INT, @hd INT, @kq VARCHAR(32), @khoa INT, @resource NVARCHAR(255) = CONCAT('CineMax.MonOnline.Khach:', @MaKhachHang,':',CONVERT(VARCHAR(64),@MaBiMatPhienHash,2));
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC @khoa = sys.sp_getapplock @Resource=@resource, @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000;
        IF @khoa < 0 THROW 51222, N'Không lấy được khóa tạo đơn.', 1;
        SELECT @don=MaDonHang FROM datve.DON_MON_ONLINE WHERE MaYeuCau=@MaYeuCau AND
            ((@MaKhachHang IS NOT NULL AND MaKhachHang=@MaKhachHang) OR (@MaKhachHang IS NULL AND MaBiMatPhienHash=@MaBiMatPhienHash));
        IF @don IS NOT NULL
        BEGIN
            SET @kq=CASE WHEN EXISTS (SELECT 1 FROM datve.DON_MON_ONLINE WHERE MaDonHang=@don AND NoiDungYeuCau=@noiDung)
                THEN 'OK' ELSE 'YEU_CAU_KHONG_KHOP' END;
            COMMIT; SELECT @kq AS MaKetQua, @don AS MaDonHang; RETURN;
        END;
        IF (@MaKhachHang IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE MaKhachHang=@MaKhachHang AND TrangThaiTaiKhoan=N'Hoạt động'))
           OR NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WITH (UPDLOCK,HOLDLOCK) WHERE MaCumRap=@MaCumRap AND TrangThai=N'Đang hoạt động')
           OR EXISTS (SELECT 1 FROM @ChiTiet GROUP BY MaSanPham,MaCombo HAVING SUM(SoLuong)>99)
        BEGIN ROLLBACK; SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua; RETURN; END;
        IF (SELECT COUNT(*) FROM datve.DON_MON_ONLINE o JOIN dbo.DON_HANG_DICH_VU d ON d.MaDonHang=o.MaDonHang
            WHERE ((@MaKhachHang IS NOT NULL AND o.MaKhachHang=@MaKhachHang) OR (@MaKhachHang IS NULL AND o.MaBiMatPhienHash=@MaBiMatPhienHash))
            AND d.TrangThai=N'Chờ thanh toán' AND o.ThoiGianHetHan>quay.fn_BayGio()) >= 5
        BEGIN ROLLBACK; SELECT 'QUA_NHIEU_DON_DANG_GIU' AS MaKetQua; RETURN; END;
        DECLARE @ketQua TABLE (MaDonHang INT, MaKetQua VARCHAR(32));
        INSERT @ketQua EXEC dv.sp_TaoDonDichVu @MaCumRap=@MaCumRap, @MaKhachHang=@MaKhachHang, @ChiTiet=@ChiTiet;
        SELECT @don=MaDonHang, @kq=MaKetQua FROM @ketQua;
        IF @kq<>'OK' OR @don IS NULL
        BEGIN ROLLBACK; SELECT COALESCE(@kq,'THU_LAI') AS MaKetQua; RETURN; END;
        DECLARE @luc DATETIME2(0)=quay.fn_BayGio(), @tong DECIMAL(18,2);
        SELECT @tong=TongTien FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@don;
        INSERT dbo.HOA_DON(TongTienGoc,TongThanhToan,NgayLap) VALUES(@tong,@tong,@luc);
        SET @hd=CONVERT(INT,SCOPE_IDENTITY());
        UPDATE dbo.DON_HANG_DICH_VU SET MaHoaDon=@hd, ThoiGianDat=@luc WHERE MaDonHang=@don;
        INSERT datve.DON_MON_ONLINE(MaDonHang,MaKhachHang,MaYeuCau,NoiDungYeuCau,ThoiGianHetHan,MaBiMatPhienHash)
        VALUES(@don,@MaKhachHang,@MaYeuCau,@noiDung,DATEADD(MINUTE,10,@luc),@MaBiMatPhienHash);
        COMMIT;
        SELECT 'OK' AS MaKetQua, @don AS MaDonHang;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO
-- Nội bộ: caller xác minh chủ đơn. Khóa hóa đơn -> đơn -> tồn theo mã tăng dần.
-- Dùng nhật ký bán thực tế để hoàn đúng thành phần combo kể cả khi công thức đã đổi.
CREATE OR ALTER PROCEDURE datve.sp_HuyDonMonOnline
    @MaDonHang INT, @HetHan BIT=0, @MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    DECLARE @hd INT, @rap INT, @tt NVARCHAR(20), @han DATETIME2(0), @luc DATETIME2(0), @tuMo BIT=CASE WHEN @@TRANCOUNT=0 THEN 1 ELSE 0 END;
    SELECT @hd=d.MaHoaDon FROM dbo.DON_HANG_DICH_VU d JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang WHERE d.MaDonHang=@MaDonHang;
    SET @MaKetQua='KHONG_TIM_THAY_DON';
    IF @hd IS NULL RETURN;
    BEGIN TRY
        IF @tuMo=1 BEGIN TRANSACTION;
        DECLARE @ttHD NVARCHAR(20);
        SELECT @ttHD=TrangThai FROM dbo.HOA_DON WITH(UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@hd;
        SELECT @tt=d.TrangThai,@rap=d.MaCumRap,@han=o.ThoiGianHetHan
        FROM dbo.DON_HANG_DICH_VU d WITH(UPDLOCK,HOLDLOCK) JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang WHERE d.MaDonHang=@MaDonHang;
        SET @luc=quay.fn_BayGio();
        SET @MaKetQua=CASE WHEN @tt=N'Đã hủy' THEN 'OK'
            WHEN @tt<>N'Chờ thanh toán' OR @ttHD<>N'Chờ thanh toán' THEN 'DON_DA_THANH_TOAN'
            WHEN @HetHan=1 AND @han>@luc THEN 'DON_CON_HAN' ELSE 'CHO_HUY' END;
        IF @MaKetQua='CHO_HUY'
        BEGIN
            DECLARE @hoan TABLE(MaChiTiet INT, MaSanPham INT, SoLuong BIGINT, PRIMARY KEY(MaChiTiet,MaSanPham));
            INSERT @hoan SELECT b.MaChiTiet,b.MaSanPham,SUM(CASE WHEN b.LoaiBienDong=N'Bán' THEN CONVERT(BIGINT,b.SoLuong) ELSE -CONVERT(BIGINT,b.SoLuong) END)
            FROM dbo.BIEN_DONG_KHO b JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet=b.MaChiTiet
            WHERE c.MaDonHang=@MaDonHang AND b.MaCumRap=@rap AND b.LoaiBienDong IN(N'Bán',N'Hoàn trả') GROUP BY b.MaChiTiet,b.MaSanPham;
            IF EXISTS(SELECT 1 FROM @hoan WHERE SoLuong<0) OR EXISTS(SELECT 1 FROM dbo.CHI_TIET_DON_HANG c WHERE c.MaDonHang=@MaDonHang AND NOT EXISTS(SELECT 1 FROM @hoan h WHERE h.MaChiTiet=c.MaChiTiet AND h.SoLuong>0))
                THROW 51020,N'Nhật ký tồn kho không hợp lệ.',1;
            DECLARE @tong TABLE(MaSanPham INT PRIMARY KEY,SoLuong BIGINT);
            INSERT @tong SELECT MaSanPham,SUM(SoLuong) FROM @hoan GROUP BY MaSanPham;
            DECLARE @sp INT=(SELECT MIN(MaSanPham) FROM @tong), @ton INT;
            WHILE @sp IS NOT NULL
            BEGIN
                SET @ton=NULL;
                SELECT @ton=SoLuongTon FROM dbo.TON_KHO WITH(UPDLOCK,HOLDLOCK) WHERE MaCumRap=@rap AND MaSanPham=@sp;
                IF @ton IS NULL OR (SELECT SoLuong FROM @tong WHERE MaSanPham=@sp)>2147483647-CONVERT(BIGINT,@ton)
                    THROW 51020,N'Không thể hoàn kho.',1;
                SELECT @sp=MIN(MaSanPham) FROM @tong WHERE MaSanPham>@sp;
            END;
            UPDATE k SET SoLuongTon=k.SoLuongTon+CONVERT(INT,h.SoLuong),NgayCapNhat=@luc FROM dbo.TON_KHO k JOIN @tong h ON h.MaSanPham=k.MaSanPham WHERE k.MaCumRap=@rap;
            INSERT dbo.BIEN_DONG_KHO(MaSanPham,MaCumRap,MaChiTiet,LoaiBienDong,SoLuong,ThoiGian,GhiChu)
            SELECT MaSanPham,@rap,MaChiTiet,N'Hoàn trả',CONVERT(INT,SoLuong),@luc,N'Hủy/hết hạn đơn bắp nước online' FROM @hoan WHERE SoLuong>0;
            UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã hủy' WHERE MaDonHang=@MaDonHang;
            UPDATE dbo.HOA_DON SET TrangThai=N'Đã hủy' WHERE MaHoaDon=@hd;
            UPDATE datve.DON_MON_ONLINE SET LyDoHuy=CASE WHEN @han<=@luc THEN 'HET_HAN' ELSE 'KHACH_HUY' END WHERE MaDonHang=@MaDonHang;
            SET @MaKetQua='OK';
        END;
        IF @tuMo=1 COMMIT;
    END TRY
    BEGIN CATCH
        IF @tuMo=1 AND XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_ChotDonMonOnline
    @MaDonHang INT,@MaHoaDon INT,@NgayLap DATETIME2(0),@MaGiaoDich VARCHAR(50),@PhuongThuc NVARCHAR(20),@SoTien DECIMAL(18,2),@MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    SET @MaKetQua='GIAO_DICH_KHONG_KHOP';
    IF @SoTien<=0 OR @PhuongThuc NOT IN(N'QR',N'Thẻ',N'Ví điện tử') RETURN;
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich;
        DECLARE @ttHD NVARCHAR(20),@tt NVARCHAR(20),@tong DECIMAL(18,2),@han DATETIME2(0),@luc DATETIME2(0);
        SELECT @ttHD=TrangThai,@tong=TongThanhToan FROM dbo.HOA_DON WITH(UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@MaHoaDon AND NgayLap=@NgayLap;
        SELECT @tt=d.TrangThai,@han=o.ThoiGianHetHan FROM dbo.DON_HANG_DICH_VU d WITH(UPDLOCK,HOLDLOCK)
        JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang WHERE d.MaDonHang=@MaDonHang AND d.MaHoaDon=@MaHoaDon;
        IF @tt IS NULL OR @ttHD IS NULL BEGIN ROLLBACK; RETURN; END;
        IF EXISTS(SELECT 1 FROM dbo.THANH_TOAN WHERE MaGiaoDich=@MaGiaoDich)
        BEGIN
            IF EXISTS(SELECT 1 FROM dbo.THANH_TOAN WHERE MaGiaoDich=@MaGiaoDich AND MaHoaDon=@MaHoaDon AND PhuongThuc=@PhuongThuc AND SoTien=@SoTien AND TrangThai=N'Thành công') SET @MaKetQua='DA_GHI_NHAN';
            COMMIT; RETURN;
        END;
        IF EXISTS(SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich=@MaGiaoDich)
        BEGIN
            IF EXISTS(SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich=@MaGiaoDich AND MaHoaDon=@MaHoaDon AND PhuongThuc=@PhuongThuc AND SoTienDaThu=@SoTien) SET @MaKetQua='DA_CHUYEN_HOAN';
            COMMIT; RETURN;
        END;
        SET @luc=quay.fn_BayGio();
        IF @tt=N'Chờ thanh toán' AND @han<=@luc
        BEGIN
            EXEC datve.sp_HuyDonMonOnline @MaDonHang,1,@MaKetQua OUTPUT;
            IF @MaKetQua<>'OK' BEGIN ROLLBACK; RETURN; END;
            SET @tt=N'Đã hủy'; SET @ttHD=N'Đã hủy';
        END;
        IF @tt=N'Đã hủy' AND @ttHD=N'Đã hủy'
        BEGIN
            INSERT dbo.HOAN_GIAO_DICH_TRE(MaGiaoDich,MaHoaDon,PhuongThuc,SoTienDaThu,ThoiGianTiepNhan) VALUES(@MaGiaoDich,@MaHoaDon,@PhuongThuc,@SoTien,@luc);
            SET @MaKetQua='DA_CHUYEN_HOAN';
        END
        ELSE IF @tt=N'Chờ thanh toán' AND @ttHD=N'Chờ thanh toán' AND @SoTien=@tong
            AND EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU WHERE MaDonHang=@MaDonHang AND MaKhachHang IS NOT NULL)
        BEGIN
            INSERT dbo.THANH_TOAN(MaHoaDon,PhuongThuc,SoTien,ThoiGianThanhToan,MaGiaoDich,TrangThai) VALUES(@MaHoaDon,@PhuongThuc,@SoTien,@luc,@MaGiaoDich,N'Thành công');
            UPDATE dbo.HOA_DON SET TrangThai=N'Đã thanh toán',NgayXuat=@luc WHERE MaHoaDon=@MaHoaDon;
            UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã thanh toán' WHERE MaDonHang=@MaDonHang;
            SET @MaKetQua='OK';
        END;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_DocDonMonOnline @MaKhachHang INT,@MaDonHang INT=NULL,@MaBiMatPhienHash VARBINARY(32)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT (SELECT TOP(50) d.MaDonHang,d.MaHoaDon,d.MaCumRap,r.TenCumRap,d.TrangThai,d.TongTien,d.ThoiGianDat,o.ThoiGianHetHan,o.LyDoHuy,
        quay.fn_BayGio() AS ThoiGianMayChu,h.NgayLap,d.MaKhachHang,
        CASE WHEN o.MaKhachHang IS NULL THEN o.HoTenNhan ELSE k.HoTen END AS TenKhachHang,
        CASE WHEN o.MaKhachHang IS NULL THEN o.DienThoaiNhan ELSE k.DienThoai END AS DienThoai,
        CASE WHEN o.MaKhachHang IS NULL THEN o.EmailNhan ELSE k.Email END AS Email,
        JSON_QUERY((SELECT c.MaSanPham,c.MaCombo,COALESCE(p.TenSanPham,b.TenCombo) AS Ten,c.SoLuong,c.DonGia,c.ThanhTien FROM dbo.CHI_TIET_DON_HANG c
            LEFT JOIN dbo.SAN_PHAM p ON p.MaSanPham=c.MaSanPham LEFT JOIN dbo.COMBO b ON b.MaCombo=c.MaCombo WHERE c.MaDonHang=d.MaDonHang ORDER BY c.MaChiTiet FOR JSON PATH)) AS DanhSachMon,
        JSON_QUERY((SELECT MaGiaoDich,SoTienDaThu,PhuongThuc,TrangThai,ThoiGianTiepNhan,ThoiGianHoan FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=d.MaHoaDon FOR JSON PATH)) AS HoanTien
        FROM dbo.DON_HANG_DICH_VU d JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang JOIN dbo.CUM_RAP r ON r.MaCumRap=d.MaCumRap JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon
        LEFT JOIN dbo.KHACH_HANG k ON k.MaKhachHang=d.MaKhachHang
        WHERE ((@MaKhachHang IS NOT NULL AND o.MaKhachHang=@MaKhachHang) OR (@MaKhachHang IS NULL AND o.MaBiMatPhienHash=@MaBiMatPhienHash))
        AND (@MaDonHang IS NULL OR d.MaDonHang=@MaDonHang) ORDER BY d.MaDonHang DESC FOR JSON PATH);
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_LuuKhachDonMonOnline
    @MaDonHang INT,@MaBiMatPhienHash VARBINARY(32),@HoTen NVARCHAR(100),@DienThoai VARCHAR(20),@Email VARCHAR(100)=NULL,@MaKetQua VARCHAR(32) OUTPUT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    SET @MaKetQua='KHONG_TIM_THAY_DON';
    DECLARE @hd INT,@kh INT,@tt NVARCHAR(20),@han DATETIME2(0);
    SELECT @hd=d.MaHoaDon FROM dbo.DON_HANG_DICH_VU d JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang
    WHERE d.MaDonHang=@MaDonHang AND o.MaKhachHang IS NULL AND o.MaBiMatPhienHash=@MaBiMatPhienHash;
    IF @hd IS NULL RETURN;
    BEGIN TRY
        BEGIN TRANSACTION;
        SELECT @tt=TrangThai FROM dbo.HOA_DON WITH(UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@hd;
        SELECT @han=o.ThoiGianHetHan FROM dbo.DON_HANG_DICH_VU d WITH(UPDLOCK,HOLDLOCK) JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang
        WHERE d.MaDonHang=@MaDonHang AND d.TrangThai=N'Chờ thanh toán' AND o.MaKhachHang IS NULL AND o.MaBiMatPhienHash=@MaBiMatPhienHash;
        IF @tt<>N'Chờ thanh toán' OR @han IS NULL OR @han<=quay.fn_BayGio()
        BEGIN SET @MaKetQua='DON_KHONG_CHO_THANH_TOAN'; ROLLBACK; RETURN; END;
        EXEC datve.sp_XacDinhHoacTaoKhachVangLai @HoTenClean=@HoTen,@DienThoaiClean=@DienThoai,@EmailClean=@Email,@MaKhachHang=@kh OUTPUT,@MaKetQua=@MaKetQua OUTPUT;
        IF @MaKetQua<>'OK' BEGIN ROLLBACK; RETURN; END;
        UPDATE dbo.DON_HANG_DICH_VU SET MaKhachHang=@kh WHERE MaDonHang=@MaDonHang;
        UPDATE datve.DON_MON_ONLINE SET HoTenNhan=@HoTen,DienThoaiNhan=@DienThoai,EmailNhan=@Email WHERE MaDonHang=@MaDonHang;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO

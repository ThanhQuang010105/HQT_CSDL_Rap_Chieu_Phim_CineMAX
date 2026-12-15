USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Một lần xem trước hoặc xác nhận chỉ xử lý các vé của một phiếu Online.
-- MaBaoGia ràng buộc danh sách, giao dịch gốc và số tiền từng vé, không phải mã phân quyền.
CREATE OR ALTER PROCEDURE datve.sp_HuyVe
    @MaDatVe INT,
    @DanhSachVe quay.DanhSachMa READONLY,
    @MaKhachHang INT = NULL,
    @MaBiMatPhienHash VARBINARY(32) = NULL,
    @XacNhan BIT = 0,
    @MaBaoGia BINARY(32) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @Kq VARCHAR(40) = 'OK', @TuMoGiaoTac BIT = IIF(@@TRANCOUNT=0,1,0),
            @SoVe INT = (SELECT COUNT(*) FROM @DanhSachVe), @Hd INT, @Suat INT,
            @MaThu INT, @MaGD VARCHAR(50), @PhuongThuc NVARCHAR(20), @SoTien DECIMAL(18,2),
            @NgayLap DATETIME2(0), @BatDau DATETIME2(0), @LucNay DATETIME2(0),
            @TrangThai NVARCHAR(30), @TrangThaiHD NVARCHAR(30), @Tong DECIMAL(18,2),
            @Phong INT, @BaoGia BINARY(32), @GhiLai BIT=0;
    DECLARE @Ve TABLE (
        MaVe INT PRIMARY KEY, MaGhe INT, TrangThai NVARCHAR(30), TienThucTra DECIMAL(18,2),
        MaHoanTien INT, LoaiHuy NVARCHAR(30), TienPhat DECIMAL(18,2), TienHoan DECIMAL(18,2)
    );

    IF datve.fn_CoQuyenPhieuOnline(@MaDatVe,@MaKhachHang,@MaBiMatPhienHash)=0
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua;
        RETURN;
    END;
    IF @SoVe=0 OR @XacNhan IS NULL OR (@XacNhan=1 AND @MaBaoGia IS NULL)
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua;
        RETURN;
    END;

    -- Chỉ định vị trước khi khóa. Lấy lại phiếu và đối chiếu khoản thu dưới khóa.
    SELECT @Hd=d.MaHoaDon, @MaGD=t.MaGiaoDich
    FROM dbo.DAT_VE d
    LEFT JOIN dbo.THANH_TOAN t ON t.MaHoaDon=d.MaHoaDon AND t.TrangThai=N'Thành công'
    WHERE d.MaDatVe=@MaDatVe AND d.KenhDat=N'Online';
    SELECT TOP(1) @Suat=MaSuatChieu FROM dbo.VE WHERE MaDatVe=@MaDatVe ORDER BY MaVe;

    BEGIN TRY
        IF @TuMoGiaoTac=1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION HuyVeOnline;

        IF @MaGD IS NOT NULL EXEC quay.sp_KhoaMaGiaoDich @MaGD;
        -- Đọc suất trước hóa đơn như luồng sự cố TV1. Giữ khóa đọc để không đổi phòng giữa chừng.
        SELECT @BatDau=ThoiGianBatDau, @Phong=MaPhong FROM dbo.SUAT_CHIEU WITH (HOLDLOCK)
        WHERE MaSuatChieu=@Suat AND TrangThai=N'Mở bán';
        SELECT @TrangThaiHD=TrangThai, @NgayLap=NgayLap, @Tong=TongThanhToan
        FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@Hd;
        SELECT @TrangThai=TrangThai FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK)
        WHERE MaDatVe=@MaDatVe AND MaHoaDon=@Hd AND KenhDat=N'Online';

        IF @TrangThai IS NULL OR datve.fn_CoQuyenPhieuOnline(@MaDatVe,@MaKhachHang,@MaBiMatPhienHash)=0
            SET @Kq='KHONG_CO_QUYEN';
        ELSE IF @TrangThaiHD<>N'Đã thanh toán'
            SET @Kq='PHIEU_CHUA_THANH_TOAN';

        IF @Kq='OK'
        BEGIN
            SELECT @MaThu=MaThanhToan, @PhuongThuc=PhuongThuc, @SoTien=SoTien
            FROM dbo.THANH_TOAN WITH (HOLDLOCK)
            WHERE MaHoaDon=@Hd AND TrangThai=N'Thành công'
              AND ((PhuongThuc=N'Tiền mặt' AND MaGiaoDich IS NULL AND @MaGD IS NULL)
                OR (PhuongThuc<>N'Tiền mặt' AND MaGiaoDich=@MaGD AND LEN(@MaGD)>0));
            IF @@ROWCOUNT<>1 OR @SoTien<>@Tong SET @Kq='GIAO_DICH_KHONG_KHOP';
        END;

        IF @Kq='OK'
        BEGIN
            INSERT @Ve
            SELECT v.MaVe,v.MaGhe,v.TrangThai,v.TienThucTra,h.MaHoanTien,h.LoaiHuy,h.TienPhat,h.TienHoan
            FROM @DanhSachVe ds
            JOIN dbo.VE v WITH (UPDLOCK,HOLDLOCK) ON v.MaVe=ds.Ma
            LEFT JOIN dbo.HOAN_TIEN h ON h.MaVe=v.MaVe
            WHERE v.MaDatVe=@MaDatVe AND v.MaSuatChieu=@Suat;
            IF @@ROWCOUNT<>@SoVe SET @Kq='VE_KHONG_HOP_LE';
            ELSE IF @MaBaoGia IS NOT NULL AND @SoVe=(
                SELECT COUNT(*) FROM @Ve v JOIN dbo.HOAN_TIEN h ON h.MaHoanTien=v.MaHoanTien
                WHERE v.TrangThai=N'Đã hủy' AND h.MaThanhToan=@MaThu AND h.MaNhanVien IS NULL
                  AND v.LoaiHuy IN (N'Hủy sớm',N'Hủy muộn'))
                SET @GhiLai=1;
            ELSE IF @TrangThai<>N'Đã thanh toán' OR @Phong IS NULL OR EXISTS (
                SELECT 1 FROM @Ve v JOIN dbo.GHE g ON g.MaGhe=v.MaGhe
                WHERE v.TrangThai<>N'Đã xuất' OR v.MaHoanTien IS NOT NULL OR g.MaPhong<>@Phong)
                SET @Kq='VE_KHONG_THE_HUY';
        END;

        -- Nếu đang đợi ghế, cần xét lại mốc phí sau khi đợi xong. Việc đổi trạng thái do TV1 thực hiện.
        IF @Kq='OK' AND @XacNhan=1 AND @GhiLai=0
        BEGIN
            DECLARE @GheKhoa INT=(SELECT MIN(MaGhe) FROM @Ve), @TrangThaiGhe TINYINT;
            WHILE @GheKhoa IS NOT NULL
            BEGIN
                SET @TrangThaiGhe=NULL;
                SELECT @TrangThaiGhe=TrangThaiGhe
                FROM dbo.TRANG_THAI_GHE WITH (UPDLOCK, ROWLOCK)
                WHERE MaSuatChieu=@Suat AND MaGhe=@GheKhoa;
                IF ISNULL(@TrangThaiGhe,0)<>2 SET @Kq='TRA_GHE_THAT_BAI';
                SET @GheKhoa=(SELECT MIN(MaGhe) FROM @Ve WHERE MaGhe>@GheKhoa);
            END;
        END;

        IF @Kq='OK' AND @GhiLai=0
        BEGIN
            SET @LucNay=quay.fn_BayGio();
            IF @LucNay>=@BatDau SET @Kq='SUAT_DA_BAT_DAU';
            ELSE
                UPDATE v SET LoaiHuy=p.LoaiHuy,TienPhat=p.TienPhat,TienHoan=p.TienHoan
                FROM @Ve v CROSS APPLY quay.fn_TinhPhatHuyVe(v.TienThucTra,@BatDau,@LucNay) p;
        END;

        IF @Kq='OK'
        BEGIN
            SELECT @BaoGia=HASHBYTES('SHA2_256',CONCAT(@MaDatVe,':',@Hd,':',@MaThu,':',@MaGD,':',
                @PhuongThuc,':',@SoTien,':',CONVERT(VARCHAR(19),@NgayLap,126),':',STRING_AGG(CONVERT(NVARCHAR(MAX),
                    CONCAT(MaVe,':',LoaiHuy,':',TienPhat,':',TienHoan)),',') WITHIN GROUP (ORDER BY MaVe)))
            FROM @Ve;
            IF @MaBaoGia IS NOT NULL AND @BaoGia<>@MaBaoGia SET @Kq='BAO_GIA_DA_THAY_DOI';
        END;

        IF @Kq='OK' AND @XacNhan=1 AND @GhiLai=0
        BEGIN
            UPDATE v SET TrangThai=N'Đã hủy'
            FROM dbo.VE v JOIN @Ve c ON c.MaVe=v.MaVe
            JOIN dbo.DAT_VE d ON d.MaDatVe=v.MaDatVe
            WHERE d.MaDatVe=@MaDatVe AND d.KenhDat=N'Online' AND v.TrangThai=N'Đã xuất';
            IF @@ROWCOUNT<>@SoVe THROW 51041, N'Số vé thay đổi trong giao tác hủy.', 1;

            INSERT dbo.HOAN_TIEN(MaVe,MaThanhToan,MaNhanVien,ThoiGianHuy,LoaiHuy,TienPhat,TienHoan,TrangThai,ThoiGianHoan)
            SELECT MaVe,@MaThu,NULL,@LucNay,LoaiHuy,TienPhat,TienHoan,
                   IIF(TienHoan>0,N'Chờ hoàn tiền',N'Đã hoàn tiền'),IIF(TienHoan=0,@LucNay,NULL)
            FROM @Ve;

            DECLARE @Ghe rap.DanhSachGheGiu, @Tra VARCHAR(32), @SoTra INT;
            INSERT @Ghe (MaGhe) SELECT MaGhe FROM @Ve;
            EXEC rap.sp_TraGhe @MaSuatChieu=@Suat, @DanhSachGhe=@Ghe, @TrangThaiHopLe=2,
                @MaKetQua=@Tra OUTPUT,@SoGheDaTra=@SoTra OUTPUT,@TraVeResultSet=0;
            IF ISNULL(@Tra,'')<>'OK' OR ISNULL(@SoTra,0)<>@SoVe SET @Kq='TRA_GHE_THAT_BAI';
            ELSE
            BEGIN
                UPDATE dbo.DAT_VE SET TrangThai=N'Đã hủy'
                WHERE MaDatVe=@MaDatVe AND KenhDat=N'Online' AND TrangThai=N'Đã thanh toán'
                  AND NOT EXISTS (SELECT 1 FROM dbo.VE WHERE MaDatVe=@MaDatVe AND TrangThai<>N'Đã hủy');
                UPDATE v SET MaHoanTien=h.MaHoanTien FROM @Ve v JOIN dbo.HOAN_TIEN h ON h.MaVe=v.MaVe;
            END;
        END;

        IF @Kq<>'OK'
        BEGIN
            IF @TuMoGiaoTac=1 ROLLBACK TRANSACTION;
            ELSE ROLLBACK TRANSACTION HuyVeOnline;
            SELECT @Kq AS MaKetQua;
            RETURN;
        END;
        IF @TuMoGiaoTac=1 COMMIT TRANSACTION;
        SELECT IIF(@GhiLai=1,'DA_HUY','OK') AS MaKetQua,@BaoGia AS MaBaoGia,@Hd AS MaHoaDon,
               @NgayLap AS NgayLap,@MaThu AS MaThanhToan,@MaGD AS MaGiaoDich,@PhuongThuc AS PhuongThuc,@SoTien AS SoTien;
        SELECT MaVe,TienThucTra,LoaiHuy,TienPhat,TienHoan,MaHoanTien FROM @Ve ORDER BY MaVe;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac=1 AND XACT_STATE()<>0 ROLLBACK TRANSACTION;
        ELSE IF @TuMoGiaoTac=0 AND XACT_STATE()=1 ROLLBACK TRANSACTION HuyVeOnline;
        THROW;
    END CATCH;
END;
GO

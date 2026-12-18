USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Chỉ sửa vé chưa xuất của một phiếu đang giữ. Không thay đổi mốc hết hạn.
CREATE OR ALTER PROCEDURE datve.sp_CapNhatGheGiuOnline
    @MaDatVe INT,
    @MaGhe INT,
    @Giu BIT,
    @MaKhachHang INT = NULL,
    @MaBiMatPhienHash VARBINARY(32) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    DECLARE @Kq VARCHAR(32) = 'OK', @Trung NVARCHAR(500) = NULL;
    IF ISNULL(@MaGhe, 0) <= 0 OR @Giu IS NULL
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua, @Trung AS DanhSachGheTrung;
        RETURN;
    END;
    IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 0
    BEGIN
        SELECT 'KHONG_CO_QUYEN' AS MaKetQua, @Trung AS DanhSachGheTrung;
        RETURN;
    END;
    DECLARE @Hd INT, @Kh INT, @Suat INT, @Han DATETIME2(0), @TrangThai NVARCHAR(30),
            @TrangThaiHD NVARCHAR(20), @The INT, @SoVe INT, @Ve INT;
    SELECT @Hd = MaHoaDon, @Kh = MaKhachHang FROM dbo.DAT_VE WHERE MaDatVe = @MaDatVe;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @Kh IS NOT NULL
        BEGIN
            DECLARE @TaiKhoan NVARCHAR(20);
            SELECT @TaiKhoan = TrangThaiTaiKhoan FROM dbo.KHACH_HANG WITH (UPDLOCK, ROWLOCK) WHERE MaKhachHang = @Kh;
            IF @TaiKhoan <> N'Hoạt động' SET @Kq = 'TAI_KHOAN_BI_KHOA';
        END;
        SELECT @TrangThaiHD = TrangThai, @The = MaThe FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @Hd;
        SELECT @TrangThai = TrangThai, @Han = ThoiGianHetHan
        FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK) WHERE MaDatVe = @MaDatVe AND MaHoaDon = @Hd;

        DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), DATEADD(HOUR, 7, SYSUTCDATETIME()));
        IF datve.fn_CoQuyenPhieuOnline(@MaDatVe, @MaKhachHang, @MaBiMatPhienHash) = 0 SET @Kq = 'KHONG_CO_QUYEN';
        ELSE IF @TrangThai = N'Đã thanh toán' OR @TrangThaiHD = N'Đã thanh toán' SET @Kq = 'PHIEU_DA_THANH_TOAN';
        ELSE IF @TrangThai <> N'Đang giữ chỗ' OR @TrangThaiHD <> N'Chờ thanh toán' OR @Han <= @LucNay SET @Kq = 'PHIEU_HET_HAN';
        ELSE IF EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @Hd AND TrangThai <> N'Đã hủy')
            SET @Kq = 'DA_CO_MON_KEM';
        ELSE IF EXISTS (SELECT 1 FROM dbo.THANH_TOAN WITH (HOLDLOCK) WHERE MaHoaDon = @Hd AND TrangThai = N'Thành công')
            SET @Kq = 'PHIEU_DA_THANH_TOAN';

        SELECT @SoVe = COUNT(*), @Suat = MIN(MaSuatChieu)
        FROM dbo.VE WITH (UPDLOCK, HOLDLOCK) WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';
        SELECT @Ve = MaVe FROM dbo.VE WHERE MaDatVe = @MaDatVe AND MaGhe = @MaGhe AND TrangThai = N'Chưa xuất';
        IF @Kq = 'OK' AND (@SoVe = 0 OR EXISTS (
            SELECT 1 FROM dbo.VE WHERE MaDatVe = @MaDatVe AND (TrangThai <> N'Chưa xuất' OR MaSuatChieu <> @Suat)
        )) SET @Kq = 'PHIEU_HET_HAN';

        DECLARE @BatDau DATETIME2(0), @Gia DECIMAL(18,2), @Phong INT, @Moc DATETIME2(0),
                @TrangThaiSuat NVARCHAR(20), @TrangThaiPhong NVARCHAR(20);
        SELECT @BatDau = sc.ThoiGianBatDau, @Gia = bg.GiaVe, @Phong = pc.MaPhong,
               @Moc = sc.ThoiGianHetHanDangKy, @TrangThaiSuat = sc.TrangThai, @TrangThaiPhong = pc.TrangThai
        FROM dbo.SUAT_CHIEU sc WITH (HOLDLOCK)
        JOIN dbo.PHONG_CHIEU pc WITH (HOLDLOCK) ON pc.MaPhong = sc.MaPhong
        JOIN dbo.BANG_GIA bg WITH (HOLDLOCK) ON bg.MaGia = sc.MaGia
        WHERE sc.MaSuatChieu = @Suat;
        DECLARE @DongBan INT = COALESCE((SELECT CONVERT(INT,GiaTri) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo='PhutDongBanTruocGio'),15);
        IF @Kq = 'OK' AND @Giu = 1 AND (@TrangThaiSuat <> N'Mở bán' OR @TrangThaiPhong = N'Bảo trì'
            OR @LucNay >= @Moc OR @LucNay >= DATEADD(MINUTE,-@DongBan,@BatDau)) SET @Kq = 'SUAT_DA_DONG_BAN';

        IF @Kq = 'OK' AND @Giu = 1 AND @Ve IS NULL
        BEGIN
            DECLARE @ToiDa INT = COALESCE((SELECT CONVERT(INT,GiaTri) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo='VeToiDaMoiNgay'),6),
                    @DaDat INT = 0, @Ngay DATE = CONVERT(DATE,@BatDau);
            IF @Kh IS NOT NULL EXEC datve.sp_DemVeHopLeTrongNgay @Kh,@Ngay,@LucNay,@MaDatVe,@DaDat OUTPUT;
            IF @DaDat + @SoVe + 1 > @ToiDa SET @Kq = 'VUOT_HAN_MUC_VE';
            DECLARE @TyLe DECIMAL(4,2) = 0;
            IF @Kq = 'OK' AND @The IS NOT NULL
            BEGIN
                SET @TyLe = NULL;
                SELECT @TyLe = lt.TyLeGiam FROM dbo.THE_UU_DAI t WITH (HOLDLOCK)
                JOIN dbo.LOAI_THE lt WITH (HOLDLOCK) ON lt.MaLoaiThe = t.MaLoaiThe
                WHERE t.MaThe = @The AND t.MaKhachHang = @Kh AND t.TrangThai = N'Còn hiệu lực'
                    AND CONVERT(DATE,@LucNay) BETWEEN t.NgayBatDau AND t.NgayKetThuc;
                IF @TyLe IS NULL SET @Kq = 'THE_UU_DAI_KHONG_HOP_LE';
            END;
            IF @Kq = 'OK'
            BEGIN
                DECLARE @GheThem rap.DanhSachGheGiu;
                INSERT @GheThem VALUES (@MaGhe);
                EXEC rap.sp_GiuGhe @Suat,@GheThem,@Kq OUTPUT,@Trung OUTPUT,0;
                IF @Kq = 'OK'
                BEGIN
                    DECLARE @Vip DECIMAL(18,2) = COALESCE((SELECT CONVERT(DECIMAL(18,2),GiaTri) FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo='PhuThuGheVIP'),20000),
                            @Doi DECIMAL(18,4) = COALESCE((SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WITH (HOLDLOCK) WHERE TenThamSo='HeSoGheDoi'),2);
                    SELECT @Gia = CASE LoaiGhe WHEN N'VIP' THEN @Gia + @Vip WHEN N'Đôi' THEN ROUND(@Gia * @Doi,0) ELSE @Gia END
                    FROM dbo.GHE WHERE MaGhe = @MaGhe AND MaPhong = @Phong;
                    INSERT dbo.VE(MaDatVe,MaSuatChieu,MaGhe,GiaVeApDung,TienThucTra,TrangThai)
                    VALUES (@MaDatVe,@Suat,@MaGhe,@Gia,@Gia-ROUND(@Gia*@TyLe,0),N'Chưa xuất');
                END;
            END;
        END;
        IF @Kq = 'OK' AND @Giu = 0 AND @Ve IS NOT NULL
        BEGIN
            IF @SoVe = 1
            BEGIN
                DECLARE @SoHuy INT = 0;
                EXEC datve.sp_DonDepGiuChoHetHan @MaDatVe=@MaDatVe,@HuyChuDong=1,
                    @SoPhieuDaXuLy=@SoHuy OUTPUT,@MaKetQua=@Kq OUTPUT,@TraVeResultSet=0;
                IF @Kq = 'OK' AND @SoHuy = 1 SET @Kq = 'DA_HUY';
                ELSE SET @Kq = 'THU_LAI';
            END
            ELSE
            BEGIN
                DECLARE @GheTra rap.DanhSachGheGiu, @SoTra INT;
                INSERT @GheTra VALUES (@MaGhe);
                EXEC rap.sp_TraGhe @Suat,@GheTra,1,@Kq OUTPUT,@SoTra OUTPUT,0;
                IF @Kq = 'OK' AND @SoTra <> 1 SET @Kq = 'THU_LAI';
                -- Ghế giữ tạm chưa xuất vé, chưa có giao dịch hoặc hoàn tiền.
                IF @Kq = 'OK' DELETE dbo.VE WHERE MaVe = @Ve AND TrangThai = N'Chưa xuất';
            END;
        END;

        IF @Kq = 'OK' AND @Han <= CONVERT(DATETIME2(0),DATEADD(HOUR,7,SYSUTCDATETIME())) SET @Kq='PHIEU_HET_HAN';
        IF @Kq = 'OK'
        BEGIN
            UPDATE h SET TongTienGoc = t.Goc, TongGiam = t.Goc-t.ThucTra, TongThanhToan = t.ThucTra
            FROM dbo.HOA_DON h CROSS APPLY (
                SELECT SUM(GiaVeApDung) Goc, SUM(TienThucTra) ThucTra FROM dbo.VE WHERE MaDatVe=@MaDatVe AND TrangThai=N'Chưa xuất'
            ) t WHERE h.MaHoaDon = @Hd;
            COMMIT;
            EXEC datve.sp_DocChiTietPhieuDat @MaDatVe = @MaDatVe, @MaKhachHang = NULL;
            RETURN;
        END;
        IF @Kq = 'DA_HUY' COMMIT;
        ELSE ROLLBACK;
        SELECT @Kq AS MaKetQua, @Trung AS DanhSachGheTrung;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        IF ERROR_NUMBER() IN (1205,1222,2601,2627)
        BEGIN
            SELECT 'THU_LAI' AS MaKetQua, @Trung AS DanhSachGheTrung;
            RETURN;
        END;
        THROW;
    END CATCH;
END;
GO

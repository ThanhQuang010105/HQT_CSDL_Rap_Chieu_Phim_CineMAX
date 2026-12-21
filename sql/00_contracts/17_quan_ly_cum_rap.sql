USE CineMaxDB;
GO
IF COL_LENGTH('dbo.PHONG_CHIEU','PhienBan') IS NULL ALTER TABLE dbo.PHONG_CHIEU ADD PhienBan ROWVERSION;
GO
-- Existing cinemas retain their operational status. New ones start in preparation.
IF COL_LENGTH('dbo.CUM_RAP', 'TrangThai') IS NULL
BEGIN
    ALTER TABLE dbo.CUM_RAP ADD TrangThai NVARCHAR(30) NOT NULL
        CONSTRAINT DF_CUM_RAP_TrangThai DEFAULT N'Đang hoạt động' WITH VALUES;
    ALTER TABLE dbo.CUM_RAP DROP CONSTRAINT DF_CUM_RAP_TrangThai;
    EXEC(N'ALTER TABLE dbo.CUM_RAP ADD CONSTRAINT DF_CUM_RAP_TrangThai DEFAULT N''Chuẩn bị vận hành'' FOR TrangThai;');
    EXEC(N'ALTER TABLE dbo.CUM_RAP ADD CONSTRAINT CK_CUM_RAP_TrangThai CHECK
        (TrangThai IN (N''Chuẩn bị vận hành'', N''Đang hoạt động'', N''Tạm ngừng hoạt động'', N''Ngừng hoạt động''));');
END;
IF COL_LENGTH('dbo.CUM_RAP', 'DienThoai') IS NULL ALTER TABLE dbo.CUM_RAP ADD DienThoai VARCHAR(20) NULL;
IF COL_LENGTH('dbo.CUM_RAP', 'Email') IS NULL ALTER TABLE dbo.CUM_RAP ADD Email NVARCHAR(254) NULL;
IF COL_LENGTH('dbo.CUM_RAP', 'NgayKhaiTruong') IS NULL ALTER TABLE dbo.CUM_RAP ADD NgayKhaiTruong DATE NULL;
IF COL_LENGTH('dbo.CUM_RAP', 'NgayTao') IS NULL ALTER TABLE dbo.CUM_RAP ADD NgayTao DATETIME2(0) NOT NULL CONSTRAINT DF_CR_NgayTao DEFAULT SYSUTCDATETIME() WITH VALUES;
IF COL_LENGTH('dbo.CUM_RAP', 'PhienBan') IS NULL ALTER TABLE dbo.CUM_RAP ADD PhienBan ROWVERSION;
IF COL_LENGTH('dbo.CUM_RAP', 'MaAnhDaiDien') IS NULL ALTER TABLE dbo.CUM_RAP ADD MaAnhDaiDien INT NULL CONSTRAINT FK_CR_Anh REFERENCES dbo.TEP_ANH(MaAnh);
IF COL_LENGTH('dbo.CUM_RAP', 'KhoaTao') IS NULL ALTER TABLE dbo.CUM_RAP ADD KhoaTao UNIQUEIDENTIFIER NULL;
IF OBJECT_ID('dbo.CK_CUM_RAP_ThanhPho', 'C') IS NOT NULL ALTER TABLE dbo.CUM_RAP DROP CONSTRAINT CK_CUM_RAP_ThanhPho;
GO
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.CUM_RAP') AND name='UX_CR_KhoaTao')
    CREATE UNIQUE INDEX UX_CR_KhoaTao ON dbo.CUM_RAP(KhoaTao) WHERE KhoaTao IS NOT NULL;
GO
IF OBJECT_ID('dbo.LICH_SU_CUM_RAP', 'U') IS NULL
CREATE TABLE dbo.LICH_SU_CUM_RAP (
    MaLichSu BIGINT IDENTITY PRIMARY KEY, MaCumRap INT NOT NULL REFERENCES dbo.CUM_RAP(MaCumRap),
    MaNhanVien INT NOT NULL REFERENCES dbo.NHAN_VIEN(MaNhanVien),
    NoiDung NVARCHAR(500) NOT NULL, ThoiGian DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
CREATE OR ALTER PROCEDURE dbo.sp_QuyenQuanTriCumRap @MaQuanTri INT AS
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanTri AND LoaiNV=N'Quản trị hệ thống'
        AND TrangThai=N'Đang làm' AND TrangThaiTaiKhoan=N'Hoạt động')
        THROW 51201, N'Không có quyền quản trị cụm rạp.', 1;
END;
GO
CREATE OR ALTER VIEW dbo.v_TongQuanCumRap AS
SELECT c.*, a.ObjectKey,
    (SELECT COUNT(*) FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap=c.MaCumRap) SoPhong,
    (SELECT COUNT(*) FROM dbo.GHE g JOIN dbo.PHONG_CHIEU p ON p.MaPhong=g.MaPhong WHERE p.MaCumRap=c.MaCumRap) SoGhe,
    (SELECT COUNT(*) FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap=c.MaCumRap AND p.TrangThai=N'Sẵn sàng'
        AND EXISTS (SELECT 1 FROM dbo.GHE g WHERE g.MaPhong=p.MaPhong AND g.TrangThai=N'Hoạt động')) SoPhongSanSang,
    (SELECT COUNT(*) FROM dbo.NHAN_VIEN n WHERE n.MaCumRapQuanLy=c.MaCumRap AND n.TrangThai=N'Đang làm') SoNhanVien,
    (SELECT TOP(1) n.MaNhanVien FROM dbo.NHAN_VIEN n WHERE n.MaCumRapQuanLy=c.MaCumRap AND n.LoaiNV=N'Quản lý'
        AND n.TrangThai=N'Đang làm' ORDER BY n.MaNhanVien) MaQuanLy,
    (SELECT TOP(1) n.HoTen FROM dbo.NHAN_VIEN n WHERE n.MaCumRapQuanLy=c.MaCumRap AND n.LoaiNV=N'Quản lý'
        AND n.TrangThai=N'Đang làm' ORDER BY n.MaNhanVien) TenQuanLy,
    CONVERT(BIT, CASE WHEN EXISTS (SELECT 1 FROM dbo.NHAN_VIEN n WHERE n.MaCumRapQuanLy=c.MaCumRap
        AND n.LoaiNV=N'Quản lý' AND n.TrangThai=N'Đang làm' AND n.TrangThaiTaiKhoan=N'Hoạt động') THEN 1 ELSE 0 END) QuanLyHopLe
FROM dbo.CUM_RAP c LEFT JOIN dbo.TEP_ANH a ON a.MaAnh=c.MaAnhDaiDien;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DocCumRapQuanTri @MaQuanTri INT, @MaCumRap INT=NULL AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    SELECT (SELECT MaCumRap maCumRap, TenCumRap tenCumRap, ThanhPho thanhPho, DiaChi diaChi,
        DienThoai dienThoai, Email email, NgayKhaiTruong ngayKhaiTruong, NgayTao ngayTao,
        TrangThai trangThai, ObjectKey objectKey, PhienBan phienBan,
        SoPhong soPhong, SoGhe soGhe, SoPhongSanSang soPhongSanSang, SoNhanVien soNhanVien,
        MaQuanLy maQuanLy, TenQuanLy tenQuanLy, QuanLyHopLe quanLyHopLe,
        JSON_QUERY(COALESCE(CASE WHEN @MaCumRap IS NOT NULL THEN (SELECT p.MaPhong maPhong, p.TenPhong tenPhong,
            p.LoaiPhong loaiPhong, p.TrangThai trangThai, p.PhienBan phienBan, (SELECT COUNT(*) FROM dbo.GHE g WHERE g.MaPhong=p.MaPhong) soGhe
            FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap=c.MaCumRap FOR JSON PATH) ELSE '[]' END, N'[]')) phongChieu,
        JSON_QUERY(COALESCE(CASE WHEN @MaCumRap IS NOT NULL THEN (SELECT n.MaNhanVien maNhanVien, n.HoTen hoTen,
            n.LoaiNV loaiNV, n.TrangThai trangThai FROM dbo.NHAN_VIEN n WHERE n.MaCumRapQuanLy=c.MaCumRap FOR JSON PATH) ELSE '[]' END, N'[]')) nhanVien,
        JSON_QUERY(COALESCE(CASE WHEN @MaCumRap IS NOT NULL THEN (SELECT l.NoiDung noiDung, l.ThoiGian thoiGian, n.HoTen nguoiThucHien
            FROM dbo.LICH_SU_CUM_RAP l JOIN dbo.NHAN_VIEN n ON n.MaNhanVien=l.MaNhanVien
            WHERE l.MaCumRap=c.MaCumRap ORDER BY l.MaLichSu DESC FOR JSON PATH) ELSE '[]' END, N'[]')) lichSu
        FROM dbo.v_TongQuanCumRap c WHERE @MaCumRap IS NULL OR c.MaCumRap=@MaCumRap
        ORDER BY c.MaCumRap FOR JSON PATH, INCLUDE_NULL_VALUES);
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DocQuanLyCumRap @MaQuanTri INT AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    SELECT (SELECT MaNhanVien maNhanVien, HoTen hoTen, MaCumRapQuanLy maCumRapQuanLy, TrangThaiTaiKhoan trangThaiTaiKhoan
        FROM dbo.NHAN_VIEN WHERE LoaiNV=N'Quản lý' AND TrangThai=N'Đang làm' ORDER BY HoTen FOR JSON PATH, INCLUDE_NULL_VALUES);
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_LuuCumRapQuanTri
    @MaQuanTri INT, @MaCumRap INT=NULL, @TenCumRap NVARCHAR(100), @ThanhPho NVARCHAR(30), @DiaChi NVARCHAR(200),
    @DienThoai VARCHAR(20)=NULL, @Email NVARCHAR(254)=NULL, @NgayKhaiTruong DATE=NULL,
    @MaQuanLy INT=NULL, @PhienBan BINARY(8)=NULL, @KhoaTao UNIQUEIDENTIFIER=NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    IF LEN(TRIM(@TenCumRap))=0 OR LEN(TRIM(@ThanhPho))=0 OR LEN(TRIM(@DiaChi))=0
        THROW 51202, N'Tên rạp, tỉnh/thành và địa chỉ là bắt buộc.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @MaCumRap IS NULL AND @KhoaTao IS NOT NULL
        BEGIN
            DECLARE @DaTao INT=(SELECT MaCumRap FROM dbo.CUM_RAP WITH(UPDLOCK,HOLDLOCK) WHERE KhoaTao=@KhoaTao);
            IF @DaTao IS NOT NULL BEGIN COMMIT; SELECT @DaTao; RETURN; END;
        END;
        IF @MaCumRap IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WITH(UPDLOCK,HOLDLOCK)
            WHERE MaCumRap=@MaCumRap AND PhienBan=@PhienBan)
            THROW 51203, N'Cụm rạp đã thay đổi hoặc không còn tồn tại. Hãy tải lại.', 1;
        IF @MaQuanLy IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WITH(UPDLOCK,HOLDLOCK)
            WHERE MaNhanVien=@MaQuanLy AND LoaiNV=N'Quản lý' AND TrangThai=N'Đang làm'
                AND (MaCumRapQuanLy IS NULL OR MaCumRapQuanLy=@MaCumRap))
            THROW 51204, N'Quản lý đã được phân công tại rạp khác hoặc không còn hợp lệ.', 1;
        IF EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE MaCumRap=@MaCumRap AND TrangThai=N'Đang hoạt động')
            AND NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanLy AND TrangThaiTaiKhoan=N'Hoạt động')
            THROW 51204, N'Rạp đang hoạt động phải có quản lý với tài khoản hoạt động.', 1;
        DECLARE @Moi BIT=IIF(@MaCumRap IS NULL,1,0);
        DECLARE @DoiQuanLy BIT=CASE WHEN EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaCumRapQuanLy=@MaCumRap
            AND LoaiNV=N'Quản lý' AND (@MaQuanLy IS NULL OR MaNhanVien<>@MaQuanLy))
            OR (@MaQuanLy IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanLy AND MaCumRapQuanLy=@MaCumRap)) THEN 1 ELSE 0 END;
        IF @Moi=1
        BEGIN
            INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,DienThoai,Email,NgayKhaiTruong,TrangThai,KhoaTao)
            VALUES(TRIM(@TenCumRap),TRIM(@ThanhPho),TRIM(@DiaChi),@DienThoai,@Email,@NgayKhaiTruong,N'Chuẩn bị vận hành',@KhoaTao);
            SET @MaCumRap=CONVERT(INT,SCOPE_IDENTITY());
        END
        ELSE UPDATE dbo.CUM_RAP SET TenCumRap=TRIM(@TenCumRap),ThanhPho=TRIM(@ThanhPho),DiaChi=TRIM(@DiaChi),
            DienThoai=@DienThoai,Email=@Email,NgayKhaiTruong=@NgayKhaiTruong WHERE MaCumRap=@MaCumRap;
        UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=NULL,DauPhienTaiKhoan=NEWID()
            WHERE MaCumRapQuanLy=@MaCumRap AND LoaiNV=N'Quản lý' AND (@MaQuanLy IS NULL OR MaNhanVien<>@MaQuanLy);
        UPDATE dbo.NHAN_VIEN SET MaCumRapQuanLy=@MaCumRap,DauPhienTaiKhoan=NEWID()
            WHERE MaNhanVien=@MaQuanLy AND (MaCumRapQuanLy IS NULL OR MaCumRapQuanLy<>@MaCumRap);
        INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung)
            VALUES(@MaCumRap,@MaQuanTri,IIF(@Moi=1,N'Tạo cụm rạp',N'Cập nhật thông tin cụm rạp'));
        IF @DoiQuanLy=1
            INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung) VALUES(@MaCumRap,@MaQuanTri,
                N'Phân công quản lý: '+COALESCE((SELECT HoTen FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanLy),N'Chưa phân công'));
        COMMIT;
        SELECT @MaCumRap;
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DoiTrangThaiCumRap
    @MaQuanTri INT, @MaCumRap INT, @TrangThai NVARCHAR(30), @PhienBan BINARY(8), @HoaDonCho NVARCHAR(MAX)=N'[]'
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    IF @TrangThai NOT IN (N'Chuẩn bị vận hành',N'Đang hoạt động',N'Tạm ngừng hoạt động',N'Ngừng hoạt động')
        THROW 51202, N'Trạng thái không hợp lệ.', 1;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WITH(UPDLOCK,HOLDLOCK) WHERE MaCumRap=@MaCumRap AND PhienBan=@PhienBan)
            THROW 51203, N'Cụm rạp đã thay đổi. Hãy tải lại.', 1;
        IF @TrangThai=N'Đang hoạt động' AND NOT EXISTS (SELECT 1 FROM dbo.v_TongQuanCumRap WHERE MaCumRap=@MaCumRap
            AND LEN(TRIM(TenCumRap))>0 AND LEN(TRIM(ThanhPho))>0 AND LEN(TRIM(DiaChi))>0 AND QuanLyHopLe=1 AND SoPhongSanSang>0)
            THROW 51205, N'Cần đủ thông tin rạp, quản lý có tài khoản hoạt động và ít nhất một phòng sẵn sàng có ghế hoạt động.', 1;
        IF @TrangThai<>N'Đang hoạt động' AND (
            EXISTS (SELECT 1 FROM dbo.VE v JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong
                WHERE p.MaCumRap=@MaCumRap AND v.TrangThai=N'Đã xuất' AND s.ThoiGianKetThuc>DATEADD(HOUR,7,SYSUTCDATETIME()))
            OR
            EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU s JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong
                WHERE p.MaCumRap=@MaCumRap AND s.TrangThai<>N'Đã hủy' AND s.ThoiGianKetThuc>DATEADD(HOUR,7,SYSUTCDATETIME()))
            OR EXISTS (SELECT 1 FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong
                WHERE p.MaCumRap=@MaCumRap AND (d.TrangThai=N'Chờ hoàn tiền/Đổi suất'
                    OR (d.TrangThai=N'Đang giữ chỗ' AND d.ThoiGianHetHan>DATEADD(HOUR,7,SYSUTCDATETIME()))))
            OR EXISTS (SELECT 1 FROM dbo.HOAN_TIEN f JOIN dbo.VE v ON v.MaVe=f.MaVe JOIN dbo.DAT_VE d ON d.MaDatVe=v.MaDatVe
                JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong WHERE p.MaCumRap=@MaCumRap AND f.TrangThai=N'Chờ hoàn tiền')
            OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE f JOIN dbo.DAT_VE d ON d.MaHoaDon=f.MaHoaDon
                JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong
                WHERE p.MaCumRap=@MaCumRap AND f.TrangThai<>N'Đã hoàn')
            OR EXISTS (SELECT 1 FROM OPENJSON(@HoaDonCho) j JOIN dbo.DAT_VE d ON d.MaHoaDon=TRY_CONVERT(INT,j.value)
                JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu JOIN dbo.PHONG_CHIEU p ON p.MaPhong=s.MaPhong WHERE p.MaCumRap=@MaCumRap)
            -- Bao gồm đơn độc lập Online/Quầy và món kèm vé, không phụ thuộc suất chiếu.
            OR EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU d WHERE d.MaCumRap=@MaCumRap
                AND d.TrangThai IN (N'Chờ thanh toán',N'Đã thanh toán'))
            OR EXISTS (SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE f
                JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon=f.MaHoaDon
                WHERE d.MaCumRap=@MaCumRap AND f.TrangThai<>N'Đã hoàn')
            OR EXISTS (SELECT 1 FROM OPENJSON(@HoaDonCho) j
                JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon=TRY_CONVERT(INT,j.value)
                WHERE d.MaCumRap=@MaCumRap)
        ) THROW 51206, N'Còn suất chiếu, phiếu giữ chỗ, đơn bắp nước chưa kết thúc hoặc khoản thu/hoàn tiền chưa xử lý. Hãy xử lý theo quy trình hiện có trước khi ngừng rạp.', 1;
        UPDATE dbo.CUM_RAP SET TrangThai=@TrangThai WHERE MaCumRap=@MaCumRap;
        INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung) VALUES(@MaCumRap,@MaQuanTri,N'Chuyển trạng thái: '+@TrangThai);
        COMMIT;
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_GanAnhCumRap
    @LoaiDoiTuong TINYINT, @MaDoiTuong INT, @Bucket VARCHAR(63), @ObjectKey VARCHAR(512), @LoaiMime VARCHAR(100),
    @DungLuongByte BIGINT, @ChieuRongPx INT, @ChieuCaoPx INT, @TenTepGoc NVARCHAR(255), @PhienBanPhim BINARY(8), @MaQuanTri INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF @@TRANCOUNT=0 THROW 51202,N'Cần giao tác gắn ảnh.',1;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    IF NOT EXISTS (SELECT 1 FROM dbo.CUM_RAP WITH(UPDLOCK,HOLDLOCK) WHERE MaCumRap=@MaDoiTuong AND PhienBan=@PhienBanPhim)
        THROW 51101,N'Cụm rạp đã thay đổi.',1;
    INSERT dbo.TEP_ANH(Bucket,ObjectKey,LoaiMime,DungLuongByte,ChieuRongPx,ChieuCaoPx,TenTepGoc)
        VALUES(@Bucket,@ObjectKey,@LoaiMime,@DungLuongByte,@ChieuRongPx,@ChieuCaoPx,@TenTepGoc);
    DECLARE @Anh INT=CONVERT(INT,SCOPE_IDENTITY());
    UPDATE dbo.CUM_RAP SET MaAnhDaiDien=@Anh WHERE MaCumRap=@MaDoiTuong;
    INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung) VALUES(@MaDoiTuong,@MaQuanTri,N'Cập nhật ảnh đại diện');
    SELECT @Anh;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_GoAnhCumRap @MaQuanTri INT, @MaCumRap INT, @PhienBan BINARY(8) AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    BEGIN TRY
        BEGIN TRANSACTION;
        UPDATE dbo.CUM_RAP SET MaAnhDaiDien=NULL WHERE MaCumRap=@MaCumRap AND PhienBan=@PhienBan;
        IF @@ROWCOUNT=0 THROW 51203,N'Cụm rạp đã thay đổi. Hãy tải lại.',1;
        INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung) VALUES(@MaCumRap,@MaQuanTri,N'Xóa ảnh đại diện');
        COMMIT;
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_AnhCuCumRap @MaCumRap INT, @Bucket VARCHAR(63) AS
BEGIN
    SET NOCOUNT ON;
    SELECT ObjectKey FROM dbo.TEP_ANH a WHERE Bucket=@Bucket AND ObjectKey LIKE 'cinemas/'+CONVERT(VARCHAR(12),@MaCumRap)+'/%'
        AND NOT EXISTS(SELECT 1 FROM dbo.CUM_RAP WHERE MaAnhDaiDien=a.MaAnh)
        AND NOT EXISTS(SELECT 1 FROM dbo.PHIM WHERE MaAnhPoster=a.MaAnh)
        AND NOT EXISTS(SELECT 1 FROM dbo.BANNER WHERE MaAnh=a.MaAnh)
        AND NOT EXISTS(SELECT 1 FROM dbo.SAN_PHAM WHERE MaAnhDaiDien=a.MaAnh)
        AND NOT EXISTS(SELECT 1 FROM dbo.COMBO WHERE MaAnhDaiDien=a.MaAnh);
END;
GO

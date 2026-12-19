USE CineMaxDB;
GO
IF COL_LENGTH('dbo.NHAN_VIEN','KhoaTaoHoSo') IS NULL
    ALTER TABLE dbo.NHAN_VIEN ADD KhoaTaoHoSo UNIQUEIDENTIFIER NULL;
GO
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.NHAN_VIEN') AND name='UX_NV_KhoaTaoHoSo')
    CREATE UNIQUE INDEX UX_NV_KhoaTaoHoSo ON dbo.NHAN_VIEN(KhoaTaoHoSo) WHERE KhoaTaoHoSo IS NOT NULL;
GO
CREATE OR ALTER PROCEDURE dv.sp_TaoHoSoQuanLy
    @MaQuanTri INT, @KhoaTao UNIQUEIDENTIFIER, @HoTen NVARCHAR(300), @NgaySinh DATE,
    @GioiTinh NVARCHAR(20), @CmndCccd VARCHAR(30), @DienThoai VARCHAR(30), @LuongCoBan DECIMAL(18,2),
    @DiaChi NVARCHAR(400)=NULL, @ChucVu NVARCHAR(100)=NULL,
    @LoaiHinhLamViec VARCHAR(20)='Full-time', @HinhThucLuong NVARCHAR(30)=N'Theo tháng'
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanTri AND LoaiNV=N'Quản trị hệ thống'
        AND TrangThai=N'Đang làm' AND TrangThaiTaiKhoan=N'Hoạt động')
        THROW 51301,N'Chỉ quản trị hệ thống được tạo hồ sơ quản lý.',1;
    SET @HoTen=NULLIF(TRIM(@HoTen),N'');
    SET @CmndCccd=TRIM(@CmndCccd); SET @DienThoai=TRIM(@DienThoai);
    SET @DiaChi=NULLIF(TRIM(@DiaChi),N''); SET @ChucVu=NULLIF(TRIM(@ChucVu),N'');
    IF @KhoaTao IS NULL OR @KhoaTao='00000000-0000-0000-0000-000000000000'
        OR @HoTen IS NULL OR LEN(@HoTen)>100 OR @NgaySinh IS NULL OR @NgaySinh>CONVERT(DATE,DATEADD(HOUR,7,SYSUTCDATETIME()))
        OR @GioiTinh IS NULL OR @GioiTinh NOT IN(N'Nam',N'Nữ',N'Khác')
        OR @CmndCccd IS NULL OR LEN(@CmndCccd) NOT IN(9,12) OR @CmndCccd LIKE '%[^0-9]%'
        OR @DienThoai IS NULL OR @DienThoai NOT LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
        OR @LuongCoBan IS NULL OR @LuongCoBan<=0 OR LEN(@DiaChi)>200 OR LEN(@ChucVu)>50
        OR @LoaiHinhLamViec IS NULL OR @LoaiHinhLamViec NOT IN('Full-time','Part-time')
        OR @HinhThucLuong IS NULL OR @HinhThucLuong NOT IN(N'Theo tháng',N'Theo giờ')
        THROW 51302,N'Kiểm tra thông tin hồ sơ, ngày sinh và mức lương.',1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @Ma INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WITH(UPDLOCK,HOLDLOCK) WHERE KhoaTaoHoSo=@KhoaTao);
        IF @Ma IS NOT NULL BEGIN COMMIT; SELECT @Ma; RETURN; END;
        IF EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WITH(UPDLOCK,HOLDLOCK) WHERE CMND_CCCD=@CmndCccd)
            THROW 51303,N'CMND / CCCD đã được sử dụng trong hồ sơ nhân viên khác.',1;
        INSERT dbo.NHAN_VIEN(HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,DiaChi,ChucVu,LuongCoBan,
            LoaiNV,TrangThai,LoaiHinhLamViec,HinhThucLuong,KhoaTaoHoSo)
        VALUES(@HoTen,@NgaySinh,@GioiTinh,@CmndCccd,@DienThoai,@DiaChi,COALESCE(@ChucVu,N'Quản lý rạp'),@LuongCoBan,
            N'Quản lý',N'Đang làm',@LoaiHinhLamViec,@HinhThucLuong,@KhoaTao);
        SET @Ma=CONVERT(INT,SCOPE_IDENTITY());
        INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien,MaViTri) SELECT @Ma,MaViTri FROM dv.fn_ViTriTheoLoaiNhanVien(N'Quản lý');
        COMMIT;
        SELECT @Ma;
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO

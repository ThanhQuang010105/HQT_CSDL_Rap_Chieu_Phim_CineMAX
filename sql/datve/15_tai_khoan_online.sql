SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF SCHEMA_ID(N'datve') IS NULL EXEC(N'CREATE SCHEMA datve AUTHORIZATION dbo');
GO

-- Đăng ký và sửa chính hồ sơ. Đổi thông tin cũng băm lại mật khẩu để thu hồi phiên cũ.
CREATE OR ALTER PROCEDURE datve.sp_LuuTaiKhoanOnline
    @HoTen NVARCHAR(200), @DienThoai VARCHAR(20), @Email VARCHAR(200),
    @TenDangNhap VARCHAR(100), @BamMoi VARCHAR(255),
    @MaKhachHang INT = NULL, @BamCu VARCHAR(255) = NULL,
    @MaDatVe INT = NULL, @MaBiMatHash VARBINARY(32) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    IF NULLIF(TRIM(@HoTen), N'') IS NULL OR LEN(@HoTen) > 100
       OR @DienThoai IS NULL OR DATALENGTH(@DienThoai) <> 10 OR @DienThoai NOT LIKE '0%'
       OR @DienThoai COLLATE Latin1_General_100_BIN2 LIKE '%[^0-9]%'
       OR @Email IS NULL OR @Email NOT LIKE '_%@_%._%' OR @Email LIKE '% %' OR DATALENGTH(@Email) > 100
       OR @TenDangNhap IS NULL OR LEN(@TenDangNhap) NOT BETWEEN 1 AND 50
       OR @TenDangNhap COLLATE Latin1_General_100_BIN2 LIKE '%[^A-Za-z0-9._@-]%'
       OR NULLIF(@BamMoi, '') IS NULL
    BEGIN
        SELECT 'DU_LIEU_KHONG_HOP_LE'; RETURN;
    END;

    DECLARE @TuMoGiaoTac BIT = IIF(@@TRANCOUNT = 0, 1, 0),
            @Khoa INT, @KetQua VARCHAR(40) = 'OK', @KhachCu INT,
            @Sdt NVARCHAR(255) = CONCAT(N'datve.khach-vang-lai.sdt.', @DienThoai),
            @Thu NVARCHAR(255) = CONCAT(N'datve.khach-vang-lai.email.', LOWER(@Email));
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;
        ELSE SAVE TRANSACTION LuuKhachOnline;
        EXEC @Khoa = sys.sp_getapplock @Resource=@Sdt, @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000;
        IF @Khoa >= 0
            EXEC @Khoa = sys.sp_getapplock @Resource=@Thu, @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000;

        IF @Khoa < 0 SET @KetQua = 'THU_LAI';
        ELSE IF EXISTS (SELECT 1 FROM dbo.KHACH_HANG WITH (UPDLOCK,HOLDLOCK)
            WHERE MaKhachHang <> ISNULL(@MaKhachHang, -1) AND TenDangNhap IS NOT NULL
              AND (TenDangNhap = @TenDangNhap OR DienThoai = @DienThoai OR Email = @Email))
            SET @KetQua = 'TRUNG_THONG_TIN';
        ELSE
        BEGIN
            SELECT @KhachCu = MaKhachHang FROM dbo.KHACH_HANG WITH (UPDLOCK,HOLDLOCK)
            WHERE TenDangNhap IS NULL AND (DienThoai = @DienThoai OR Email = @Email);

            IF @MaKhachHang IS NOT NULL
            BEGIN
                IF EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE TenDangNhap IS NULL AND Email = @Email)
                    SET @KetQua = 'TRUNG_THONG_TIN';
                ELSE
                BEGIN
                    UPDATE dbo.KHACH_HANG SET HoTen=@HoTen, Email=@Email, DienThoai=@DienThoai, MatKhauMaHoa=@BamMoi
                    WHERE MaKhachHang=@MaKhachHang AND TenDangNhap=@TenDangNhap AND TrangThaiTaiKhoan=N'Hoạt động'
                      AND MatKhauMaHoa COLLATE Latin1_General_100_BIN2 = @BamCu;
                    IF @@ROWCOUNT <> 1 SET @KetQua = 'PHIEN_DA_DOI';
                END;
            END
            ELSE IF @MaDatVe IS NOT NULL AND (@KhachCu IS NULL OR NOT EXISTS (
                SELECT 1 FROM dbo.DAT_VE d WITH (UPDLOCK,HOLDLOCK)
                JOIN datve.PHIEN_PHIEU_VANG_LAI v WITH (UPDLOCK,HOLDLOCK) ON v.MaDatVe=d.MaDatVe
                WHERE d.MaDatVe=@MaDatVe AND d.MaKhachHang=@KhachCu
                  AND d.KenhDat=N'Online' AND v.MaBiMatHash=@MaBiMatHash))
                SET @KetQua = 'KHONG_CO_QUYEN';
            ELSE IF @KhachCu IS NULL
                INSERT dbo.KHACH_HANG (HoTen,DienThoai,Email,TenDangNhap,MatKhauMaHoa)
                    VALUES (@HoTen,@DienThoai,@Email,@TenDangNhap,@BamMoi);
            -- Cookie chỉ chứng minh một phiếu. Từ chối nếu còn bất kỳ lịch sử nào khác.
            ELSE IF @MaDatVe IS NULL OR @MaBiMatHash IS NULL
                OR EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE (Email=@Email OR DienThoai=@DienThoai) AND MaKhachHang<>@KhachCu)
                OR NOT EXISTS (SELECT 1 FROM dbo.KHACH_HANG WHERE MaKhachHang=@KhachCu
                    AND DienThoai=@DienThoai AND Email=@Email AND TrangThaiTaiKhoan=N'Hoạt động'
                    AND CMND_CCCD IS NULL AND DiaChi IS NULL AND NgaySinh IS NULL AND GioiTinh IS NULL)
                OR EXISTS (SELECT 1 FROM dbo.THE_UU_DAI WITH (UPDLOCK,HOLDLOCK) WHERE MaKhachHang=@KhachCu)
                OR EXISTS (SELECT 1 FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK) WHERE MaKhachHang=@KhachCu AND MaDatVe<>@MaDatVe)
                OR NOT EXISTS (SELECT 1 FROM dbo.DAT_VE WHERE MaDatVe=@MaDatVe
                    AND KenhDat=N'Online' AND TrangThai=N'Đã thanh toán')
                OR EXISTS (SELECT 1 FROM dbo.DON_HANG_DICH_VU WITH (UPDLOCK,HOLDLOCK) WHERE MaKhachHang=@KhachCu)
                SET @KetQua = 'CAN_XAC_MINH';
            ELSE
            BEGIN
                UPDATE dbo.KHACH_HANG SET HoTen=@HoTen, TenDangNhap=@TenDangNhap, MatKhauMaHoa=@BamMoi
                WHERE MaKhachHang=@KhachCu AND TenDangNhap IS NULL;
                DELETE FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe=@MaDatVe AND MaBiMatHash=@MaBiMatHash;
            END;
        END;
        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
        SELECT @KetQua;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac=1 AND XACT_STATE()<>0 ROLLBACK TRANSACTION;
        ELSE IF @TuMoGiaoTac=0 AND XACT_STATE()=1 ROLLBACK TRANSACTION LuuKhachOnline;
        THROW;
    END CATCH;
END;
GO

-- Chỉ một yêu cầu được dùng lại trạng thái xác thực cũ.
CREATE OR ALTER PROCEDURE datve.sp_DoiMatKhauOnline
    @MaKhachHang INT, @BamCu VARCHAR(255), @BamMoi VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    UPDATE dbo.KHACH_HANG SET MatKhauMaHoa=@BamMoi
    WHERE MaKhachHang=@MaKhachHang AND TenDangNhap IS NOT NULL AND TrangThaiTaiKhoan=N'Hoạt động'
      AND MatKhauMaHoa COLLATE Latin1_General_100_BIN2 = @BamCu AND NULLIF(@BamMoi,'') IS NOT NULL;
    SELECT IIF(@@ROWCOUNT=1, 'OK', 'PHIEN_DA_DOI');
END;
GO

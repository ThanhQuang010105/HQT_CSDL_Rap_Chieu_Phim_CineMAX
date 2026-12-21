USE CineMaxDB;
GO
IF OBJECT_ID(N'datve.EMAIL_DON_MON', N'U') IS NULL
BEGIN
    CREATE TABLE datve.EMAIL_DON_MON (
        MaDonHang INT NOT NULL PRIMARY KEY REFERENCES dbo.DON_HANG_DICH_VU(MaDonHang) ON DELETE CASCADE,
        MaGui UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        Email VARCHAR(100) NOT NULL,
        TrangThai VARCHAR(20) NOT NULL DEFAULT 'CHO_GUI',
        TaoLuc DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        LanGuiDau DATETIME2(7) NULL,
        ThuLaiLuc DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        Khoa UNIQUEIDENTIFIER NULL,
        KhoaDen DATETIME2(7) NULL,
        SoLan INT NOT NULL DEFAULT 0,
        NoiDung NVARCHAR(MAX) NULL,
        ResendId VARCHAR(100) NULL,
        GuiLuc DATETIME2(7) NULL,
        Loi VARCHAR(100) NULL,
        CONSTRAINT CK_EMAIL_DON_MON_TrangThai CHECK(TrangThai IN ('CHO_GUI','DA_GUI','BO_QUA','CAN_KIEM_TRA'))
    );
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DON_HANG_DICH_VU_EmailOnline ON dbo.DON_HANG_DICH_VU AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT datve.EMAIL_DON_MON(MaDonHang,Email)
    SELECT i.MaDonHang,TRIM(CASE WHEN o.MaBiMatPhienHash IS NOT NULL THEN o.EmailNhan ELSE k.Email END)
    FROM inserted i JOIN deleted d ON d.MaDonHang=i.MaDonHang
    JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=i.MaDonHang
    LEFT JOIN dbo.KHACH_HANG k ON k.MaKhachHang=i.MaKhachHang
    WHERE i.TrangThai IN(N'Đã thanh toán',N'Đã giao') AND d.TrangThai=N'Chờ thanh toán'
      AND NULLIF(TRIM(CASE WHEN o.MaBiMatPhienHash IS NOT NULL THEN o.EmailNhan ELSE k.Email END),'') IS NOT NULL
      AND NOT EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON e WHERE e.MaDonHang=i.MaDonHang);
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_NhanEmailDonMon
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    DECLARE @Ma INT,@Khoa UNIQUEIDENTIFIER=NEWID(),@Now DATETIME2(7)=SYSUTCDATETIME();
    BEGIN TRAN;
    SELECT TOP(1) @Ma=MaDonHang FROM datve.EMAIL_DON_MON WITH(UPDLOCK,READPAST,ROWLOCK)
    WHERE TrangThai='CHO_GUI' AND ThuLaiLuc<=@Now AND (KhoaDen IS NULL OR KhoaDen<=@Now)
    ORDER BY ThuLaiLuc,MaDonHang;
    IF @Ma IS NULL BEGIN COMMIT; RETURN; END;
    IF EXISTS(SELECT 1 FROM datve.EMAIL_DON_MON WHERE MaDonHang=@Ma AND (SoLan>=10 OR DATEADD(HOUR,23,LanGuiDau)<=@Now))
    BEGIN
        UPDATE datve.EMAIL_DON_MON SET TrangThai='CAN_KIEM_TRA',Loi='HET_CUA_SO_THU_LAI' WHERE MaDonHang=@Ma;
        COMMIT; RETURN;
    END;
    IF NOT EXISTS(SELECT 1 FROM dbo.DON_HANG_DICH_VU d
        JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang
        JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon
        JOIN dbo.THANH_TOAN t ON t.MaHoaDon=h.MaHoaDon AND t.TrangThai=N'Thành công'
        WHERE d.MaDonHang=@Ma AND d.TrangThai IN(N'Đã thanh toán',N'Đã giao') AND h.TrangThai=N'Đã thanh toán')
    BEGIN
        UPDATE datve.EMAIL_DON_MON SET TrangThai='BO_QUA',Loi='DON_KHONG_CON_HIEU_LUC' WHERE MaDonHang=@Ma;
        COMMIT; RETURN;
    END;
    UPDATE datve.EMAIL_DON_MON SET Khoa=@Khoa,KhoaDen=DATEADD(MINUTE,2,@Now),SoLan=SoLan+1,
        LanGuiDau=COALESCE(LanGuiDau,@Now) WHERE MaDonHang=@Ma;
    SELECT e.MaDonHang,e.MaGui,e.Email,e.NoiDung,e.Khoa,
      (SELECT d.MaDonHang,d.MaHoaDon,
        CASE WHEN o.MaBiMatPhienHash IS NOT NULL THEN o.HoTenNhan ELSE k.HoTen END AS HoTen,
        r.TenCumRap,r.DiaChi,h.TongThanhToan,t.ThoiGianThanhToan,
        JSON_QUERY((SELECT COALESCE(p.TenSanPham,c.TenCombo) AS Ten,ct.SoLuong,ct.DonGia,ct.ThanhTien
          FROM dbo.CHI_TIET_DON_HANG ct LEFT JOIN dbo.SAN_PHAM p ON p.MaSanPham=ct.MaSanPham
          LEFT JOIN dbo.COMBO c ON c.MaCombo=ct.MaCombo
          WHERE ct.MaDonHang=d.MaDonHang ORDER BY ct.MaChiTiet FOR JSON PATH)) AS Mon
       FROM dbo.DON_HANG_DICH_VU d JOIN datve.DON_MON_ONLINE o ON o.MaDonHang=d.MaDonHang
       LEFT JOIN dbo.KHACH_HANG k ON k.MaKhachHang=d.MaKhachHang
       JOIN dbo.CUM_RAP r ON r.MaCumRap=d.MaCumRap JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon
       JOIN dbo.THANH_TOAN t ON t.MaHoaDon=h.MaHoaDon AND t.TrangThai=N'Thành công'
       WHERE d.MaDonHang=@Ma FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS DuLieu
    FROM datve.EMAIL_DON_MON e WHERE e.MaDonHang=@Ma;
    COMMIT;
END;
GO

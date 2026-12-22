USE CineMaxDB;
GO
IF OBJECT_ID(N'datve.EMAIL_VE', N'U') IS NULL
BEGIN
    CREATE TABLE datve.EMAIL_VE (
        MaDatVe INT NOT NULL PRIMARY KEY REFERENCES dbo.DAT_VE(MaDatVe) ON DELETE CASCADE,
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
        CONSTRAINT CK_EMAIL_VE_TrangThai CHECK(TrangThai IN ('CHO_GUI','DA_GUI','BO_QUA','CAN_KIEM_TRA'))
    );
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_DAT_VE_EmailVe ON dbo.DAT_VE AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT datve.EMAIL_VE(MaDatVe,Email)
    SELECT i.MaDatVe,TRIM(k.Email)
    FROM inserted i JOIN deleted d ON d.MaDatVe=i.MaDatVe
    JOIN dbo.KHACH_HANG k ON k.MaKhachHang=i.MaKhachHang
    WHERE i.TrangThai=N'Đã thanh toán' AND d.TrangThai<>N'Đã thanh toán'
        AND NULLIF(TRIM(k.Email),'') IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM datve.EMAIL_VE e WHERE e.MaDatVe=i.MaDatVe);
END;
GO
CREATE OR ALTER PROCEDURE datve.sp_NhanEmailVe
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    DECLARE @Ma INT,@Khoa UNIQUEIDENTIFIER=NEWID(),@Now DATETIME2(7)=SYSUTCDATETIME();
    BEGIN TRAN;
    SELECT TOP(1) @Ma=MaDatVe FROM datve.EMAIL_VE WITH(UPDLOCK,READPAST,ROWLOCK)
    WHERE TrangThai='CHO_GUI' AND ThuLaiLuc<=@Now AND (KhoaDen IS NULL OR KhoaDen<=@Now)
    ORDER BY ThuLaiLuc,MaDatVe;
    IF @Ma IS NULL BEGIN COMMIT; RETURN; END;

    IF EXISTS(SELECT 1 FROM datve.EMAIL_VE WHERE MaDatVe=@Ma AND
        (SoLan>=10 OR DATEADD(HOUR,23,LanGuiDau)<=@Now))
    BEGIN
        UPDATE datve.EMAIL_VE SET TrangThai='CAN_KIEM_TRA',Loi='HET_CUA_SO_THU_LAI' WHERE MaDatVe=@Ma;
        COMMIT; RETURN;
    END;
    -- Chỉ gửi vé hiện còn hiệu lực. Kiểm tra sau commit của luồng thanh toán/phát hành.
    IF NOT EXISTS(SELECT 1 FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon
        JOIN dbo.THANH_TOAN t ON t.MaHoaDon=h.MaHoaDon AND t.TrangThai=N'Thành công'
        WHERE d.MaDatVe=@Ma AND d.TrangThai=N'Đã thanh toán' AND h.TrangThai=N'Đã thanh toán'
          AND EXISTS(SELECT 1 FROM dbo.VE v JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu
            WHERE v.MaDatVe=@Ma AND v.TrangThai=N'Đã xuất' AND s.TrangThai=N'Mở bán'
              AND s.ThoiGianBatDau>quay.fn_BayGio()))
    BEGIN
        UPDATE datve.EMAIL_VE SET TrangThai='BO_QUA',Loi='VE_KHONG_CON_HIEU_LUC' WHERE MaDatVe=@Ma;
        COMMIT; RETURN;
    END;
    UPDATE datve.EMAIL_VE SET Khoa=@Khoa,KhoaDen=DATEADD(MINUTE,2,@Now),SoLan=SoLan+1,
        LanGuiDau=COALESCE(LanGuiDau,@Now) WHERE MaDatVe=@Ma;
    SELECT e.MaDatVe,e.MaGui,e.Email,e.NoiDung,e.Khoa,
        (SELECT d.MaDatVe,d.MaHoaDon,k.HoTen,h.TongThanhToan,
            JSON_QUERY((SELECT v.MaVe,p.TenPhim,r.TenCumRap,r.DiaChi,ph.TenPhong,s.ThoiGianBatDau,
                CONCAT(g.Hang,g.Cot) AS Ghe,v.TienThucTra
                FROM dbo.VE v JOIN dbo.SUAT_CHIEU s ON s.MaSuatChieu=v.MaSuatChieu
                JOIN dbo.PHIM p ON p.MaPhim=s.MaPhim JOIN dbo.GHE g ON g.MaGhe=v.MaGhe
                JOIN dbo.PHONG_CHIEU ph ON ph.MaPhong=g.MaPhong JOIN dbo.CUM_RAP r ON r.MaCumRap=ph.MaCumRap
                WHERE v.MaDatVe=d.MaDatVe AND v.TrangThai=N'Đã xuất' ORDER BY v.MaVe FOR JSON PATH)) AS Ve,
            JSON_QUERY((SELECT COALESCE(p.TenSanPham,c.TenCombo) AS Ten,ct.SoLuong,ct.ThanhTien
                FROM dbo.DON_HANG_DICH_VU dv JOIN dbo.CHI_TIET_DON_HANG ct ON ct.MaDonHang=dv.MaDonHang
                LEFT JOIN dbo.SAN_PHAM p ON p.MaSanPham=ct.MaSanPham LEFT JOIN dbo.COMBO c ON c.MaCombo=ct.MaCombo
                WHERE dv.MaHoaDon=d.MaHoaDon AND dv.TrangThai IN(N'Đã thanh toán',N'Đã giao')
                ORDER BY ct.MaChiTiet FOR JSON PATH)) AS Mon
         FROM dbo.DAT_VE d JOIN dbo.KHACH_HANG k ON k.MaKhachHang=d.MaKhachHang
         JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon WHERE d.MaDatVe=@Ma FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS DuLieu
    FROM datve.EMAIL_VE e WHERE e.MaDatVe=@Ma;
    COMMIT;
END;
GO

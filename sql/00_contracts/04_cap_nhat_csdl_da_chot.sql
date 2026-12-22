/* =====================================================================
   CineMaxDB - Cap nhat CSDL theo luong nghiep vu nhom da chot 
   Chay SAU 00_contracts/01_taoCSDL.sql. Chay lai nhieu lan khong loi.

   Noi dung (muc 7 "Thay doi CSDL va ER da thong nhat"):
     1. VE.TienThucTra: tien thuc tra sau uu dai cua tung ve, chot khi lap phieu.
        (Bang VE thuoc TV2. Script chi them cot neu chua co, dung dung ten rang buoc
         ma TV2 da dat tren nhanh feature/tv2-lap-phieu-giu-ghe de khong trung.)
     2. HOAN_GIAO_DICH_TRE: theo doi hoan toan bo mot giao dich cong bao thu
        thanh cong sau khi phieu da het han.
     3. Tham so phu thu ghe (phuong an PA2 da chot): PhuThuGheVIP, HeSoGheDoi.
   ===================================================================== */
USE CineMaxDB;
GO

/* 1. VE.TienThucTra*/
IF COL_LENGTH(N'dbo.VE', N'TienThucTra') IS NULL
BEGIN
    ALTER TABLE dbo.VE ADD TienThucTra DECIMAL(18,2) NULL;
END;
GO

/* Ve cu (truoc khi co cot) chua biet tien thuc tra. GiaVeApDung la gia TRUOC giam, nen chia
   HOA_DON.TongGiam (uu dai chi ap tren ve) cho cac ve cua phieu theo ty trong gia ve, lam tron dong;
   phan du don vao ve co MaVe lon nhat de tong khop. Hoa don khong giam: TienThucTra = GiaVeApDung. */
SET QUOTED_IDENTIFIER ON;   -- bang VE co chi muc loc.
GO
WITH Ve AS (
    SELECT v.MaVe, v.MaDatVe, v.GiaVeApDung, v.TienThucTra, g.TongGiam, t.MaVeCuoi,
           ROUND(g.TongGiam * v.GiaVeApDung / t.TongGiaVe, 0) AS Giam
    FROM dbo.VE v
    JOIN dbo.DAT_VE d ON d.MaDatVe = v.MaDatVe
    JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
    CROSS APPLY (SELECT SUM(x.GiaVeApDung) AS TongGiaVe, MAX(x.MaVe) AS MaVeCuoi
                 FROM dbo.VE x WHERE x.MaDatVe = v.MaDatVe) t
    -- Khong giam qua tong gia ve cua phieu (phong du lieu lech).
    CROSS APPLY (VALUES (IIF(h.TongGiam < t.TongGiaVe, h.TongGiam, t.TongGiaVe))) g (TongGiam)
),
VeDaChia AS (
    SELECT *, SUM(Giam) OVER (PARTITION BY MaDatVe) AS TongDaChia FROM Ve
)
UPDATE VeDaChia
SET TienThucTra = GiaVeApDung - Giam - IIF(MaVe = MaVeCuoi, TongGiam - TongDaChia, 0)
WHERE TienThucTra IS NULL;

IF @@ROWCOUNT > 0
    PRINT N'00_contracts/04: da dien TienThucTra cho ve cu. Neu co hoa don giam gia, doi chieu voi du lieu lich su truoc khi hoan tien.';
GO

IF EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.VE') AND name = N'TienThucTra' AND is_nullable = 1
)
    ALTER TABLE dbo.VE ALTER COLUMN TienThucTra DECIMAL(18,2) NOT NULL;
GO

IF OBJECT_ID(N'dbo.CK_VE_TienThucTra', N'C') IS NULL
    ALTER TABLE dbo.VE WITH CHECK ADD CONSTRAINT CK_VE_TienThucTra
        CHECK (TienThucTra >= 0 AND TienThucTra <= GiaVeApDung);
GO

/* 2. HOAN_GIAO_DICH_TRE */
IF OBJECT_ID(N'dbo.HOAN_GIAO_DICH_TRE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.HOAN_GIAO_DICH_TRE (
        MaGiaoDich        VARCHAR(50)   NOT NULL,   -- ma giao dich goc cua vi/the/QR
        MaHoaDon          INT           NOT NULL,   -- hoa don de doi chieu phieu da het han
        PhuongThuc        NVARCHAR(20)  NOT NULL,
        SoTienDaThu       DECIMAL(18,2) NOT NULL,   -- so tien cong thuc te da thu
        TrangThai         NVARCHAR(30)  NOT NULL CONSTRAINT DF_HGDT_TrangThai DEFAULT N'Chờ duyệt',
        ThoiGianTiepNhan  DATETIME2(0)  NOT NULL CONSTRAINT DF_HGDT_TiepNhan DEFAULT SYSDATETIME(),
        MaNguoiDuyet      INT           NULL,
        ThoiGianDuyet     DATETIME2(0)  NULL,
        ThoiGianHoan      DATETIME2(0)  NULL,
        CONSTRAINT PK_HOAN_GIAO_DICH_TRE PRIMARY KEY (MaGiaoDich),
        CONSTRAINT FK_HGDT_HOA_DON   FOREIGN KEY (MaHoaDon)     REFERENCES dbo.HOA_DON(MaHoaDon),
        CONSTRAINT FK_HGDT_NHAN_VIEN FOREIGN KEY (MaNguoiDuyet) REFERENCES dbo.NHAN_VIEN(MaNhanVien),
        CONSTRAINT CK_HGDT_PhuongThuc CHECK (PhuongThuc IN (N'Ví điện tử', N'Thẻ', N'QR')),
        CONSTRAINT CK_HGDT_SoTien CHECK (SoTienDaThu > 0),
        CONSTRAINT CK_HGDT_TrangThai CHECK (TrangThai IN (N'Chờ duyệt', N'Chờ cổng xác nhận', N'Đã hoàn')),
        -- Trang thai quyet dinh cac cot nao phai co gia tri.
        CONSTRAINT CK_HGDT_TheoTrangThai CHECK (
               (TrangThai = N'Chờ duyệt'
                AND MaNguoiDuyet IS NULL AND ThoiGianDuyet IS NULL AND ThoiGianHoan IS NULL)
            OR (TrangThai = N'Chờ cổng xác nhận'
                AND MaNguoiDuyet IS NOT NULL AND ThoiGianDuyet IS NOT NULL AND ThoiGianHoan IS NULL)
            OR (TrangThai = N'Đã hoàn'
                AND MaNguoiDuyet IS NOT NULL AND ThoiGianDuyet IS NOT NULL AND ThoiGianHoan IS NOT NULL
                AND ThoiGianHoan >= ThoiGianDuyet))
    );
END;
GO

/* 3. Tham so phu thu ghe (PA2) */
DECLARE @Admin INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin' ORDER BY MaNhanVien);
IF @Admin IS NOT NULL
BEGIN
    INSERT INTO dbo.THAM_SO_HE_THONG (TenThamSo, MaNhanVien, GiaTri, MoTa)
    SELECT v.TenThamSo, @Admin, v.GiaTri, v.MoTa
    FROM (VALUES
        ('PhuThuGheVIP', CAST(20000 AS DECIMAL(18,4)), N'Phụ thu cố định (VNĐ) cộng thêm vào giá cơ bản cho ghế VIP'),
        ('HeSoGheDoi',   CAST(2 AS DECIMAL(18,4)),     N'Hệ số nhân trên giá cơ bản cho ghế Đôi (1 ghế Đôi tính 1 vé)')
    ) AS v (TenThamSo, GiaTri, MoTa)
    WHERE NOT EXISTS (SELECT 1 FROM dbo.THAM_SO_HE_THONG t WHERE t.TenThamSo = v.TenThamSo);
END;
GO

/* 4. Chi muc cho truy van cua quay ban ve*/
-- Tra cuu khach theo so dien thoai
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_KHACH_HANG_DienThoai' AND object_id = OBJECT_ID(N'dbo.KHACH_HANG'))
    CREATE INDEX IX_KHACH_HANG_DienThoai ON dbo.KHACH_HANG(DienThoai) WHERE DienThoai IS NOT NULL;
-- Ve cua mot phieu (thanh toan, huy, het han).
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_VE_MaDatVe_TrangThai' AND object_id = OBJECT_ID(N'dbo.VE'))
    CREATE INDEX IX_VE_MaDatVe_TrangThai ON dbo.VE(MaDatVe, TrangThai);
-- Phieu giu cho sap het han (job tu huy, BV7).
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DAT_VE_DangGiuCho_HetHan' AND object_id = OBJECT_ID(N'dbo.DAT_VE'))
    CREATE INDEX IX_DAT_VE_DangGiuCho_HetHan ON dbo.DAT_VE(ThoiGianHetHan) WHERE TrangThai = N'Đang giữ chỗ';
GO

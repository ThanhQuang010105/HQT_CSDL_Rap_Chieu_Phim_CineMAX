USE CineMaxDB;
GO
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.NHAN_VIEN') AND name = N'CK_NHAN_VIEN_LoaiNV'
      AND CHARINDEX(N'Soát vé', definition) = 0
)
BEGIN
    ALTER TABLE dbo.NHAN_VIEN DROP CONSTRAINT CK_NHAN_VIEN_LoaiNV;
    ALTER TABLE dbo.NHAN_VIEN WITH CHECK ADD CONSTRAINT CK_NHAN_VIEN_LoaiNV
        CHECK (LoaiNV IN (N'Quản lý', N'Bán vé', N'Dịch vụ', N'Soát vé', N'Kỹ thuật', N'Quản trị hệ thống'));
END;
GO
IF OBJECT_ID(N'dbo.VI_TRI_CA', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VI_TRI_CA(MaViTri VARCHAR(20) PRIMARY KEY, TenViTri NVARCHAR(60) NOT NULL);
    INSERT dbo.VI_TRI_CA VALUES ('BOX_OFFICE', N'Bán vé'), ('CONCESSION', N'Quầy bắp nước'),
        ('FLOOR', N'Soát vé và sảnh'), ('TECHNICAL', N'Kỹ thuật phòng chiếu');
END;
IF OBJECT_ID(N'dbo.NHAN_VIEN_VI_TRI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.NHAN_VIEN_VI_TRI(
        MaNhanVien INT NOT NULL REFERENCES dbo.NHAN_VIEN(MaNhanVien),
        MaViTri VARCHAR(20) NOT NULL REFERENCES dbo.VI_TRI_CA(MaViTri),
        PRIMARY KEY(MaNhanVien, MaViTri));
    INSERT dbo.NHAN_VIEN_VI_TRI
    SELECT MaNhanVien, CASE LoaiNV WHEN N'Bán vé' THEN 'BOX_OFFICE' WHEN N'Dịch vụ' THEN 'CONCESSION' WHEN N'Soát vé' THEN 'FLOOR' ELSE 'TECHNICAL' END
    FROM dbo.NHAN_VIEN WHERE LoaiNV IN (N'Bán vé', N'Dịch vụ', N'Soát vé', N'Kỹ thuật');
END;
IF COL_LENGTH(N'dbo.PHAN_CONG_CA', N'MaViTri') IS NULL
BEGIN
    ALTER TABLE dbo.PHAN_CONG_CA ADD MaViTri VARCHAR(20) NULL CONSTRAINT FK_PCC_VI_TRI REFERENCES dbo.VI_TRI_CA(MaViTri);
    EXEC(N'UPDATE p SET MaViTri = v.MaViTri FROM dbo.PHAN_CONG_CA p JOIN dbo.NHAN_VIEN_VI_TRI v ON v.MaNhanVien = p.MaNhanVien');
END;
IF COL_LENGTH(N'dbo.CA_LAM', N'NghiTuPhut') IS NULL
    ALTER TABLE dbo.CA_LAM ADD NghiTuPhut SMALLINT NOT NULL CONSTRAINT DF_CA_NghiTu DEFAULT 0,
        SoPhutNghi SMALLINT NOT NULL CONSTRAINT DF_CA_PhutNghi DEFAULT 0,
        CONSTRAINT CK_CA_ThoiGianNghi CHECK (NghiTuPhut >= 0 AND SoPhutNghi >= 0
            AND (NghiTuPhut + SoPhutNghi) * 60 < ((DATEDIFF(SECOND, GioBatDau, GioKetThuc) + 86400) % 86400));
IF COL_LENGTH(N'dbo.CA_LAM', N'MaCumRap') IS NULL
    ALTER TABLE dbo.CA_LAM ADD MaCumRap INT NULL CONSTRAINT FK_CA_CUM_RAP REFERENCES dbo.CUM_RAP(MaCumRap);

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.PHAN_CONG_CA')
           AND name = N'NguoiPhanCa' AND is_nullable = 0)
    ALTER TABLE dbo.PHAN_CONG_CA ALTER COLUMN NguoiPhanCa INT NULL;

IF OBJECT_ID(N'dbo.LICH_TUAN_TU_DONG', N'U') IS NULL
    CREATE TABLE dbo.LICH_TUAN_TU_DONG (
        MaCumRap INT NOT NULL REFERENCES dbo.CUM_RAP(MaCumRap),
        DauTuan DATE NOT NULL,
        LucLap DATETIME2(0) NOT NULL,
        PRIMARY KEY (MaCumRap, DauTuan)
    );
GO

INSERT dbo.CA_LAM(TenCa, GioBatDau, GioKetThuc, LoaiCa, NghiTuPhut, SoPhutNghi)
SELECT v.Ten, v.BatDau, v.KetThuc, v.Loai, v.NghiTu, v.PhutNghi
FROM (VALUES (N'Ca mở', '08:00', '16:30', N'Sáng', 240, 30),
    (N'Ca trung', '13:00', '21:30', N'Chiều', 240, 30), (N'Ca đóng', '16:00', '00:30', N'Tối', 240, 30),
    (N'Ca cao điểm tối', '17:30', '22:30', N'Tối', 0, 0)
) v(Ten, BatDau, KetThuc, Loai, NghiTu, PhutNghi)
WHERE NOT EXISTS (SELECT 1 FROM dbo.CA_LAM c WHERE c.TenCa = v.Ten AND c.MaCumRap IS NULL AND c.GioBatDau = v.BatDau AND c.GioKetThuc = v.KetThuc);
GO

-- Bốn ca áp dụng cho phân ca quản lý. Ca cũ vẫn được dùng khi đọc lịch sử hoặc xác thực ca trực.
CREATE OR ALTER VIEW dv.v_CaPhanCongCoDinh
AS
SELECT ca.MaCa, ca.TenCa, ca.LoaiCa, ca.GioBatDau, ca.GioKetThuc, ca.NghiTuPhut, ca.SoPhutNghi,
       mau.ThuTu
FROM (VALUES (1, N'Ca mở', '08:00', '16:30'),
             (2, N'Ca trung', '13:00', '21:30'),
             (3, N'Ca đóng', '16:00', '00:30'),
             (4, N'Ca cao điểm tối', '17:30', '22:30')) mau(ThuTu, TenCa, GioBatDau, GioKetThuc)
CROSS APPLY (
    SELECT TOP (1) c.MaCa, c.TenCa, c.LoaiCa, c.GioBatDau, c.GioKetThuc, c.NghiTuPhut, c.SoPhutNghi
    FROM dbo.CA_LAM c
    WHERE c.MaCumRap IS NULL AND c.TenCa = mau.TenCa
      AND c.GioBatDau = mau.GioBatDau AND c.GioKetThuc = mau.GioKetThuc
    ORDER BY c.MaCa
) ca;
GO

CREATE OR ALTER FUNCTION dv.fn_ViTriTheoLoaiNhanVien(@LoaiNV NVARCHAR(30))
RETURNS TABLE
AS
RETURN (
    SELECT v.MaViTri, v.TenViTri
    FROM dbo.VI_TRI_CA v
    WHERE (@LoaiNV IN (N'Bán vé', N'Dịch vụ', N'Soát vé') AND v.MaViTri IN ('BOX_OFFICE', 'CONCESSION', 'FLOOR'))
       OR (@LoaiNV = N'Kỹ thuật' AND v.MaViTri = 'TECHNICAL')
       OR (@LoaiNV = N'Quản lý' AND v.MaViTri = 'MANAGER')
);
GO

-- Bổ sung quyền kiêm nhiệm cho hồ sơ hiện có ở lần nâng cấp đầu tiên.
-- Các lần chạy lại giữ lựa chọn của nhân viên quầy đã được quản lý chỉnh sau nâng cấp.
IF NOT EXISTS (SELECT 1 FROM dbo.VI_TRI_CA WHERE MaViTri = 'MANAGER')
BEGIN
    INSERT dbo.VI_TRI_CA(MaViTri, TenViTri) VALUES ('MANAGER', N'Quản lý');
    INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien, MaViTri)
    SELECT nv.MaNhanVien, v.MaViTri
    FROM dbo.NHAN_VIEN nv
    CROSS APPLY dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) v
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI x WHERE x.MaNhanVien = nv.MaNhanVien AND x.MaViTri = v.MaViTri
    );
END;

-- Đồng bộ các phân công chưa kết thúc đang dùng vị trí ngoài nhóm.
DECLARE @LucNay DATETIME2(7) = CONVERT(DATETIME2(7), SYSDATETIMEOFFSET() AT TIME ZONE 'SE Asia Standard Time');
UPDATE p SET MaViTri = CASE nv.LoaiNV WHEN N'Quản lý' THEN 'MANAGER' WHEN N'Kỹ thuật' THEN 'TECHNICAL'
                                    WHEN N'Bán vé' THEN 'BOX_OFFICE' WHEN N'Dịch vụ' THEN 'CONCESSION' WHEN N'Soát vé' THEN 'FLOOR' END
FROM dbo.PHAN_CONG_CA p
JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = p.MaNhanVien
JOIN dbo.CA_LAM ca ON ca.MaCa = p.MaCa
WHERE p.TrangThai = N'Đã phân công' AND p.NgayLam >= DATEADD(DAY, -1, CONVERT(DATE, @LucNay))
  AND DATEADD(DAY, DATEDIFF(DAY, '19000101', p.NgayLam) + IIF(ca.GioKetThuc < ca.GioBatDau, 1, 0),
              CONVERT(DATETIME2(0), ca.GioKetThuc)) > @LucNay
  AND EXISTS (SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV))
  AND (p.MaViTri IS NOT NULL OR EXISTS (SELECT 1 FROM dv.v_CaPhanCongCoDinh WHERE MaCa = p.MaCa))
  AND NOT EXISTS (SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) v WHERE v.MaViTri = p.MaViTri);

DELETE x
FROM dbo.NHAN_VIEN_VI_TRI x JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien = x.MaNhanVien
WHERE NOT EXISTS (SELECT 1 FROM dv.fn_ViTriTheoLoaiNhanVien(nv.LoaiNV) v WHERE v.MaViTri = x.MaViTri);
GO

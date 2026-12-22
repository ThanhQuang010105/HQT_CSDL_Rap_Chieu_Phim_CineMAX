USE CineMaxDB;
GO

-- Mỗi phân công có tối đa một bản ghi chấm công. Thời điểm lưu theo giờ Việt Nam.
IF OBJECT_ID(N'dbo.CHAM_CONG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CHAM_CONG (
        MaPhanCong        INT NOT NULL,
        GioVaoThucTe      DATETIME2(0) NOT NULL,
        GioRaThucTe       DATETIME2(0) NULL,
        SoPhutNghiThucTe  SMALLINT NOT NULL CONSTRAINT DF_CHAM_CONG_SoPhutNghi DEFAULT (0),
        CONSTRAINT PK_CHAM_CONG PRIMARY KEY (MaPhanCong),
        CONSTRAINT FK_CHAM_CONG_PHAN_CONG_CA FOREIGN KEY (MaPhanCong)
            REFERENCES dbo.PHAN_CONG_CA (MaPhanCong),
        CONSTRAINT CK_CHAM_CONG_ThoiGian CHECK (
            GioRaThucTe IS NULL OR GioRaThucTe > GioVaoThucTe
        ),
        CONSTRAINT CK_CHAM_CONG_SoPhutNghi CHECK (
            SoPhutNghiThucTe >= 0 AND (
                GioRaThucTe IS NULL
                OR CONVERT(BIGINT, SoPhutNghiThucTe) * 60
                    <= DATEDIFF_BIG(SECOND, GioVaoThucTe, GioRaThucTe)
            )
        )
    );
END;
GO

IF COL_LENGTH(N'dbo.CHAM_CONG', N'NguoiXacNhan') IS NULL
    ALTER TABLE dbo.CHAM_CONG ADD NguoiXacNhan INT NULL
        CONSTRAINT FK_CHAM_CONG_NGUOI_XAC_NHAN FOREIGN KEY REFERENCES dbo.NHAN_VIEN (MaNhanVien);

IF COL_LENGTH(N'dbo.CHAM_CONG', N'ThoiGianXacNhan') IS NULL
    ALTER TABLE dbo.CHAM_CONG ADD ThoiGianXacNhan DATETIME2(0) NULL;
GO

IF OBJECT_ID(N'dbo.CK_CHAM_CONG_XacNhan', N'C') IS NULL
    ALTER TABLE dbo.CHAM_CONG WITH CHECK ADD CONSTRAINT CK_CHAM_CONG_XacNhan CHECK (
        (NguoiXacNhan IS NULL AND ThoiGianXacNhan IS NULL)
        OR (NguoiXacNhan IS NOT NULL AND ThoiGianXacNhan IS NOT NULL
            AND GioRaThucTe IS NOT NULL AND ThoiGianXacNhan >= GioRaThucTe)
    );
GO

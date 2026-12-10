USE CineMaxDB;
GO

IF COL_LENGTH(N'dbo.NHAN_VIEN', N'MaCumRapQuanLy') IS NULL
BEGIN
    ALTER TABLE dbo.NHAN_VIEN ADD MaCumRapQuanLy INT NULL;
END;
GO

IF OBJECT_ID(N'dbo.FK_NHAN_VIEN_CUM_RAP_QUAN_LY', N'F') IS NULL
BEGIN
    DECLARE @TuMoGiaoTac BIT = CASE WHEN @@TRANCOUNT = 0 THEN 1 ELSE 0 END;
    BEGIN TRY
        IF @TuMoGiaoTac = 1 BEGIN TRANSACTION;

        ALTER TABLE dbo.NHAN_VIEN ADD CONSTRAINT FK_NHAN_VIEN_CUM_RAP_QUAN_LY
            FOREIGN KEY (MaCumRapQuanLy) REFERENCES dbo.CUM_RAP(MaCumRap);

        -- Chỉ điền cụm quản lý cho hồ sơ cũ có lịch sử tại đúng một cụm.
        -- Hồ sơ chưa có lịch sử hoặc từng làm ở nhiều cụm cần đối chiếu riêng.
        WITH CumRapDaLam AS (
            SELECT MaNhanVien, MIN(MaCumRap) AS MaCumRap
            FROM dbo.PHAN_CONG_CA
            WHERE TrangThai <> N'Hủy'
            GROUP BY MaNhanVien
            HAVING COUNT(DISTINCT MaCumRap) = 1
        )
        UPDATE nv SET MaCumRapQuanLy = p.MaCumRap
        FROM dbo.NHAN_VIEN nv
        JOIN CumRapDaLam p ON p.MaNhanVien = nv.MaNhanVien
        WHERE nv.MaCumRapQuanLy IS NULL AND nv.LoaiNV <> N'Quản trị hệ thống';

        IF @TuMoGiaoTac = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TuMoGiaoTac = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

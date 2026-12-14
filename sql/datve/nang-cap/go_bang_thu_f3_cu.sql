-- Chỉ nâng cấp F3 cũ sau khi dừng API và nạp các SP theo README. Không chạy trong docker-init.
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 5000;

BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'datve.SU_KIEN_THU_ONLINE', N'U') IS NOT NULL
    BEGIN
        IF OBJECT_ID(N'datve.sp_ChotThanhToanOnline', N'P') IS NULL OR EXISTS (
            SELECT 1 FROM sys.sql_modules
            WHERE definition LIKE N'%SU[_]KIEN[_]THU[_]ONLINE%'
              AND OBJECT_NAME(object_id) NOT IN (N'sp_LuuBienNhanOnline', N'sp_XuLySuKienThuOnline', N'sp_ThuLaiSuKienThuOnline'))
            THROW 51000, N'Cần nạp lại các SP F3 trước khi gỡ bảng cũ.', 1;
        EXEC sys.sp_executesql N'IF EXISTS (
            SELECT 1 FROM datve.SU_KIEN_THU_ONLINE WITH (TABLOCKX, HOLDLOCK) WHERE KetQua IS NULL)
            THROW 51001, N''Còn khoản thu chưa xử lý. Cần đối soát trước khi gỡ bảng.'', 1;';
    END;
    DROP PROCEDURE IF EXISTS datve.sp_ThuLaiSuKienThuOnline;
    DROP PROCEDURE IF EXISTS datve.sp_XuLySuKienThuOnline;
    DROP PROCEDURE IF EXISTS datve.sp_LuuBienNhanOnline;
    DROP TABLE IF EXISTS datve.SU_KIEN_THU_ONLINE;
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    THROW;
END CATCH;
GO

-- =============================================================
-- FILE: rap\03_stored_procedures\sp_reset_demo.sql
-- Phụ trách: TV1
-- Mô tả: Reset dữ liệu mẫu về trạng thái cố định trước mỗi lần demo
-- =============================================================
USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE rap.sp_ResetDemoData
AS
BEGIN
    -- TODO (TV1): Khôi phục dữ liệu mẫu cho kịch bản demo schema [rap]
    PRINT N'(TODO) Reset du lieu demo cho schema [rap]';
END
GO

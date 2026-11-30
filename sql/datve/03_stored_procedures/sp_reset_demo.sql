-- =============================================================
-- FILE: datve\03_stored_procedures\sp_reset_demo.sql
-- Phụ trách: TV2
-- Mô tả: Reset dữ liệu mẫu về trạng thái cố định trước mỗi lần demo
-- =============================================================
USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE datve.sp_ResetDemoData
AS
BEGIN
    -- TODO (TV2): Khôi phục dữ liệu mẫu cho kịch bản demo schema [datve]
    PRINT N'(TODO) Reset du lieu demo cho schema [datve]';
END
GO

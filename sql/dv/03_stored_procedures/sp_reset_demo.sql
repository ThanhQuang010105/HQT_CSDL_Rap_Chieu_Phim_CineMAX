-- =============================================================
-- FILE: dv\03_stored_procedures\sp_reset_demo.sql
-- Phụ trách: TV4
-- Mô tả: Reset dữ liệu mẫu về trạng thái cố định trước mỗi lần demo
-- =============================================================
USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE dv.sp_ResetDemoData
AS
BEGIN
    -- TODO (TV4): Khôi phục dữ liệu mẫu cho kịch bản demo schema [dv]
    PRINT N'(TODO) Reset du lieu demo cho schema [dv]';
END
GO

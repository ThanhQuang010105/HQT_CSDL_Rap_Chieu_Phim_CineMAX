-- =============================================================
-- FILE: quay\03_stored_procedures\sp_reset_demo.sql
-- Phụ trách: TV3
-- Mô tả: Reset dữ liệu mẫu về trạng thái cố định trước mỗi lần demo
-- =============================================================
USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE quay.sp_ResetDemoData
AS
BEGIN
    -- TODO (TV3): Khôi phục dữ liệu mẫu cho kịch bản demo schema [quay]
    PRINT N'(TODO) Reset du lieu demo cho schema [quay]';
END
GO

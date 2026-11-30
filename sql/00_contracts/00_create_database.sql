-- =============================================================
-- FILE: 00_create_database.sql
-- Chủ: Cả nhóm (TV4 tạo lần đầu)
-- Mô tả: Tạo CSDL và 4 schema chính
-- =============================================================
USE master;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'CineMaxDB')
BEGIN
    CREATE DATABASE CineMaxDB;
END
GO

USE CineMaxDB;
GO

-- Tạo 4 schema theo phân công thành viên
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'rap')
    EXEC('CREATE SCHEMA rap');   -- TV1: Rạp, Phòng, Ghế, Suất chiếu
GO
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'datve')
    EXEC('CREATE SCHEMA datve'); -- TV2: Đặt vé online
GO
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'quay')
    EXEC('CREATE SCHEMA quay');  -- TV3: Quầy & Thanh toán
GO
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'dv')
    EXEC('CREATE SCHEMA dv');    -- TV4: Dịch vụ, Tồn kho, Nhân sự
GO

PRINT N'Tao CSDL va 4 schema thanh cong!';

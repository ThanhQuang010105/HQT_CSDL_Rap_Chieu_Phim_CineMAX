-- =============================================================
-- FILE: datve\04_scenarios\phantom_read_6ve\scenario_phantom_fix.sql
-- Phụ trách: TV2
-- Mô tả: Phantom Read – Bản SỬA (UPDLOCK + HOLDLOCK)
-- =============================================================
-- HƯỚNG DẪN CHẠY:
--   1. Chạy sp_ResetDemoData của schema tương ứng trước
--   2. Mở 2 cửa sổ SSMS (giả lập T1 và T2)
--   3. Chạy từng bước theo comment -- [T1] / -- [T2]
--      Dùng WAITFOR DELAY '00:00:03' để giữ giao tác mở
-- =============================================================
USE CineMaxDB;
GO

-- TODO (TV2): Viết kịch bản tranh chấp vào đây
-- Mỗi bước đánh dấu: -- [BUOC 1 - T1], -- [BUOC 2 - T2], ...
-- Luôn dùng WAITFOR DELAY để tái hiện lỗi ổn định 10/10 lần

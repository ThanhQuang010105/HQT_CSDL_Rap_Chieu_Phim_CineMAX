/* =====================================================================
   CineMaxDB - Chi muc cho truy van nong cua ghe (schema rap - TV1).
   Da co san, khong can them:
     - so do ghe mot suat: PK_TRANG_THAI_GHE (MaSuatChieu, MaGhe);
     - ghe cua mot phong : UQ_GHE_ViTri (MaPhong, Hang, Cot);
     - suat cua mot phong: UQ_SUAT_CHIEU_Phong_BatDau (MaPhong, ThoiGianBatDau).
   Con thieu: tim mot ghe tren moi suat (bao tri ghe KT3, KT4). Khoa chinh bat
   dau bang MaSuatChieu nen truy van theo MaGhe phai quet ca bang.
   INCLUDE TrangThaiGhe de chi muc phu tron truy van. Neu khong, SQL Server phai
   tra lai khoa chinh tung dong va se bo qua chi muc (da do). Danh doi: moi lan
   giu/ban ghe ghi them vao chi muc nay.
   Do truoc va sau: sql/rap/do_index_ghe.sql, ket qua o docs/index-ghe.md.
   ===================================================================== */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = N'IX_TRANG_THAI_GHE_MaGhe' AND object_id = OBJECT_ID(N'dbo.TRANG_THAI_GHE'))
    CREATE INDEX IX_TRANG_THAI_GHE_MaGhe ON dbo.TRANG_THAI_GHE (MaGhe) INCLUDE (TrangThaiGhe);
GO

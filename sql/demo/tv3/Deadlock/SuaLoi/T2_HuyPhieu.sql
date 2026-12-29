/* DEADLOCK - BAN SUA - T2: he thong tu dong xu ly phieu qua han (chay CA FILE nay trong cua so SQL Server).
   Chay T1_ThuTien.sql truoc, lap phieu va mo man thu tien tren web, roi moi chay file nay.
   Chi chay tren database demo. Demo xong chay lai sql/quay/03. */
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE quay.sp_TuHuyPhieuQuaHan
    @SoPhieuToiDa INT = 100
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 25000;
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;   -- khoa giu den het giao tac la nho UPDLOCK, HOLDLOCK
    SET DEADLOCK_PRIORITY LOW;   -- giong ban goc: neu deadlock thi huy T2, khong huy khach dang tra tien

    DECLARE @MaHoaDon INT, @MaDatVe INT, @TrangThaiHD NVARCHAR(20), @TrangThaiDV NVARCHAR(30), @MaSuat INT,
            @Kq VARCHAR(32) = 'OK', @SoDaHuy INT = 0, @Ghe rap.DanhSachGheGiu;

    -- Tim phieu quay vua qua han. API cung tu goi thu tuc nay 30 giay mot lan: bo qua de khong chen vao demo.
    IF APP_NAME() NOT LIKE N'%SqlClient%'
        SELECT TOP (1) @MaHoaDon = MaHoaDon FROM dbo.DAT_VE
        WHERE KenhDat = N'Quầy' AND TrangThai = N'Đang giữ chỗ' AND ThoiGianHetHan <= quay.fn_BayGio()
        ORDER BY ThoiGianHetHan DESC;

    IF @MaHoaDon IS NOT NULL
    BEGIN TRY
        BEGIN TRANSACTION;

        -- >>> CHO KHAC NHAU (BAN SUA): khoa CUNG THU TU voi T1: HOA_DON truoc, DAT_VE sau
        -- 1. Khoa hoa don: xin U tren HOA_DON, giu den het giao tac
        SELECT @TrangThaiHD = TrangThai FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = @MaHoaDon;
        -- Cho 10 giay de T1 bam thu tien tren web
        WAITFOR DELAY '00:00:10';
        -- 2. Khoa phieu dat ve: xin U tren DAT_VE. T1 chua giu nen duoc cap ngay
        SELECT @MaDatVe = MaDatVe, @TrangThaiDV = TrangThai FROM dbo.DAT_VE WITH (UPDLOCK, HOLDLOCK)
        WHERE MaHoaDon = @MaHoaDon;
        -- <<< HET CHO KHAC NHAU

        -- 3. Huy ve, tra ghe, huy mon kem, doi trang thai phieu va hoa don
        IF @TrangThaiDV = N'Đang giữ chỗ' AND @TrangThaiHD = N'Chờ thanh toán'
        BEGIN
            SELECT @MaSuat = MIN(MaSuatChieu) FROM dbo.VE WHERE MaDatVe = @MaDatVe;
            UPDATE dbo.VE SET TrangThai = N'Đã hủy'
            OUTPUT INSERTED.MaGhe INTO @Ghe (MaGhe)
            WHERE MaDatVe = @MaDatVe AND TrangThai = N'Chưa xuất';

            EXEC rap.sp_TraGhe @MaSuatChieu = @MaSuat, @DanhSachGhe = @Ghe, @TrangThaiHopLe = 1,
                 @MaKetQua = @Kq OUTPUT, @TraVeResultSet = 0;
            IF @Kq = 'OK' EXEC quay.sp_HuyDonMonKemVe @MaHoaDon = @MaHoaDon, @BaoLoiHoanKho = 1, @MaKetQua = @Kq OUTPUT;

            UPDATE dbo.DAT_VE SET TrangThai = N'Hết hạn' WHERE MaDatVe = @MaDatVe;
            UPDATE dbo.HOA_DON SET TrangThai = N'Đã hủy' WHERE MaHoaDon = @MaHoaDon;
            SET @SoDaHuy = 1;
        END;

        IF @Kq = 'OK' COMMIT TRANSACTION;
        ELSE BEGIN ROLLBACK TRANSACTION; SET @SoDaHuy = 0; END;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;   -- ban goc bo qua loi de lan sau quet lai; o day bao ra de thay loi 1205
    END CATCH;

    SELECT @SoDaHuy AS SoPhieuDaHuy, CASE WHEN @Kq = 'OK' THEN 0 ELSE 1 END AS SoPhieuBoQua;
END;
GO

-- Chay T2: cho phieu quay moi nhat het han ngay (khoi cho 10 phut) roi goi he thong xu ly.
SET NOCOUNT ON;
DECLARE @MaHoaDon INT;
SELECT TOP (1) @MaHoaDon = MaHoaDon FROM dbo.DAT_VE
WHERE KenhDat = N'Quầy' AND TrangThai = N'Đang giữ chỗ' AND ThoiGianHetHan > quay.fn_BayGio()
ORDER BY MaHoaDon DESC;
IF @MaHoaDon IS NULL
    PRINT N'T2: không có phiếu quầy nào đang giữ chỗ. Lập phiếu trên web trước.';
ELSE
BEGIN
    UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(SECOND, -1, quay.fn_BayGio()) WHERE MaHoaDon = @MaHoaDon;
    RAISERROR(N'T2: phiếu HD-%d vừa quá hạn. Bấm Xác nhận thanh toán trên web trong 10 giây.', 0, 1, @MaHoaDon) WITH NOWAIT;
    EXEC quay.sp_TuHuyPhieuQuaHan;
END;
GO

/* UNREPEATABLE READ - BAN LOI - T1: nhan vien lap phieu co the (web, man Ban ve).
   quay.sp_LapPhieuTaiQuay goi thu tuc nay de doc ty le giam. READ COMMITTED: doc 2 lan ra 2 so khac nhau.
   Chi chay tren database demo. Tra ve ban goc: chay lai sql/quay/02. */
USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE quay.sp_DocTyLeGiamThe
    @MaThe INT,
    @MaKhachHang INT,
    @HomNay DATE,
    @TyLeHoaDon DECIMAL(4,2) OUTPUT,
    @TyLeVe DECIMAL(4,2) OUTPUT,
    @TenLoaiThe NVARCHAR(30) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    -- >>> CHO KHAC NHAU (BAN LOI): doc xong la nha khoa S, T2 sua duoc dong vua doc.
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    -- DOC LAN 1: ty le tinh tien HOA DON. Bo HOLDLOCK cua ban goc, neu khong se che mat loi.
    -- Xin S tren THE_UU_DAI va LOAI_THE. READ COMMITTED: doc xong tra ngay. REPEATABLE READ: giu den het giao tac.
    SELECT @TyLeHoaDon = l.TyLeGiam, @TenLoaiThe = l.TenLoaiThe
    FROM dbo.THE_UU_DAI t
    JOIN dbo.LOAI_THE l ON l.MaLoaiThe = t.MaLoaiThe
    WHERE t.MaThe = @MaThe AND t.MaKhachHang = @MaKhachHang
      AND t.TrangThai = N'Còn hiệu lực' AND @HomNay BETWEEN t.NgayBatDau AND t.NgayKetThuc;

    IF @TyLeHoaDon IS NOT NULL
    BEGIN
        -- 10 giay de T2 doi ty le: T2 xin U roi X tren LOAI_THE, X khong di cung S.
        WAITFOR DELAY '00:00:10';

        -- DOC LAN 2: cung dong LOAI_THE, ty le tinh tien VE. Lai xin S, giu nhu lan 1.
        SELECT @TyLeVe = l.TyLeGiam
        FROM dbo.THE_UU_DAI t JOIN dbo.LOAI_THE l ON l.MaLoaiThe = t.MaLoaiThe
        WHERE t.MaThe = @MaThe;
    END;
END;
GO

USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
-- Chỉ trả mã của thành viên đã xác thực. Chi tiết và quyền được đọc lại khi mở phiếu.
CREATE OR ALTER PROCEDURE datve.sp_DanhSachPhieuDangGiuOnline
    @MaKhachHang INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;
    DECLARE @LucNay DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    SELECT d.MaDatVe
    FROM dbo.HOA_DON h
    JOIN dbo.DAT_VE d ON d.MaHoaDon = h.MaHoaDon
    WHERE d.MaKhachHang = @MaKhachHang
      AND d.KenhDat = N'Online' AND d.TrangThai = N'Đang giữ chỗ'
      AND h.TrangThai = N'Chờ thanh toán' AND d.ThoiGianHetHan > @LucNay
      AND datve.fn_CoQuyenPhieuOnline(d.MaDatVe, @MaKhachHang, NULL) = 1
    ORDER BY d.ThoiGianHetHan, d.MaDatVe;
END;
GO

USE CineMaxDB;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- TV1 giữ khóa suất, gọi quay.sp_XuLyHuySuat trước, sau đó giải phóng ghế ở cuối giao tác.
-- Không tự hoàn lần hai, không trả ghế hay chạm tồn kho tại đây.
CREATE OR ALTER PROCEDURE datve.sp_HuyVeTheoSuatOnline
    @MaSuatChieu INT, @SoVe INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET LOCK_TIMEOUT 5000;

    IF @@TRANCOUNT=0 THROW 51043,N'Cần giao tác xử lý sự cố của rạp.',1;
    SET @SoVe=0;
    DECLARE @Phieu TABLE (MaHoaDon INT PRIMARY KEY, MaDatVe INT);
    INSERT @Phieu
    SELECT DISTINCT d.MaHoaDon,d.MaDatVe FROM dbo.DAT_VE d
    JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe
    WHERE d.KenhDat=N'Online' AND v.MaSuatChieu=@MaSuatChieu AND v.TrangThai IN (N'Đã xuất',N'Chưa xuất');

    DECLARE @Hd INT=(SELECT MIN(MaHoaDon) FROM @Phieu), @Id INT,
            @PhieuTT NVARCHAR(30), @HdTT NVARCHAR(30), @Moi NVARCHAR(30);
    WHILE @Hd IS NOT NULL
    BEGIN
        SELECT @PhieuTT=NULL,@HdTT=NULL,@Id=MaDatVe FROM @Phieu WHERE MaHoaDon=@Hd;
        SELECT @HdTT=TrangThai FROM dbo.HOA_DON WITH (UPDLOCK,HOLDLOCK) WHERE MaHoaDon=@Hd;
        SELECT @PhieuTT=TrangThai FROM dbo.DAT_VE WITH (UPDLOCK,HOLDLOCK)
        WHERE MaDatVe=@Id AND MaHoaDon=@Hd AND KenhDat=N'Online';
        SET @Moi=CASE
            WHEN @PhieuTT=N'Đang giữ chỗ' AND @HdTT=N'Đã hủy' THEN N'Đã hủy'
            WHEN @PhieuTT=N'Đã thanh toán' AND @HdTT=N'Đã thanh toán' THEN N'Chờ hoàn tiền/Đổi suất'
        END;
        IF @Moi IS NULL OR EXISTS (
            SELECT 1 FROM dbo.VE v WITH (UPDLOCK,HOLDLOCK)
            WHERE v.MaDatVe=@Id AND v.MaSuatChieu=@MaSuatChieu AND v.TrangThai IN (N'Đã xuất',N'Chưa xuất')
              AND (@PhieuTT=N'Đã thanh toán' AND NOT EXISTS (
                SELECT 1 FROM dbo.HOAN_TIEN h JOIN dbo.THANH_TOAN t ON h.MaThanhToan=t.MaThanhToan
                WHERE h.MaVe=v.MaVe AND h.LoaiHuy=N'Hủy suất (sự cố)' AND h.TienPhat=0
                  AND h.TienHoan=v.TienThucTra AND t.MaHoaDon=@Hd AND t.TrangThai=N'Thành công')))
            THROW 51044,N'Chưa xử lý hóa đơn hoặc tiền hoàn khi hủy suất.',1;

        UPDATE v SET TrangThai=@Moi
        FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe=v.MaDatVe
        WHERE d.KenhDat=N'Online' AND d.MaDatVe=@Id AND v.MaSuatChieu=@MaSuatChieu
          AND v.TrangThai IN (N'Đã xuất',N'Chưa xuất');
        SET @SoVe+=@@ROWCOUNT;
        UPDATE dbo.DAT_VE SET TrangThai=@Moi WHERE MaDatVe=@Id AND KenhDat=N'Online' AND TrangThai=@PhieuTT;
        SET @Hd=(SELECT MIN(MaHoaDon) FROM @Phieu WHERE MaHoaDon>@Hd);
    END;
END;
GO

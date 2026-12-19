USE CineMaxDB;
GO

CREATE OR ALTER PROCEDURE dbo.sp_KiemTraDoiTuongGanAnh
    @LoaiDoiTuong TINYINT,
    @MaDoiTuong INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT CONVERT(BIT, CASE
        WHEN @LoaiDoiTuong = 1 AND EXISTS (SELECT 1 FROM dbo.SAN_PHAM WHERE MaSanPham = @MaDoiTuong) THEN 1
        WHEN @LoaiDoiTuong = 2 AND EXISTS (SELECT 1 FROM dbo.COMBO WHERE MaCombo = @MaDoiTuong) THEN 1
        WHEN @LoaiDoiTuong = 3 AND EXISTS (SELECT 1 FROM dbo.PHIM WHERE MaPhim = @MaDoiTuong) THEN 1
        WHEN @LoaiDoiTuong = 4 AND (@MaDoiTuong = 0 OR EXISTS (SELECT 1 FROM dbo.BANNER WHERE MaBanner = @MaDoiTuong)) THEN 1
        WHEN @LoaiDoiTuong = 5 AND EXISTS (SELECT 1 FROM dbo.CUM_RAP WHERE MaCumRap = @MaDoiTuong) THEN 1
        ELSE 0 END) AS TonTai;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_GanTepAnh
    @LoaiDoiTuong TINYINT,
    @MaDoiTuong INT,
    @Bucket VARCHAR(63),
    @ObjectKey VARCHAR(512),
    @LoaiMime VARCHAR(100),
    @DungLuongByte BIGINT,
    @ChieuRongPx INT,
    @ChieuCaoPx INT,
    @TenTepGoc NVARCHAR(255),
    @TieuDe NVARCHAR(200) = NULL,
    @MoTa NVARCHAR(MAX) = NULL,
    @LinkLienKet NVARCHAR(2048) = NULL,
    @ThoiGianBatDau DATETIME2(0) = NULL,
    @ThoiGianKetThuc DATETIME2(0) = NULL,
    @TrangThai NVARCHAR(20) = NULL,
    @PhienBanPhim BINARY(8) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- Repository giữ giao tác để phân biệt lỗi ghi và trường hợp mất kết nối lúc COMMIT.
    IF @@TRANCOUNT = 0
        THROW 51000, N'Cần giao tác để ghi và gắn ảnh.', 1;
    IF @LoaiDoiTuong IS NULL OR @LoaiDoiTuong NOT IN (1, 2, 3, 4)
        THROW 51001, N'Loại đối tượng gắn ảnh không hợp lệ.', 1;

    INSERT dbo.TEP_ANH (Bucket, ObjectKey, LoaiMime, DungLuongByte, ChieuRongPx, ChieuCaoPx, TenTepGoc)
    VALUES (@Bucket, @ObjectKey, @LoaiMime, @DungLuongByte, @ChieuRongPx, @ChieuCaoPx, @TenTepGoc);

    DECLARE @MaAnh INT = CONVERT(INT, SCOPE_IDENTITY());

    IF @LoaiDoiTuong = 1
        UPDATE dbo.SAN_PHAM SET MaAnhDaiDien = @MaAnh WHERE MaSanPham = @MaDoiTuong;
    ELSE IF @LoaiDoiTuong = 2
        UPDATE dbo.COMBO SET MaAnhDaiDien = @MaAnh WHERE MaCombo = @MaDoiTuong;
    ELSE IF @LoaiDoiTuong = 3
    BEGIN
        UPDATE dbo.PHIM SET MaAnhPoster = @MaAnh, NgayCapNhat = DATEADD(HOUR, 7, SYSUTCDATETIME())
        WHERE MaPhim = @MaDoiTuong AND PhienBan = @PhienBanPhim;
        IF @@ROWCOUNT = 0 THROW 51101, N'Phim đã thay đổi.', 1;
        SELECT @MaAnh AS MaAnh;
        RETURN;
    END;

    ELSE IF @MaDoiTuong = 0
        INSERT dbo.BANNER (MaAnh, TieuDe, MoTa, LinkLienKet, ThoiGianBatDau, ThoiGianKetThuc, TrangThai)
        VALUES (@MaAnh, @TieuDe, @MoTa, @LinkLienKet, @ThoiGianBatDau, @ThoiGianKetThuc, @TrangThai);
    ELSE
        UPDATE dbo.BANNER SET MaAnh = @MaAnh WHERE MaBanner = @MaDoiTuong;

    SELECT CASE WHEN @@ROWCOUNT = 1 THEN @MaAnh END AS MaAnh;
END;
GO

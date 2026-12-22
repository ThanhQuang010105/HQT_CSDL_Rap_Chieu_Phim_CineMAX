USE CineMaxDB;
GO
CREATE OR ALTER PROCEDURE quay.sp_QuanTriHoanTre
    @MaQuanTri INT, @MaGiaoDich VARCHAR(50)=NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanTri AND LoaiNV=N'Quản trị hệ thống'
        AND TrangThai=N'Đang làm' AND TrangThaiTaiKhoan=N'Hoạt động')
    BEGIN SELECT 'KHONG_CO_QUYEN' AS MaKetQua; RETURN; END;
    IF @MaGiaoDich IS NOT NULL
    BEGIN
        UPDATE dbo.HOAN_GIAO_DICH_TRE SET TrangThai=N'Chờ cổng xác nhận',MaNguoiDuyet=@MaQuanTri,ThoiGianDuyet=quay.fn_BayGio()
        WHERE MaGiaoDich=@MaGiaoDich AND TrangThai=N'Chờ duyệt';
        IF NOT EXISTS(SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich=@MaGiaoDich)
        BEGIN SELECT 'KHONG_TIM_THAY' AS MaKetQua; RETURN; END;
    END;
    SELECT 'OK' AS MaKetQua;
    SELECT h.MaGiaoDich,h.MaHoaDon,h.PhuongThuc,h.SoTienDaThu,h.TrangThai,h.ThoiGianTiepNhan,
        h.ThoiGianDuyet,h.ThoiGianHoan,n.HoTen AS NguoiDuyet
    FROM dbo.HOAN_GIAO_DICH_TRE h LEFT JOIN dbo.NHAN_VIEN n ON n.MaNhanVien=h.MaNguoiDuyet
    WHERE @MaGiaoDich IS NULL OR h.MaGiaoDich=@MaGiaoDich
    ORDER BY h.ThoiGianTiepNhan DESC,h.MaGiaoDich;
END;
GO
CREATE OR ALTER PROCEDURE quay.sp_XacNhanHoanTre
    @MaGiaoDich VARCHAR(50),@MaHoaDon INT,@PhuongThuc NVARCHAR(20),@SoTien DECIMAL(18,2),@ThoiGianHoan DATETIME2(0)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.HOAN_GIAO_DICH_TRE SET TrangThai=N'Đã hoàn',ThoiGianHoan=@ThoiGianHoan
    WHERE MaGiaoDich=@MaGiaoDich AND MaHoaDon=@MaHoaDon AND PhuongThuc=@PhuongThuc AND SoTienDaThu=@SoTien
        AND TrangThai=N'Chờ cổng xác nhận' AND @ThoiGianHoan>=ThoiGianDuyet;
    IF @@ROWCOUNT=0 AND NOT EXISTS(SELECT 1 FROM dbo.HOAN_GIAO_DICH_TRE
        WHERE MaGiaoDich=@MaGiaoDich AND MaHoaDon=@MaHoaDon AND PhuongThuc=@PhuongThuc AND SoTienDaThu=@SoTien AND TrangThai=N'Đã hoàn')
        THROW 51000,N'Biên nhận hoàn không khớp khoản đã duyệt.',1;
END;
GO

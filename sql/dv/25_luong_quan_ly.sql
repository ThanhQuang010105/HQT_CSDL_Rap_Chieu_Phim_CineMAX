USE CineMaxDB;
GO
CREATE OR ALTER PROCEDURE dv.sp_LuongQuanLy
    @MaQuanTri INT, @MaNhanVien INT,
    @CapNhat BIT = 0, @LuongCoBan DECIMAL(18,2) = NULL,
    @HinhThucLuong NVARCHAR(30) = NULL, @LoaiHinhLamViec VARCHAR(20) = NULL,
    @LuongDaXem DECIMAL(18,2) = NULL,
    @HinhThucDaXem NVARCHAR(30) = NULL, @LoaiHinhDaXem VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaQuanTri
        AND LoaiNV=N'Quản trị hệ thống' AND TrangThai=N'Đang làm' AND TrangThaiTaiKhoan=N'Hoạt động')
    BEGIN SELECT 'KHONG_CO_QUYEN' AS MaKetQua; RETURN; END;

    IF @CapNhat=1
    BEGIN
        IF @LuongCoBan IS NULL OR @LuongCoBan<=0 OR @LuongDaXem IS NULL
            OR @HinhThucLuong IS NULL OR @HinhThucLuong NOT IN(N'Theo tháng',N'Theo giờ')
            OR @LoaiHinhLamViec IS NULL OR @LoaiHinhLamViec NOT IN('Full-time','Part-time')
        BEGIN SELECT 'DU_LIEU_KHONG_HOP_LE' AS MaKetQua; RETURN; END;
        UPDATE dbo.NHAN_VIEN
        SET LuongCoBan=@LuongCoBan,HinhThucLuong=@HinhThucLuong,LoaiHinhLamViec=@LoaiHinhLamViec
        WHERE MaNhanVien=@MaNhanVien AND LoaiNV=N'Quản lý'
            AND LuongCoBan=@LuongDaXem
            AND CONVERT(VARBINARY(60),COALESCE(HinhThucLuong,N''))=CONVERT(VARBINARY(60),COALESCE(@HinhThucDaXem,N''))
            AND CONVERT(VARBINARY(20),COALESCE(LoaiHinhLamViec,''))=CONVERT(VARBINARY(20),COALESCE(@LoaiHinhDaXem,''));
        IF @@ROWCOUNT=0
        BEGIN
            SELECT CASE WHEN EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaNhanVien AND LoaiNV=N'Quản lý')
                THEN 'LUONG_DA_THAY_DOI' ELSE 'KHONG_TIM_THAY_NHAN_VIEN' END AS MaKetQua;
            RETURN;
        END;
    END;
    IF NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaNhanVien AND LoaiNV=N'Quản lý')
    BEGIN SELECT 'KHONG_TIM_THAY_NHAN_VIEN' AS MaKetQua; RETURN; END;
    SELECT 'OK' AS MaKetQua;
    SELECT LuongCoBan,HinhThucLuong,LoaiHinhLamViec FROM dbo.NHAN_VIEN WHERE MaNhanVien=@MaNhanVien;
END;
GO

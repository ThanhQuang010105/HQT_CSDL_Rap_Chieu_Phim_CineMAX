-- =============================================================
-- FILE: 01_sp_contracts.sql  (STUB – trả kết quả cố định)
-- Chủ: Cả nhóm chốt ở tuần 2
-- Mô tả: Khai báo tên SP và tham số đã thống nhất.
--        Mỗi chủ sở hữu sẽ thay thế nội dung stub bằng SP thật
--        KHÔNG được đổi tên SP hoặc tên tham số sau khi chốt v1.0
-- =============================================================
USE CineMaxDB;
GO

-- [RAP – TV1] ------------------------------------------------
-- Giữ ghế tạm thời
CREATE OR ALTER PROCEDURE rap.sp_GiuGhe
    @MaSuat     INT,
    @MaGhe      INT,
    @MaNguoiGiu NVARCHAR(50),
    @SoPhutGiu  INT = 10
AS
BEGIN
    -- STUB: luon tra OK
    SELECT 'OK' AS KetQua, N'(STUB) Giu ghe thanh cong' AS ThongBao;
END
GO

-- Bán ghế (chuyển từ Đang giữ → Đã bán)
CREATE OR ALTER PROCEDURE rap.sp_BanGhe
    @MaSuat     INT,
    @MaGhe      INT,
    @MaNguoiGiu NVARCHAR(50)
AS
BEGIN
    SELECT 'OK' AS KetQua, N'(STUB) Ban ghe thanh cong' AS ThongBao;
END
GO

-- Trả ghế về Trống
CREATE OR ALTER PROCEDURE rap.sp_TraGhe
    @MaSuat INT,
    @MaGhe  INT
AS
BEGIN
    SELECT 'OK' AS KetQua, N'(STUB) Tra ghe thanh cong' AS ThongBao;
END
GO

-- [DATVE – TV2] -----------------------------------------------
-- Tạo phiếu đặt (dùng chung cả kênh Online và Quầy)
CREATE OR ALTER PROCEDURE datve.sp_TaoPhieuDat
    @MaTaiKhoan    NVARCHAR(50)  = NULL,  -- NULL nếu mua tại quầy
    @MaNhanVienLap NVARCHAR(50)  = NULL,  -- NULL nếu đặt online
    @Kenh          NVARCHAR(10),          -- 'Online' hoặc 'Quay'
    @MaSuat        INT,
    @DanhSachGhe   NVARCHAR(MAX)          -- JSON hoặc danh sách MaGhe cách nhau dấu phẩy
AS
BEGIN
    SELECT 0 AS MaPhieu, N'(STUB) Tao phieu dat thanh cong' AS ThongBao;
END
GO

-- Hủy toàn bộ vé theo suất (khi TV1 hủy suất/chuyển phòng)
CREATE OR ALTER PROCEDURE datve.sp_HuyVeTheoSuat
    @MaSuat INT,
    @LyDo   NVARCHAR(255)
AS
BEGIN
    SELECT 0 AS SoVeDaHuy, N'(STUB) Huy ve theo suat thanh cong' AS ThongBao;
END
GO

-- [QUAY – TV3] ------------------------------------------------
-- Thêm dòng dịch vụ vào hóa đơn chung
CREATE OR ALTER PROCEDURE quay.sp_ThemDongHoaDon
    @MaHoaDon  INT,
    @LoaiDong  NVARCHAR(20),    -- 'Ve' hoặc 'DichVu'
    @MaDichVu  INT,
    @SoLuong   INT,
    @DonGia    DECIMAL(18,2)
AS
BEGIN
    SELECT 'OK' AS KetQua, N'(STUB) Them dong hoa don thanh cong' AS ThongBao;
END
GO

-- [DV – TV4] --------------------------------------------------
-- Kiểm tra và trừ tồn kho (món lẻ)
CREATE OR ALTER PROCEDURE dv.sp_KiemTraVaTruKho
    @MaCumRap  INT,
    @MaDichVu  INT,
    @SoLuong   INT
AS
BEGIN
    SELECT 'OK' AS KetQua, N'(STUB) Kiem tra va tru kho thanh cong' AS ThongBao;
END
GO

-- Kiểm tra và trừ tồn kho (combo – rã ra từng món)
CREATE OR ALTER PROCEDURE dv.sp_KiemTraVaTruKhoCombo
    @MaCumRap INT,
    @MaCombo  INT,
    @SoLuong  INT
AS
BEGIN
    SELECT 'OK' AS KetQua, N'(STUB) Kiem tra va tru kho combo thanh cong' AS ThongBao;
END
GO

-- Ghi hoa hồng 1% cho nhân viên dịch vụ
CREATE OR ALTER PROCEDURE dv.sp_GhiHoaHong
    @MaNhanVien NVARCHAR(50),
    @SoTien     DECIMAL(18,2),
    @MaHoaDon   INT
AS
BEGIN
    SELECT 'OK' AS KetQua, N'(STUB) Ghi hoa hong thanh cong' AS ThongBao;
END
GO

PRINT N'Khoi tao tat ca SP stub thanh cong!';

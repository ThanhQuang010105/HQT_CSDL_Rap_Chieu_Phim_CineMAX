/* =====================================================================
   CineMaxDB - Script tao co so du lieu (SQL Server)
   Nguon: ERD nhom + bao cao thiet ke du lieu (32 bang, 53 khoa ngoai)
   Chay 00_create_database.sql truoc de tao CineMaxDB va cac schema.
   Tren database moi, mo file nay bang SSMS (UTF-8) va chay mot lan de tao bang, rang buoc va du lieu khoi tao.
   Phan cong bang theo ke hoach tong (chi de biet ai giu bang nao):
     TV1: CUM_RAP, PHONG_CHIEU, GHE, PHIM, BANG_GIA, SUAT_CHIEU,
          TRANG_THAI_GHE, LICH_SU_SUAT_CHIEU, BAO_TRI_GHE, BAO_TRI_PHONG
     TV2: KHACH_HANG, DAT_VE, VE, HOAN_TIEN
     TV3: LOAI_THE, THE_UU_DAI, LICH_SU_TY_LE_GIAM, HOA_DON, THANH_TOAN
     TV4: SAN_PHAM, COMBO, CHI_TIET_COMBO, DON_HANG_DICH_VU,
          CHI_TIET_DON_HANG, TON_KHO, BIEN_DONG_KHO, HOA_HONG,
          NHAN_VIEN, CA_LAM, PHAN_CONG_CA, DON_NGHI_PHEP, THAM_SO_HE_THONG
   ===================================================================== */

/* ---------- 0. Chon database CineMaxDB ---------- */
USE CineMaxDB;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* =====================================================================
   2. Nhom TV1: rap, phong, ghe, phim, bang gia
   ===================================================================== */
CREATE TABLE CUM_RAP (
    MaCumRap   INT IDENTITY(1,1) NOT NULL,
    TenCumRap  NVARCHAR(100) NOT NULL,
    ThanhPho   NVARCHAR(30)  NOT NULL,
    DiaChi     NVARCHAR(200) NOT NULL,
    CONSTRAINT PK_CUM_RAP PRIMARY KEY (MaCumRap),
    CONSTRAINT CK_CUM_RAP_ThanhPho CHECK (ThanhPho IN (N'Hà Nội', N'TP.HCM', N'Đà Nẵng', N'Cần Thơ'))
);
GO

CREATE TABLE PHONG_CHIEU (
    MaPhong    INT IDENTITY(1,1) NOT NULL,
    MaCumRap   INT NOT NULL,
    TenPhong   NVARCHAR(50) NOT NULL,
    LoaiPhong  NVARCHAR(20) NOT NULL,
    TrangThai  NVARCHAR(20) NOT NULL CONSTRAINT DF_PHONG_CHIEU_TrangThai DEFAULT N'Sẵn sàng',
    CONSTRAINT PK_PHONG_CHIEU PRIMARY KEY (MaPhong),
    CONSTRAINT FK_PHONG_CHIEU_CUM_RAP FOREIGN KEY (MaCumRap) REFERENCES CUM_RAP(MaCumRap),
    CONSTRAINT UQ_PHONG_CHIEU_Ten UNIQUE (MaCumRap, TenPhong),
    CONSTRAINT CK_PHONG_CHIEU_LoaiPhong CHECK (LoaiPhong IN (N'2D Standard', N'3D', N'IMAX', N'ScreenX')),
    CONSTRAINT CK_PHONG_CHIEU_TrangThai CHECK (TrangThai IN (N'Sẵn sàng', N'Đang dọn dẹp', N'Bảo trì'))
);
GO

CREATE TABLE GHE (
    MaGhe      INT IDENTITY(1,1) NOT NULL,
    MaPhong    INT NOT NULL,
    Hang       CHAR(1) NOT NULL,
    Cot        INT NOT NULL,
    LoaiGhe    NVARCHAR(20) NOT NULL CONSTRAINT DF_GHE_LoaiGhe DEFAULT N'Thường',
    TrangThai  NVARCHAR(20) NOT NULL CONSTRAINT DF_GHE_TrangThai DEFAULT N'Hoạt động',
    CONSTRAINT PK_GHE PRIMARY KEY (MaGhe),
    CONSTRAINT FK_GHE_PHONG_CHIEU FOREIGN KEY (MaPhong) REFERENCES PHONG_CHIEU(MaPhong),
    CONSTRAINT UQ_GHE_ViTri UNIQUE (MaPhong, Hang, Cot),
    CONSTRAINT CK_GHE_Hang CHECK (Hang LIKE '[A-Z]'),
    CONSTRAINT CK_GHE_Cot CHECK (Cot > 0),
    CONSTRAINT CK_GHE_LoaiGhe CHECK (LoaiGhe IN (N'Thường', N'VIP', N'Đôi')),
    CONSTRAINT CK_GHE_TrangThai CHECK (TrangThai IN (N'Hoạt động', N'Bảo trì'))
);
GO
CREATE INDEX IX_GHE_MaPhong ON GHE(MaPhong) INCLUDE (Hang, Cot, LoaiGhe, TrangThai);
GO

CREATE TABLE PHIM (
    MaPhim       INT IDENTITY(1,1) NOT NULL,
    TenPhim      NVARCHAR(200) NOT NULL,
    ThoiLuong    INT NOT NULL,            -- phut
    DaoDien      NVARCHAR(100) NULL,
    TheLoai      NVARCHAR(100) NULL,
    GioiHanTuoi  INT NOT NULL CONSTRAINT DF_PHIM_GioiHanTuoi DEFAULT 0,
    MoTa         NVARCHAR(MAX) NULL,
    LinkTrailer  NVARCHAR(2048) NULL,
    NgonNgu      NVARCHAR(200) NULL,
    QuocGia      NVARCHAR(200) NULL,
    DienVien     NVARCHAR(MAX) NULL,
    CONSTRAINT PK_PHIM PRIMARY KEY (MaPhim),
    CONSTRAINT CK_PHIM_ThoiLuong CHECK (ThoiLuong > 0),
    CONSTRAINT CK_PHIM_GioiHanTuoi CHECK (GioiHanTuoi IN (0, 13, 16, 18))
);
GO

CREATE TABLE BANG_GIA (
    MaGia         INT IDENTITY(1,1) NOT NULL,
    LoaiPhong     NVARCHAR(20) NOT NULL,
    KhungGio      NVARCHAR(20) NOT NULL,
    LoaiNgay      NVARCHAR(20) NOT NULL,
    GiaVe         DECIMAL(18,2) NOT NULL,
    NgayApDung    DATE NOT NULL,
    NgayKetThuc   DATE NULL,
    CONSTRAINT PK_BANG_GIA PRIMARY KEY (MaGia),
    CONSTRAINT CK_BANG_GIA_LoaiPhong CHECK (LoaiPhong IN (N'2D Standard', N'3D', N'IMAX', N'ScreenX')),
    CONSTRAINT CK_BANG_GIA_KhungGio CHECK (KhungGio IN (N'Suất sớm', N'Suất tối')),
    CONSTRAINT CK_BANG_GIA_LoaiNgay CHECK (LoaiNgay IN (N'Ngày thường', N'Cuối tuần', N'Lễ')),
    CONSTRAINT CK_BANG_GIA_GiaVe CHECK (GiaVe > 0),
    CONSTRAINT CK_BANG_GIA_Ngay CHECK (NgayKetThuc IS NULL OR NgayKetThuc >= NgayApDung)
);
GO

/* =====================================================================
   3. NHAN_VIEN (tao som vi nhieu bang tham chieu)
   ===================================================================== */
CREATE TABLE NHAN_VIEN (
    MaNhanVien         INT IDENTITY(1,1) NOT NULL,
    LoaiNV             NVARCHAR(30) NOT NULL,
    HoTen              NVARCHAR(100) NOT NULL,
    NgaySinh           DATE NOT NULL,
    GioiTinh           NVARCHAR(5) NOT NULL,
    CMND_CCCD          VARCHAR(12) NOT NULL,
    DiaChi             NVARCHAR(200) NULL,
    DienThoai          CHAR(10) NOT NULL,
    ChucVu             NVARCHAR(50) NULL,
    LuongCoBan         DECIMAL(18,2) NOT NULL,
    TrangThai          NVARCHAR(20) NOT NULL CONSTRAINT DF_NHAN_VIEN_TrangThai DEFAULT N'Đang làm',
    TenDangNhap       VARCHAR(50) NULL,
    MatKhauMaHoa      VARCHAR(255) NULL,
    TrangThaiTaiKhoan NVARCHAR(20) NOT NULL
        CONSTRAINT DF_NHAN_VIEN_TTTK DEFAULT N'Chưa có tài khoản',
    CONSTRAINT PK_NHAN_VIEN PRIMARY KEY (MaNhanVien),
    CONSTRAINT UQ_NHAN_VIEN_CMND UNIQUE (CMND_CCCD),
    CONSTRAINT CK_NHAN_VIEN_LoaiNV CHECK (LoaiNV IN (N'Quản lý', N'Bán vé', N'Dịch vụ', N'Soát vé', N'Kỹ thuật', N'Quản trị hệ thống')),
    CONSTRAINT CK_NHAN_VIEN_GioiTinh CHECK (GioiTinh IN (N'Nam', N'Nữ', N'Khác')),
    CONSTRAINT CK_NHAN_VIEN_CMND CHECK (LEN(CMND_CCCD) IN (9, 12) AND CMND_CCCD NOT LIKE '%[^0-9]%'),
    CONSTRAINT CK_NHAN_VIEN_DienThoai CHECK (DienThoai LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
    CONSTRAINT CK_NHAN_VIEN_Luong CHECK (LuongCoBan > 0),
    CONSTRAINT CK_NHAN_VIEN_TrangThai CHECK (TrangThai IN (N'Đang làm', N'Nghỉ việc')),
    CONSTRAINT CK_NHAN_VIEN_TTTK CHECK (
        (TrangThaiTaiKhoan = N'Chưa có tài khoản'
        AND TenDangNhap IS NULL AND MatKhauMaHoa IS NULL)
        OR
        (TrangThaiTaiKhoan IN (N'Hoạt động', N'Khóa')
        AND TenDangNhap IS NOT NULL AND LEN(TenDangNhap) > 0
        AND MatKhauMaHoa IS NOT NULL AND LEN(MatKhauMaHoa) > 0)
    )
);
GO

CREATE UNIQUE INDEX UX_NHAN_VIEN_TenDangNhap
ON dbo.NHAN_VIEN (TenDangNhap)
WHERE TenDangNhap IS NOT NULL;
GO

/* =====================================================================
   4. Nhom TV1 (tiep): suat chieu, trang thai ghe, lich su, bao tri
   ===================================================================== */
CREATE TABLE SUAT_CHIEU (
    MaSuatChieu            INT IDENTITY(1,1) NOT NULL,
    MaPhim                 INT NOT NULL,
    MaPhong                INT NOT NULL,
    MaGia                  INT NOT NULL,
    MaNhanVien             INT NOT NULL,          -- quan ly lap suat
    ThoiGianBatDau         DATETIME2(0) NOT NULL,
    ThoiGianKetThuc        DATETIME2(0) NOT NULL, -- = BatDau + ThoiLuong + PhutDonDep (SP tinh)
    ThoiGianHetHanDangKy   DATETIME2(0) NOT NULL, -- = BatDau - PhutDongBanTruocGio (SP tinh)
    TrangThai              NVARCHAR(20) NOT NULL CONSTRAINT DF_SUAT_CHIEU_TrangThai DEFAULT N'Mở bán',
    CONSTRAINT PK_SUAT_CHIEU PRIMARY KEY (MaSuatChieu),
    CONSTRAINT FK_SUAT_CHIEU_PHIM      FOREIGN KEY (MaPhim)     REFERENCES PHIM(MaPhim),
    CONSTRAINT FK_SUAT_CHIEU_PHONG     FOREIGN KEY (MaPhong)    REFERENCES PHONG_CHIEU(MaPhong),
    CONSTRAINT FK_SUAT_CHIEU_BANG_GIA  FOREIGN KEY (MaGia)      REFERENCES BANG_GIA(MaGia),
    CONSTRAINT FK_SUAT_CHIEU_NHAN_VIEN FOREIGN KEY (MaNhanVien) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT UQ_SUAT_CHIEU_Phong_BatDau UNIQUE (MaPhong, ThoiGianBatDau),
    CONSTRAINT CK_SUAT_CHIEU_TrangThai CHECK (TrangThai IN (N'Mở bán', N'Đã hủy')),
    CONSTRAINT CK_SUAT_CHIEU_ThoiGian CHECK (ThoiGianKetThuc > ThoiGianBatDau AND ThoiGianHetHanDangKy <= ThoiGianBatDau)
);
GO

-- Thuc the yeu: moi (suat, ghe) co mot dong trang thai
CREATE TABLE TRANG_THAI_GHE (
    MaSuatChieu   INT NOT NULL,
    MaGhe         INT NOT NULL,
    TrangThaiGhe  TINYINT NOT NULL CONSTRAINT DF_TTG_TrangThai DEFAULT 0,  -- 0 Trong, 1 Dang giu cho, 2 Da ban, 3 Bao tri
    CONSTRAINT PK_TRANG_THAI_GHE PRIMARY KEY (MaSuatChieu, MaGhe),
    CONSTRAINT FK_TTG_SUAT_CHIEU FOREIGN KEY (MaSuatChieu) REFERENCES SUAT_CHIEU(MaSuatChieu),
    CONSTRAINT FK_TTG_GHE        FOREIGN KEY (MaGhe)       REFERENCES GHE(MaGhe),
    CONSTRAINT CK_TTG_TrangThai CHECK (TrangThaiGhe IN (0, 1, 2, 3))
);
GO

CREATE TABLE LICH_SU_SUAT_CHIEU (
    MaLichSu      INT IDENTITY(1,1) NOT NULL,
    MaSuatChieu   INT NOT NULL,
    MaNhanVien    INT NOT NULL,
    MaPhongCu     INT NULL,
    MaPhongMoi    INT NULL,
    LoaiXuLy      NVARCHAR(20) NOT NULL,
    ThoiGianXuLy  DATETIME2(0) NOT NULL CONSTRAINT DF_LSSC_ThoiGian DEFAULT SYSDATETIME(),
    LyDo          NVARCHAR(300) NULL,
    CONSTRAINT PK_LICH_SU_SUAT_CHIEU PRIMARY KEY (MaLichSu),
    CONSTRAINT FK_LSSC_SUAT_CHIEU FOREIGN KEY (MaSuatChieu) REFERENCES SUAT_CHIEU(MaSuatChieu),
    CONSTRAINT FK_LSSC_NHAN_VIEN  FOREIGN KEY (MaNhanVien)  REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT FK_LSSC_PHONG_CU   FOREIGN KEY (MaPhongCu)   REFERENCES PHONG_CHIEU(MaPhong),
    CONSTRAINT FK_LSSC_PHONG_MOI  FOREIGN KEY (MaPhongMoi)  REFERENCES PHONG_CHIEU(MaPhong),
    CONSTRAINT CK_LSSC_LoaiXuLy CHECK (LoaiXuLy IN (N'Hủy suất', N'Chuyển phòng')),
    CONSTRAINT CK_LSSC_Phong CHECK (
           (LoaiXuLy = N'Chuyển phòng' AND MaPhongCu IS NOT NULL AND MaPhongMoi IS NOT NULL AND MaPhongCu <> MaPhongMoi)
        OR (LoaiXuLy = N'Hủy suất' AND MaPhongMoi IS NULL))
);
GO

CREATE TABLE BAO_TRI_GHE (
    MaBaoTriGhe      INT IDENTITY(1,1) NOT NULL,
    MaGhe            INT NOT NULL,
    MaNhanVien       INT NOT NULL,        -- nhan vien ky thuat
    ThoiGianBaoHong  DATETIME2(0) NOT NULL,
    ThoiGianHoanTat  DATETIME2(0) NULL,
    MoTa             NVARCHAR(300) NULL,
    TrangThai        NVARCHAR(20) NOT NULL CONSTRAINT DF_BTG_TrangThai DEFAULT N'Đang bảo trì',
    CONSTRAINT PK_BAO_TRI_GHE PRIMARY KEY (MaBaoTriGhe),
    CONSTRAINT FK_BTG_GHE       FOREIGN KEY (MaGhe)       REFERENCES GHE(MaGhe),
    CONSTRAINT FK_BTG_NHAN_VIEN FOREIGN KEY (MaNhanVien)  REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT CK_BTG_TrangThai CHECK (TrangThai IN (N'Đang bảo trì', N'Hoàn tất')),
    CONSTRAINT CK_BTG_ThoiGian CHECK (ThoiGianHoanTat IS NULL OR ThoiGianHoanTat >= ThoiGianBaoHong)
);
GO

CREATE TABLE BAO_TRI_PHONG (
    MaBaoTriPhong    INT IDENTITY(1,1) NOT NULL,
    MaPhong          INT NOT NULL,
    MaNhanVien       INT NOT NULL,        -- nhan vien ky thuat
    LoaiThietBi      NVARCHAR(50) NOT NULL,   -- may chieu, am thanh...
    ThoiGianBatDau   DATETIME2(0) NOT NULL,
    ThoiGianKetThuc  DATETIME2(0) NULL,
    MoTa             NVARCHAR(300) NULL,
    TrangThai        NVARCHAR(20) NOT NULL CONSTRAINT DF_BTP_TrangThai DEFAULT N'Đang bảo trì',
    CONSTRAINT PK_BAO_TRI_PHONG PRIMARY KEY (MaBaoTriPhong),
    CONSTRAINT FK_BTP_PHONG     FOREIGN KEY (MaPhong)      REFERENCES PHONG_CHIEU(MaPhong),
    CONSTRAINT FK_BTP_NHAN_VIEN FOREIGN KEY (MaNhanVien)   REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT CK_BTP_TrangThai CHECK (TrangThai IN (N'Đang bảo trì', N'Hoàn tất')),
    CONSTRAINT CK_BTP_ThoiGian CHECK (ThoiGianKetThuc IS NULL OR ThoiGianKetThuc >= ThoiGianBatDau)
);
GO

/* =====================================================================
   5. Nhom TV2: KHACH_HANG
   ===================================================================== */
CREATE TABLE KHACH_HANG (
    MaKhachHang        INT IDENTITY(1,1) NOT NULL,
    HoTen              NVARCHAR(100) NOT NULL,
    NgaySinh           DATE NULL,
    GioiTinh           NVARCHAR(5) NULL,
    CMND_CCCD          VARCHAR(12) NULL,
    DiaChi             NVARCHAR(200) NULL,
    DienThoai          CHAR(10) NULL,
    Email              VARCHAR(100) NULL,
    TenDangNhap        VARCHAR(50) NULL,
    MatKhauMaHoa       VARCHAR(255) NULL,       -- chi luu gia tri bam; NULL voi khach vang lai
    TrangThaiTaiKhoan  NVARCHAR(20) NOT NULL CONSTRAINT DF_KHACH_HANG_TTTK DEFAULT N'Hoạt động',
    CONSTRAINT PK_KHACH_HANG PRIMARY KEY (MaKhachHang),
    CONSTRAINT CK_KHACH_HANG_GioiTinh CHECK (GioiTinh IS NULL OR GioiTinh IN (N'Nam', N'Nữ', N'Khác')),
    CONSTRAINT CK_KHACH_HANG_CMND CHECK (CMND_CCCD IS NULL OR (LEN(CMND_CCCD) IN (9, 12) AND CMND_CCCD NOT LIKE '%[^0-9]%')),
    CONSTRAINT CK_KHACH_HANG_DienThoai CHECK (DienThoai IS NULL OR DienThoai LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
    CONSTRAINT CK_KHACH_HANG_TTTK CHECK (TrangThaiTaiKhoan IN (N'Hoạt động', N'Khóa')),
    CONSTRAINT CK_KHACH_HANG_TaiKhoan CHECK (
        (TenDangNhap IS NULL AND MatKhauMaHoa IS NULL)
        OR (TenDangNhap IS NOT NULL AND LEN(TenDangNhap) > 0
            AND MatKhauMaHoa IS NOT NULL AND LEN(MatKhauMaHoa) > 0)
    )
);
GO
-- TenDangNhap, CMND/CCCD va Email duy nhat khi co gia tri (UNIQUE thuong chi cho phep mot NULL)
CREATE UNIQUE INDEX UX_KHACH_HANG_TenDangNhap ON KHACH_HANG(TenDangNhap) WHERE TenDangNhap IS NOT NULL;
CREATE UNIQUE INDEX UX_KHACH_HANG_CMND  ON KHACH_HANG(CMND_CCCD) WHERE CMND_CCCD IS NOT NULL;
CREATE UNIQUE INDEX UX_KHACH_HANG_Email ON KHACH_HANG(Email)     WHERE Email IS NOT NULL;
GO

/* =====================================================================
   6. Nhom TV3: the uu dai, hoa don
   ===================================================================== */
CREATE TABLE LOAI_THE (
    MaLoaiThe   INT IDENTITY(1,1) NOT NULL,
    TenLoaiThe  NVARCHAR(30) NOT NULL,
    TyLeGiam    DECIMAL(4,2) NOT NULL,
    CONSTRAINT PK_LOAI_THE PRIMARY KEY (MaLoaiThe),
    CONSTRAINT UQ_LOAI_THE_Ten UNIQUE (TenLoaiThe),
    CONSTRAINT CK_LOAI_THE_Ten CHECK (TenLoaiThe IN (N'Học sinh', N'Sinh viên', N'Thành viên')),
    CONSTRAINT CK_LOAI_THE_TyLeGiam CHECK (TyLeGiam BETWEEN 0.05 AND 0.20)
);
GO

CREATE TABLE THE_UU_DAI (
    MaThe        INT IDENTITY(1,1) NOT NULL,
    MaKhachHang  INT NOT NULL,
    MaLoaiThe    INT NOT NULL,
    NgayBatDau   DATE NOT NULL,
    NgayKetThuc  DATE NOT NULL,
    TrangThai    NVARCHAR(20) NOT NULL CONSTRAINT DF_THE_UU_DAI_TrangThai DEFAULT N'Còn hiệu lực',
    CONSTRAINT PK_THE_UU_DAI PRIMARY KEY (MaThe),
    CONSTRAINT FK_THE_UU_DAI_KHACH_HANG FOREIGN KEY (MaKhachHang) REFERENCES KHACH_HANG(MaKhachHang),
    CONSTRAINT FK_THE_UU_DAI_LOAI_THE   FOREIGN KEY (MaLoaiThe)   REFERENCES LOAI_THE(MaLoaiThe),
    CONSTRAINT CK_THE_UU_DAI_TrangThai CHECK (TrangThai IN (N'Còn hiệu lực', N'Hết hạn', N'Khóa')),
    CONSTRAINT CK_THE_UU_DAI_Ngay CHECK (NgayKetThuc >= NgayBatDau)
);
GO

CREATE TABLE LICH_SU_TY_LE_GIAM (
    MaLichSu         INT IDENTITY(1,1) NOT NULL,
    MaLoaiThe        INT NOT NULL,
    MaNhanVien       INT NOT NULL,          -- nguoi cap nhat ty le giam
    TyLeGiamCu       DECIMAL(4,2) NOT NULL,
    TyLeGiamMoi      DECIMAL(4,2) NOT NULL,
    ThoiGianCapNhat  DATETIME2(0) NOT NULL CONSTRAINT DF_LSTLG_ThoiGian DEFAULT SYSDATETIME(),
    CONSTRAINT PK_LICH_SU_TY_LE_GIAM PRIMARY KEY (MaLichSu),
    CONSTRAINT FK_LSTLG_LOAI_THE  FOREIGN KEY (MaLoaiThe)  REFERENCES LOAI_THE(MaLoaiThe),
    CONSTRAINT FK_LSTLG_NHAN_VIEN FOREIGN KEY (MaNhanVien) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT CK_LSTLG_TyLe CHECK (TyLeGiamCu BETWEEN 0.05 AND 0.20 AND TyLeGiamMoi BETWEEN 0.05 AND 0.20),
    CONSTRAINT CK_LSTLG_KhacNhau CHECK (TyLeGiamCu <> TyLeGiamMoi)
);
GO

CREATE TABLE HOA_DON (
    MaHoaDon       INT IDENTITY(1,1) NOT NULL,
    MaThe          INT NULL,
    TongTienGoc    DECIMAL(18,2) NOT NULL CONSTRAINT DF_HOA_DON_Goc DEFAULT 0,
    TongGiam       DECIMAL(18,2) NOT NULL CONSTRAINT DF_HOA_DON_Giam DEFAULT 0,
    TongThanhToan  DECIMAL(18,2) NOT NULL CONSTRAINT DF_HOA_DON_TT DEFAULT 0,
    NgayLap        DATETIME2(0) NOT NULL CONSTRAINT DF_HOA_DON_NgayLap DEFAULT SYSDATETIME(),
    NgayXuat       DATETIME2(0) NULL,    -- NULL khi con cho thanh toan
    TrangThai      NVARCHAR(20) NOT NULL CONSTRAINT DF_HOA_DON_TrangThai DEFAULT N'Chờ thanh toán',
    CONSTRAINT PK_HOA_DON PRIMARY KEY (MaHoaDon),
    CONSTRAINT FK_HOA_DON_THE_UU_DAI FOREIGN KEY (MaThe) REFERENCES THE_UU_DAI(MaThe),
    CONSTRAINT CK_HOA_DON_TrangThai CHECK (TrangThai IN (N'Chờ thanh toán', N'Đã thanh toán', N'Đã hủy')),
    CONSTRAINT CK_HOA_DON_Tien CHECK (TongTienGoc >= 0 AND TongGiam >= 0 AND TongThanhToan >= 0
                                      AND TongThanhToan = TongTienGoc - TongGiam)
);
GO

/* =====================================================================
   7. Nhom TV2: DAT_VE, VE
   ===================================================================== */
CREATE TABLE DAT_VE (
    MaDatVe        INT IDENTITY(1,1) NOT NULL,
    MaKhachHang    INT NULL,
    MaNhanVien     INT NULL,
    MaHoaDon       INT NOT NULL,           -- hoa don "Cho thanh toan" tao truoc, cung giao tac
    ThoiGianDat    DATETIME2(0) NOT NULL CONSTRAINT DF_DAT_VE_ThoiGianDat DEFAULT SYSDATETIME(),
    KenhDat        NVARCHAR(10) NOT NULL,
    TrangThai      NVARCHAR(30) NOT NULL CONSTRAINT DF_DAT_VE_TrangThai DEFAULT N'Đang giữ chỗ',
    ThoiGianHetHan DATETIME2(0) NOT NULL,  -- min(ThoiGianDat + ThoiGianGiuGhe, ThoiGianHetHanDangKy)
    CONSTRAINT PK_DAT_VE PRIMARY KEY (MaDatVe),
    CONSTRAINT FK_DAT_VE_KHACH_HANG FOREIGN KEY (MaKhachHang) REFERENCES KHACH_HANG(MaKhachHang),
    CONSTRAINT FK_DAT_VE_NHAN_VIEN  FOREIGN KEY (MaNhanVien)  REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT FK_DAT_VE_HOA_DON    FOREIGN KEY (MaHoaDon)    REFERENCES HOA_DON(MaHoaDon),
    CONSTRAINT UQ_DAT_VE_HoaDon UNIQUE (MaHoaDon),
    CONSTRAINT CK_DAT_VE_KenhDat CHECK (KenhDat IN (N'Online', N'Quầy')),
    CONSTRAINT CK_DAT_VE_TrangThai CHECK (TrangThai IN (N'Đang giữ chỗ', N'Đã thanh toán', N'Đã hủy', N'Hết hạn', N'Chờ hoàn tiền/Đổi suất')),
    CONSTRAINT CK_DAT_VE_Kenh_NguoiDat CHECK (
           (KenhDat = N'Online' AND MaNhanVien IS NULL
                AND (MaKhachHang IS NOT NULL OR TrangThai IN (N'Đang giữ chỗ', N'Đã hủy', N'Hết hạn')))
        OR (KenhDat = N'Quầy'   AND MaNhanVien IS NOT NULL))
);
GO
CREATE INDEX IX_DAT_VE_KhachHang_ThoiGianDat
    ON DAT_VE(MaKhachHang, ThoiGianDat)
    INCLUDE (TrangThai, ThoiGianHetHan)
    WHERE MaKhachHang IS NOT NULL;
CREATE INDEX IX_DAT_VE_DangGiuCho_HetHan
    ON DAT_VE(ThoiGianHetHan)
    WHERE TrangThai = N'Đang giữ chỗ';
GO

CREATE TABLE VE (
    MaVe           INT IDENTITY(1,1) NOT NULL,
    MaDatVe        INT NOT NULL,
    MaSuatChieu    INT NOT NULL,
    MaGhe          INT NOT NULL,
    GiaVeApDung    DECIMAL(18,2) NOT NULL,   -- gia chot tai thoi diem dat
    TienThucTra    DECIMAL(18,2) NOT NULL,   -- tien thuc tra sau uu dai cua tung ve
    TrangThai      NVARCHAR(30) NOT NULL CONSTRAINT DF_VE_TrangThai DEFAULT N'Chưa xuất',
    ThoiGianXuat   DATETIME2(0) NULL,
    CONSTRAINT PK_VE PRIMARY KEY (MaVe),
    CONSTRAINT FK_VE_DAT_VE FOREIGN KEY (MaDatVe) REFERENCES DAT_VE(MaDatVe),
    CONSTRAINT FK_VE_TRANG_THAI_GHE FOREIGN KEY (MaSuatChieu, MaGhe) REFERENCES TRANG_THAI_GHE(MaSuatChieu, MaGhe),
    CONSTRAINT CK_VE_TrangThai CHECK (TrangThai IN (N'Chưa xuất', N'Đã xuất', N'Đã hủy', N'Chờ hoàn tiền/Đổi suất')),
    CONSTRAINT CK_VE_Gia CHECK (GiaVeApDung > 0),
    CONSTRAINT CK_VE_TienThucTra CHECK (TienThucTra >= 0 AND TienThucTra <= GiaVeApDung)
);
GO
-- RB08: moi (suat, ghe) chi co toi da mot ve con hieu luc (ve da huy / cho hoan tien thi khong tinh)
CREATE UNIQUE INDEX UX_VE_Suat_Ghe_ConHieuLuc ON VE(MaSuatChieu, MaGhe)
    WHERE TrangThai IN (N'Chưa xuất', N'Đã xuất');
CREATE INDEX IX_VE_MaDatVe_TrangThai ON VE(MaDatVe, TrangThai);
GO

/* =====================================================================
   8. Nhom TV3, TV2: THANH_TOAN, HOAN_TIEN
   ===================================================================== */
CREATE TABLE THANH_TOAN (
    MaThanhToan        INT IDENTITY(1,1) NOT NULL,
    MaHoaDon           INT NOT NULL,
    MaNhanVien         INT NULL,            -- thu ngan xac nhan, NULL voi online
    PhuongThuc         NVARCHAR(20) NOT NULL,
    SoTien             DECIMAL(18,2) NOT NULL,
    ThoiGianThanhToan  DATETIME2(0) NOT NULL CONSTRAINT DF_THANH_TOAN_ThoiGian DEFAULT SYSDATETIME(),
    MaGiaoDich         VARCHAR(50) NULL,
    TrangThai          NVARCHAR(20) NOT NULL CONSTRAINT DF_THANH_TOAN_TrangThai DEFAULT N'Thành công',
    CONSTRAINT PK_THANH_TOAN PRIMARY KEY (MaThanhToan),
    CONSTRAINT FK_THANH_TOAN_HOA_DON   FOREIGN KEY (MaHoaDon)   REFERENCES HOA_DON(MaHoaDon),
    CONSTRAINT FK_THANH_TOAN_NHAN_VIEN FOREIGN KEY (MaNhanVien) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT CK_THANH_TOAN_PhuongThuc CHECK (PhuongThuc IN (N'Ví điện tử', N'Thẻ', N'Tiền mặt', N'QR')),
    CONSTRAINT CK_THANH_TOAN_TrangThai CHECK (TrangThai IN (N'Thành công', N'Thất bại', N'Đã hủy')),
    CONSTRAINT CK_THANH_TOAN_SoTien CHECK (SoTien > 0)
);
GO
-- Luu ca giao dich that bai (1 : 0..n) nhung moi hoa don chi co toi da 1 thanh toan thanh cong
CREATE UNIQUE INDEX UX_THANH_TOAN_ThanhCong ON THANH_TOAN(MaHoaDon) WHERE TrangThai = N'Thành công';
CREATE UNIQUE INDEX UX_THANH_TOAN_MaGiaoDich ON THANH_TOAN(MaGiaoDich) WHERE MaGiaoDich IS NOT NULL;
GO

CREATE TABLE HOAN_TIEN (
    MaHoanTien     INT IDENTITY(1,1) NOT NULL,
    MaVe           INT NOT NULL,
    MaThanhToan    INT NOT NULL,
    MaNhanVien     INT NULL,
    ThoiGianHuy    DATETIME2(0) NOT NULL CONSTRAINT DF_HOAN_TIEN_ThoiGianHuy DEFAULT SYSDATETIME(),
    LoaiHuy        NVARCHAR(30) NOT NULL,
    TienPhat       DECIMAL(18,2) NOT NULL CONSTRAINT DF_HOAN_TIEN_Phat DEFAULT 0,
    TienHoan       DECIMAL(18,2) NOT NULL CONSTRAINT DF_HOAN_TIEN_Hoan DEFAULT 0,
    TrangThai      NVARCHAR(20) NOT NULL CONSTRAINT DF_HOAN_TIEN_TrangThai DEFAULT N'Chờ hoàn tiền',
    ThoiGianHoan   DATETIME2(0) NULL,
    CONSTRAINT PK_HOAN_TIEN PRIMARY KEY (MaHoanTien),
    CONSTRAINT FK_HOAN_TIEN_VE         FOREIGN KEY (MaVe)        REFERENCES VE(MaVe),
    CONSTRAINT FK_HOAN_TIEN_THANH_TOAN FOREIGN KEY (MaThanhToan) REFERENCES THANH_TOAN(MaThanhToan),
    CONSTRAINT FK_HOAN_TIEN_NHAN_VIEN  FOREIGN KEY (MaNhanVien)  REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT UQ_HOAN_TIEN_Ve UNIQUE (MaVe),
    CONSTRAINT CK_HOAN_TIEN_LoaiHuy CHECK (LoaiHuy IN (N'Hủy sớm', N'Hủy muộn', N'Bỏ chiếu', N'Hủy suất (sự cố)')),
    CONSTRAINT CK_HOAN_TIEN_TrangThai CHECK (TrangThai IN (N'Chờ hoàn tiền', N'Đã hoàn tiền')),
    CONSTRAINT CK_HOAN_TIEN_Tien CHECK (TienPhat >= 0 AND TienHoan >= 0)
);
GO

/* =====================================================================
   9. Nhom TV4: dich vu, kho, hoa hong, nhan su, tham so
   ===================================================================== */
CREATE TABLE SAN_PHAM (
    MaSanPham    INT IDENTITY(1,1) NOT NULL,
    TenSanPham   NVARCHAR(100) NOT NULL,
    LoaiSanPham  NVARCHAR(20) NOT NULL,
    DonViTinh    NVARCHAR(20) NOT NULL,
    DonGia       DECIMAL(18,2) NOT NULL,
    TrangThai    NVARCHAR(20) NOT NULL CONSTRAINT DF_SAN_PHAM_TrangThai DEFAULT N'Đang bán',
    CONSTRAINT PK_SAN_PHAM PRIMARY KEY (MaSanPham),
    CONSTRAINT CK_SAN_PHAM_Loai CHECK (LoaiSanPham IN (N'Bắp', N'Nước', N'Souvenir', N'Khác')),
    CONSTRAINT CK_SAN_PHAM_TrangThai CHECK (TrangThai IN (N'Đang bán', N'Ngừng bán')),
    CONSTRAINT CK_SAN_PHAM_DonGia CHECK (DonGia > 0)
);
GO

CREATE TABLE COMBO (
    MaCombo    INT IDENTITY(1,1) NOT NULL,
    TenCombo   NVARCHAR(100) NOT NULL,
    GiaCombo   DECIMAL(18,2) NOT NULL,
    MoTa       NVARCHAR(300) NULL,
    TrangThai  NVARCHAR(20) NOT NULL CONSTRAINT DF_COMBO_TrangThai DEFAULT N'Đang bán',
    CONSTRAINT PK_COMBO PRIMARY KEY (MaCombo),
    CONSTRAINT CK_COMBO_Gia CHECK (GiaCombo > 0),
    CONSTRAINT CK_COMBO_TrangThai CHECK (TrangThai IN (N'Đang bán', N'Ngừng bán'))
);
GO

CREATE TABLE CHI_TIET_COMBO (
    MaCombo    INT NOT NULL,
    MaSanPham  INT NOT NULL,
    SoLuong    INT NOT NULL,
    CONSTRAINT PK_CHI_TIET_COMBO PRIMARY KEY (MaCombo, MaSanPham),
    CONSTRAINT FK_CTC_COMBO    FOREIGN KEY (MaCombo)   REFERENCES COMBO(MaCombo),
    CONSTRAINT FK_CTC_SAN_PHAM FOREIGN KEY (MaSanPham) REFERENCES SAN_PHAM(MaSanPham),
    CONSTRAINT CK_CTC_SoLuong CHECK (SoLuong > 0)
);
GO

CREATE TABLE DON_HANG_DICH_VU (
    MaDonHang    INT IDENTITY(1,1) NOT NULL,
    MaHoaDon     INT NULL,
    MaCumRap     INT NOT NULL,
    MaKhachHang  INT NULL,            -- khach co the khong co tai khoan
    MaNhanVien   INT NULL,            -- NULL khi dang ky online
    ThoiGianDat  DATETIME2(0) NOT NULL CONSTRAINT DF_DHDV_ThoiGianDat DEFAULT SYSDATETIME(),
    ThoiDiemGiao DATETIME2(0) NULL,   -- NULL khi chua giao
    TongTien     DECIMAL(18,2) NOT NULL CONSTRAINT DF_DHDV_TongTien DEFAULT 0,
    TrangThai    NVARCHAR(20) NOT NULL CONSTRAINT DF_DHDV_TrangThai DEFAULT N'Chờ thanh toán',
    CONSTRAINT PK_DON_HANG_DICH_VU PRIMARY KEY (MaDonHang),
    CONSTRAINT FK_DHDV_HOA_DON    FOREIGN KEY (MaHoaDon)    REFERENCES HOA_DON(MaHoaDon),
    CONSTRAINT FK_DHDV_CUM_RAP    FOREIGN KEY (MaCumRap)    REFERENCES CUM_RAP(MaCumRap),
    CONSTRAINT FK_DHDV_KHACH_HANG FOREIGN KEY (MaKhachHang) REFERENCES KHACH_HANG(MaKhachHang),
    CONSTRAINT FK_DHDV_NHAN_VIEN  FOREIGN KEY (MaNhanVien)  REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT CK_DHDV_TrangThai CHECK (TrangThai IN (N'Chờ thanh toán', N'Đã thanh toán', N'Đã giao', N'Đã hủy')),
    CONSTRAINT CK_DHDV_HoaDonTheoTrangThai CHECK (
        TrangThai NOT IN (N'Đã thanh toán', N'Đã giao')
        OR MaHoaDon IS NOT NULL
    ),
    CONSTRAINT CK_DHDV_TongTien CHECK (TongTien >= 0),
    CONSTRAINT CK_DHDV_ThoiDiemGiao CHECK (ThoiDiemGiao IS NULL OR ThoiDiemGiao >= ThoiGianDat)
);
GO
CREATE UNIQUE INDEX UX_DHDV_MaHoaDon
ON dbo.DON_HANG_DICH_VU (MaHoaDon)
WHERE MaHoaDon IS NOT NULL;
GO

CREATE TABLE CHI_TIET_DON_HANG (
    MaChiTiet  INT IDENTITY(1,1) NOT NULL,
    MaDonHang  INT NOT NULL,
    MaSanPham  INT NULL,      -- mon roi (NULL neu dong la combo)
    MaCombo    INT NULL,      -- combo (NULL neu dong la mon roi)
    SoLuong    INT NOT NULL,
    DonGia     DECIMAL(18,2) NOT NULL,   -- gia chot luc ban
    ThanhTien  DECIMAL(18,2) NOT NULL,
    CONSTRAINT PK_CHI_TIET_DON_HANG PRIMARY KEY (MaChiTiet),
    CONSTRAINT FK_CTDH_DON_HANG FOREIGN KEY (MaDonHang) REFERENCES DON_HANG_DICH_VU(MaDonHang),
    CONSTRAINT FK_CTDH_SAN_PHAM FOREIGN KEY (MaSanPham) REFERENCES SAN_PHAM(MaSanPham),
    CONSTRAINT FK_CTDH_COMBO    FOREIGN KEY (MaCombo)   REFERENCES COMBO(MaCombo),
    CONSTRAINT CK_CTDH_MonHoacCombo CHECK ((MaSanPham IS NOT NULL AND MaCombo IS NULL) OR (MaSanPham IS NULL AND MaCombo IS NOT NULL)),
    CONSTRAINT CK_CTDH_SoLuong CHECK (SoLuong > 0),
    CONSTRAINT CK_CTDH_DonGia CHECK (DonGia > 0),
    CONSTRAINT CK_CTDH_ThanhTien CHECK (ThanhTien = SoLuong * DonGia)
);
GO

CREATE TABLE TON_KHO (
    MaSanPham       INT NOT NULL,
    MaCumRap        INT NOT NULL,
    SoLuongTon      INT NOT NULL CONSTRAINT DF_TON_KHO_SoLuong DEFAULT 0,
    MucTonToiThieu  INT NOT NULL CONSTRAINT DF_TON_KHO_Muc DEFAULT 0,
    NgayCapNhat     DATETIME2(0) NOT NULL CONSTRAINT DF_TON_KHO_Ngay DEFAULT SYSDATETIME(),
    CONSTRAINT PK_TON_KHO PRIMARY KEY (MaSanPham, MaCumRap),
    CONSTRAINT FK_TON_KHO_SAN_PHAM FOREIGN KEY (MaSanPham) REFERENCES SAN_PHAM(MaSanPham),
    CONSTRAINT FK_TON_KHO_CUM_RAP  FOREIGN KEY (MaCumRap)  REFERENCES CUM_RAP(MaCumRap),
    CONSTRAINT CK_TON_KHO_SoLuong CHECK (SoLuongTon >= 0),
    CONSTRAINT CK_TON_KHO_Muc CHECK (MucTonToiThieu >= 0)
);
GO

CREATE TABLE BIEN_DONG_KHO (
    MaBienDong    INT IDENTITY(1,1) NOT NULL,
    MaSanPham     INT NOT NULL,
    MaCumRap      INT NOT NULL,
    MaNhanVien    INT NULL,           -- NULL khi he thong tu tru
    MaChiTiet     INT NULL,           -- NULL khi nhap hoac kiem ke
    LoaiBienDong  NVARCHAR(20) NOT NULL,
    SoLuong       INT NOT NULL,       -- luon duong; chieu tang/giam do LoaiBienDong
    ThoiGian      DATETIME2(0) NOT NULL CONSTRAINT DF_BDK_ThoiGian DEFAULT SYSDATETIME(),
    GhiChu        NVARCHAR(300) NULL,
    CONSTRAINT PK_BIEN_DONG_KHO PRIMARY KEY (MaBienDong),
    CONSTRAINT FK_BDK_TON_KHO    FOREIGN KEY (MaSanPham, MaCumRap) REFERENCES TON_KHO(MaSanPham, MaCumRap),
    CONSTRAINT FK_BDK_NHAN_VIEN  FOREIGN KEY (MaNhanVien) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT FK_BDK_CHI_TIET   FOREIGN KEY (MaChiTiet)  REFERENCES CHI_TIET_DON_HANG(MaChiTiet),
    CONSTRAINT CK_BDK_Loai CHECK (LoaiBienDong IN (N'Nhập đầu kỳ', N'Bán', N'Kiểm kê tăng', N'Kiểm kê giảm', N'Hoàn trả')),
    CONSTRAINT CK_BDK_SoLuong CHECK (SoLuong > 0),
    -- RB19: bien dong do ban hang phai co MaChiTiet; nhap dau ky / kiem ke thi MaChiTiet = NULL
    CONSTRAINT CK_BDK_MaChiTiet CHECK (
           (LoaiBienDong = N'Bán' AND MaChiTiet IS NOT NULL)
        OR (LoaiBienDong IN (N'Nhập đầu kỳ', N'Kiểm kê tăng', N'Kiểm kê giảm') AND MaChiTiet IS NULL)
        OR LoaiBienDong = N'Hoàn trả')
);
GO

CREATE TABLE HOA_HONG (
    MaHoaHong    INT IDENTITY(1,1) NOT NULL,
    MaNhanVien   INT NOT NULL,
    Thang        TINYINT NOT NULL,
    Nam          SMALLINT NOT NULL,
    DoanhSo      DECIMAL(18,2) NOT NULL CONSTRAINT DF_HOA_HONG_DoanhSo DEFAULT 0,  -- chi SP chot thang ghi
    TyLeHoaHong  DECIMAL(5,4) NOT NULL,   -- lay tu THAM_SO_HE_THONG khi chot
    TienHoaHong  DECIMAL(18,2) NOT NULL,
    CONSTRAINT PK_HOA_HONG PRIMARY KEY (MaHoaHong),
    CONSTRAINT FK_HOA_HONG_NHAN_VIEN FOREIGN KEY (MaNhanVien) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT UQ_HOA_HONG_NV_Thang_Nam UNIQUE (MaNhanVien, Thang, Nam),
    CONSTRAINT CK_HOA_HONG_Thang CHECK (Thang BETWEEN 1 AND 12),
    CONSTRAINT CK_HOA_HONG_Nam CHECK (Nam > 0),
    CONSTRAINT CK_HOA_HONG_TyLe CHECK (TyLeHoaHong BETWEEN 0 AND 1),
    CONSTRAINT CK_HOA_HONG_DoanhSo CHECK (DoanhSo >= 0),
    CONSTRAINT CK_HOA_HONG_Tien CHECK (TienHoaHong = ROUND(DoanhSo * TyLeHoaHong, 2))
);
GO

CREATE TABLE CA_LAM (
    MaCa        INT IDENTITY(1,1) NOT NULL,
    TenCa       NVARCHAR(50) NOT NULL,
    GioBatDau   TIME(0) NOT NULL,
    GioKetThuc  TIME(0) NOT NULL,
    LoaiCa      NVARCHAR(10) NOT NULL,
    CONSTRAINT PK_CA_LAM PRIMARY KEY (MaCa),
    CONSTRAINT CK_CA_LAM_Loai CHECK (LoaiCa IN (N'Sáng', N'Chiều', N'Tối')),
    CONSTRAINT CK_CA_LAM_Gio CHECK (GioBatDau <> GioKetThuc)
);
GO

CREATE TABLE PHAN_CONG_CA (
    MaPhanCong      INT IDENTITY(1,1) NOT NULL,
    MaNhanVien      INT NOT NULL,
    NguoiPhanCa      INT NOT NULL,     -- quan ly phan cong (ten theo bao cao)
    MaCumRap        INT NOT NULL,
    MaCa            INT NOT NULL,
    NgayLam         DATE NOT NULL,
    NgayPhanCong    DATETIME2(0) NOT NULL CONSTRAINT DF_PCC_NgayPhanCong DEFAULT SYSDATETIME(),
    TrangThai       NVARCHAR(20) NOT NULL CONSTRAINT DF_PCC_TrangThai DEFAULT N'Đã phân công',
    CONSTRAINT PK_PHAN_CONG_CA PRIMARY KEY (MaPhanCong),
    CONSTRAINT FK_PCC_NHAN_VIEN FOREIGN KEY (MaNhanVien)    REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT FK_PCC_NGUOI_PHAN FOREIGN KEY (NguoiPhanCa) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT FK_PCC_CUM_RAP   FOREIGN KEY (MaCumRap)      REFERENCES CUM_RAP(MaCumRap),
    CONSTRAINT FK_PCC_CA_LAM    FOREIGN KEY (MaCa)          REFERENCES CA_LAM(MaCa),
    CONSTRAINT UQ_PCC_NV_Ca_Ngay UNIQUE (MaNhanVien, MaCa, NgayLam),
    CONSTRAINT CK_PCC_TrangThai CHECK (TrangThai IN (N'Đã phân công', N'Hoàn thành', N'Hủy'))
);
GO

CREATE TABLE DON_NGHI_PHEP (
    MaDonNghiPhep  INT IDENTITY(1,1) NOT NULL,
    MaNhanVien     INT NOT NULL,
    MaNguoiDuyet   INT NULL,
    NgayBatDau     DATE NOT NULL,
    NgayKetThuc    DATE NOT NULL,
    LyDo           NVARCHAR(300) NULL,
    TrangThaiDuyet NVARCHAR(20) NOT NULL CONSTRAINT DF_DNP_TrangThai DEFAULT N'Chờ duyệt',
    NgayDuyet      DATETIME2(0) NULL,
    CONSTRAINT PK_DON_NGHI_PHEP PRIMARY KEY (MaDonNghiPhep),
    CONSTRAINT FK_DNP_NHAN_VIEN FOREIGN KEY (MaNhanVien)   REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT FK_DNP_NGUOI_DUYET FOREIGN KEY (MaNguoiDuyet) REFERENCES NHAN_VIEN(MaNhanVien),
    CONSTRAINT CK_DNP_TrangThai CHECK (TrangThaiDuyet IN (N'Chờ duyệt', N'Đã duyệt', N'Từ chối', N'Đã thu hồi')),
    CONSTRAINT CK_DNP_Ngay CHECK (NgayKetThuc >= NgayBatDau),
    -- Chờ duyệt và Đã thu hồi chưa có người duyệt; Đã duyệt và Từ chối bắt buộc có người duyệt và ngày duyệt.
    CONSTRAINT CK_DNP_Duyet CHECK (
           (TrangThaiDuyet IN (N'Chờ duyệt', N'Đã thu hồi') AND MaNguoiDuyet IS NULL AND NgayDuyet IS NULL)
        OR (TrangThaiDuyet IN (N'Đã duyệt', N'Từ chối') AND MaNguoiDuyet IS NOT NULL AND NgayDuyet IS NOT NULL))
);
GO

CREATE TABLE THAM_SO_HE_THONG (
    TenThamSo    VARCHAR(50) NOT NULL,
    MaNhanVien   INT NOT NULL,             -- nguoi cap nhat gan nhat (ER moi: 1 : 0..n)
    GiaTri       DECIMAL(18,4) NOT NULL,   -- luon la so
    MoTa         NVARCHAR(300) NULL,
    NgayCapNhat  DATETIME2(0) NOT NULL CONSTRAINT DF_THAM_SO_Ngay DEFAULT SYSDATETIME(),
    CONSTRAINT PK_THAM_SO_HE_THONG PRIMARY KEY (TenThamSo),
    CONSTRAINT FK_THAM_SO_NHAN_VIEN FOREIGN KEY (MaNhanVien) REFERENCES NHAN_VIEN(MaNhanVien)
);
GO

/* =====================================================================
   10. Du lieu khoi tao: tham so he thong va loai the
   ===================================================================== */
-- Tai khoan quan tri he thong mac dinh (THAM_SO_HE_THONG.MaNhanVien la NOT NULL nen can co truoc)
-- MatKhauMaHoa chi la gia tri tam: PHAI thay bang ma bam that khi dung.
INSERT INTO NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, ChucVu, LuongCoBan, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản trị hệ thống', N'Quản trị hệ thống', '2000-01-01', N'Khác', '000000000001', '0000000000',
        N'Quản trị', 1, 'admin', 'CHANGE_ME_HASH', N'Hoạt động');
GO

INSERT INTO THAM_SO_HE_THONG (TenThamSo, MaNhanVien, GiaTri, MoTa) VALUES
 ('ThoiGianGiuGhe', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 10, N'Số phút giữ ghế cho đặt online, quá hạn thì ghế về Trống'),
 ('PhutDonDep', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 15, N'Số phút dọn dẹp cộng vào giờ kết thúc suất chiếu'),
 ('PhutDongBanTruocGio', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 15, N'Đặt vé trước giờ chiếu ít nhất số phút này; phiếu quầy chưa thanh toán bị hủy khi đến mốc'),
 ('PhutKiemTraPhong', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 15, N'Kỹ thuật cập nhật trạng thái phòng trước giờ chiếu số phút này'),
 ('VeToiDaMoiNgay', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 6, N'Số vé tối đa mỗi khách mỗi ngày'),
 ('SoGioHuySom', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 2, N'Mốc phân biệt hủy sớm và hủy muộn (giờ)'),
 ('TyLePhatHuySom', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 0.2, N'Hủy trước mốc: tỷ lệ phạt'),
 ('TyLePhatHuyMuon', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 1, N'Hủy trong mốc hoặc bỏ chiếu: tỷ lệ phạt'),
 ('TyLeHoaHong', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 0.01, N'Tỷ lệ hoa hồng trên doanh số dịch vụ, tính cuối tháng'),
 ('GioMoCua', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 480, N'Giờ mở cửa, số phút từ 0:00 (08:00)'),
 ('GioDongCua', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 1440, N'Giờ đóng cửa, số phút từ 0:00 (24:00)'),
 ('PhuThuGheVIP', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 20000, N'Phụ thu cố định (VNĐ) cộng thêm vào giá cơ bản cho ghế VIP'),
 ('HeSoGheDoi', (SELECT MaNhanVien FROM NHAN_VIEN WHERE TenDangNhap = 'admin'), 2, N'Hệ số nhân trên giá cơ bản cho ghế Đôi (1 ghế Đôi tính 1 vé)');
GO

INSERT INTO LOAI_THE (TenLoaiThe, TyLeGiam) VALUES
 (N'Học sinh', 0.10), (N'Sinh viên', 0.15), (N'Thành viên', 0.05);
GO


PRINT N'Tao CSDL CineMaxDB thanh cong: 32 bang.';
GO

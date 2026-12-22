USE CineMaxDB;
GO
IF COL_LENGTH('dbo.PHIM', 'PhienBan') IS NULL
BEGIN
    ALTER TABLE dbo.PHIM ADD TenGoc NVARCHAR(200) NULL, NgayKhoiChieu DATE NULL,
        DangSuDung BIT NOT NULL CONSTRAINT DF_PHIM_SuDung DEFAULT 1,
        ChoPhepCongBo BIT NOT NULL CONSTRAINT DF_PHIM_CongBo DEFAULT 0,
        NgayCongBo DATETIME2(0) NULL, NgayTao DATETIME2(0) NULL,
        NgayCapNhat DATETIME2(0) NULL, PhienBan ROWVERSION,
        KhoaTao UNIQUEIDENTIFIER NULL;
END;
GO
IF OBJECT_ID('dbo.CK_PHIM_CongBo', 'C') IS NULL
    ALTER TABLE dbo.PHIM ADD CONSTRAINT CK_PHIM_CongBo CHECK (
        ChoPhepCongBo = 0 OR (DangSuDung = 1 AND NgayCongBo IS NOT NULL AND NgayKhoiChieu IS NOT NULL)
    );
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.PHIM') AND name = 'UX_PHIM_KhoaTao')
    CREATE UNIQUE INDEX UX_PHIM_KhoaTao ON dbo.PHIM(KhoaTao) WHERE KhoaTao IS NOT NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.SUAT_CHIEU') AND name = 'IX_SUAT_CHIEU_PhimKetThuc')
    CREATE INDEX IX_SUAT_CHIEU_PhimKetThuc ON dbo.SUAT_CHIEU(MaPhim, ThoiGianKetThuc) INCLUDE (TrangThai);
GO
IF COL_LENGTH('dbo.PHIM', 'DaLuuTru') IS NULL
BEGIN
    ALTER TABLE dbo.PHIM ADD DaLuuTru BIT NOT NULL CONSTRAINT DF_PHIM_LuuTru DEFAULT 0,
        NgayLuuTru DATETIME2(0) NULL,
        NguoiLuuTru INT NULL REFERENCES dbo.NHAN_VIEN(MaNhanVien),
        LyDoLuuTru NVARCHAR(500) NULL;
END;
GO
IF OBJECT_ID('dbo.CK_PHIM_LuuTru', 'C') IS NULL
    ALTER TABLE dbo.PHIM ADD CONSTRAINT CK_PHIM_LuuTru CHECK (
        (DaLuuTru = 0 AND NgayLuuTru IS NULL AND NguoiLuuTru IS NULL AND LyDoLuuTru IS NULL)
        OR (DaLuuTru = 1 AND NgayLuuTru IS NOT NULL AND NguoiLuuTru IS NOT NULL AND ChoPhepCongBo = 0)
    );
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.PHIM') AND name = 'IX_PHIM_NgayLuuTru')
    CREATE INDEX IX_PHIM_NgayLuuTru ON dbo.PHIM(NgayLuuTru DESC, MaPhim DESC) WHERE DaLuuTru = 1;
GO
CREATE OR ALTER VIEW dbo.v_DanhMucPhimQuanTri
AS
    SELECT p.MaPhim, p.TenPhim, p.TenGoc, p.ThoiLuong, p.GioiHanTuoi, p.TheLoai, p.DaoDien,
        p.DienVien, p.MoTa, p.QuocGia, p.NgonNgu, p.LinkTrailer, p.NgayKhoiChieu, p.DangSuDung,
        p.ChoPhepCongBo, p.NgayCongBo, p.NgayTao, p.NgayCapNhat, p.PhienBan, a.ObjectKey,
        p.DaLuuTru, p.NgayLuuTru, p.NguoiLuuTru, p.LyDoLuuTru,
        CASE WHEN p.ChoPhepCongBo = 0 THEN 0
             WHEN p.NgayCongBo > CONVERT(DATETIME2(0), DATEADD(HOUR, 7, SYSUTCDATETIME())) THEN 1
             ELSE 2 END AS TrangThaiCongBo
    FROM dbo.PHIM p LEFT JOIN dbo.TEP_ANH a ON p.MaAnhPoster = a.MaAnh;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DanhSachPhimQuanTri
    @Tim NVARCHAR(200), @SuDung BIT, @CongBo INT, @Tuoi INT,
    @SapXep VARCHAR(20), @Trang INT, @CoTrang INT,
    @LuuTru BIT = 0, @TuNgay DATE = NULL, @DenNgay DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Mau NVARCHAR(410) = N'%' + REPLACE(REPLACE(REPLACE(REPLACE(@Tim, N'~', N'~~'), N'%', N'~%'), N'_', N'~_'), N'[', N'~[') + N'%';
    SELECT MaPhim, TenPhim, TenGoc, ThoiLuong, GioiHanTuoi, NgayKhoiChieu, DangSuDung,
        TrangThaiCongBo, ObjectKey, NgayCapNhat, PhienBan, DaLuuTru, NgayLuuTru, NguoiLuuTru, LyDoLuuTru
    INTO #KetQua
    FROM dbo.v_DanhMucPhimQuanTri
    WHERE (@Tim = N'' OR TenPhim LIKE @Mau ESCAPE N'~' OR TenGoc LIKE @Mau ESCAPE N'~'
        OR CONCAT('PH', MaPhim) LIKE @Mau ESCAPE N'~')
      AND DaLuuTru = @LuuTru
      AND (@TuNgay IS NULL OR CAST(NgayLuuTru AS DATE) >= @TuNgay)
      AND (@DenNgay IS NULL OR CAST(NgayLuuTru AS DATE) <= @DenNgay)
      AND (@SuDung IS NULL OR DangSuDung = @SuDung)
      AND (@CongBo IS NULL OR TrangThaiCongBo = @CongBo)
      AND (@Tuoi IS NULL OR GioiHanTuoi = @Tuoi);

    SELECT COUNT(*) AS tong,
        (SELECT COUNT(*) FROM dbo.PHIM WHERE DaLuuTru = 0) AS tongHienHanh,
        (SELECT COUNT(*) FROM dbo.PHIM WHERE DaLuuTru = 1) AS tongLuuTru,
        JSON_QUERY(COALESCE((
        SELECT MaPhim AS maPhim, TenPhim AS tenPhim, TenGoc AS tenGoc, ThoiLuong AS thoiLuong,
            GioiHanTuoi AS gioiHanTuoi, NgayKhoiChieu AS ngayKhoiChieu, DangSuDung AS dangSuDung,
            TrangThaiCongBo AS trangThaiCongBo, ObjectKey AS objectKey, PhienBan AS phienBan,
            DaLuuTru AS daLuuTru, NgayLuuTru AS ngayLuuTru, LyDoLuuTru AS lyDoLuuTru,
            (SELECT HoTen FROM dbo.NHAN_VIEN WHERE MaNhanVien = NguoiLuuTru) AS tenNguoiLuuTru
        FROM #KetQua
        ORDER BY CASE WHEN @SapXep = 'ten' THEN TenPhim END,
            CASE WHEN @SapXep = 'khoi-chieu' THEN NgayKhoiChieu END DESC,
            CASE WHEN @SapXep = 'cap-nhat' THEN NgayCapNhat END DESC,
            CASE WHEN @SapXep = 'luu-tru' THEN NgayLuuTru END DESC,
            MaPhim DESC
        OFFSET (CONVERT(BIGINT,@Trang) - 1) * @CoTrang ROWS FETCH NEXT @CoTrang ROWS ONLY
        FOR JSON PATH
    ), N'[]')) AS items
    FROM #KetQua FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_ChiTietPhimQuanTri @Ma INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT MaPhim AS maPhim, TenPhim AS tenPhim, TenGoc AS tenGoc, ThoiLuong AS thoiLuong,
        GioiHanTuoi AS gioiHanTuoi, TheLoai AS theLoai, DaoDien AS daoDien, DienVien AS dienVien,
        MoTa AS moTa, QuocGia AS quocGia, NgonNgu AS ngonNgu, LinkTrailer AS linkTrailer,
        NgayKhoiChieu AS ngayKhoiChieu, DangSuDung AS dangSuDung, ChoPhepCongBo AS choPhepCongBo,
        NgayCongBo AS ngayCongBo, NgayTao AS ngayTao, NgayCapNhat AS ngayCapNhat,
        PhienBan AS phienBan, ObjectKey AS objectKey, TrangThaiCongBo AS trangThaiCongBo,
        DaLuuTru AS daLuuTru, NgayLuuTru AS ngayLuuTru, LyDoLuuTru AS lyDoLuuTru,
        (SELECT HoTen FROM dbo.NHAN_VIEN WHERE MaNhanVien = NguoiLuuTru) AS tenNguoiLuuTru
    FROM dbo.v_DanhMucPhimQuanTri WHERE MaPhim = @Ma FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_LuuPhimQuanTri
    @Ma INT, @PhienBan BINARY(8), @KhoaTao UNIQUEIDENTIFIER, @DuLieu NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @Ten NVARCHAR(200), @Goc NVARCHAR(200), @Phut INT, @Tuoi INT, @TheLoai NVARCHAR(100),
        @DaoDien NVARCHAR(100), @DienVien NVARCHAR(MAX), @MoTa NVARCHAR(MAX), @QuocGia NVARCHAR(200),
        @NgonNgu NVARCHAR(200), @Trailer NVARCHAR(2048), @KhoiChieu DATE, @CongBo BIT, @NgayCongBo DATETIME2(0);
    SELECT @Ten = tenPhim, @Goc = tenGoc, @Phut = thoiLuong, @Tuoi = gioiHanTuoi, @TheLoai = theLoai,
        @DaoDien = daoDien, @DienVien = dienVien, @MoTa = moTa, @QuocGia = quocGia, @NgonNgu = ngonNgu,
        @Trailer = linkTrailer, @KhoiChieu = ngayKhoiChieu, @CongBo = choPhepCongBo, @NgayCongBo = ngayCongBo
    FROM OPENJSON(@DuLieu) WITH (tenPhim NVARCHAR(200), tenGoc NVARCHAR(200), thoiLuong INT, gioiHanTuoi INT,
        theLoai NVARCHAR(100), daoDien NVARCHAR(100), dienVien NVARCHAR(MAX), moTa NVARCHAR(MAX),
        quocGia NVARCHAR(200), ngonNgu NVARCHAR(200), linkTrailer NVARCHAR(2048), ngayKhoiChieu DATE,
        choPhepCongBo BIT, ngayCongBo DATETIME2(0));

    DECLARE @Nay DATETIME2(0) = DATEADD(HOUR, 7, SYSUTCDATETIME());
    DECLARE @KetQua TABLE (MaPhim INT, PhienBan BINARY(8));
    IF @CongBo = 0 SET @NgayCongBo = NULL;

    BEGIN TRANSACTION;
    IF @Ma = 0
    BEGIN
        INSERT @KetQua SELECT MaPhim, PhienBan FROM dbo.PHIM WITH (UPDLOCK, HOLDLOCK) WHERE KhoaTao = @KhoaTao;
        SELECT @Ma = MaPhim FROM @KetQua;
        IF @Ma = 0
        BEGIN
            INSERT dbo.PHIM (TenPhim, TenGoc, ThoiLuong, GioiHanTuoi, TheLoai, DaoDien,
                DienVien, MoTa, QuocGia, NgonNgu, LinkTrailer, NgayKhoiChieu, ChoPhepCongBo, NgayCongBo, NgayTao, NgayCapNhat, KhoaTao)
            OUTPUT inserted.MaPhim, inserted.PhienBan INTO @KetQua
            VALUES (@Ten, @Goc, @Phut, @Tuoi, @TheLoai, @DaoDien, @DienVien, @MoTa, @QuocGia,
                @NgonNgu, @Trailer, @KhoiChieu, @CongBo, @NgayCongBo, @Nay, @Nay, @KhoaTao);
        END
    END
    ELSE
    BEGIN
        UPDATE dbo.PHIM SET TenPhim = @Ten, TenGoc = @Goc, ThoiLuong = @Phut, GioiHanTuoi = @Tuoi,
            TheLoai = @TheLoai, DaoDien = @DaoDien, DienVien = @DienVien, MoTa = @MoTa,
            QuocGia = @QuocGia, NgonNgu = @NgonNgu, LinkTrailer = @Trailer, NgayKhoiChieu = @KhoiChieu,
            ChoPhepCongBo = @CongBo, NgayCongBo = @NgayCongBo, NgayCapNhat = @Nay
        OUTPUT inserted.MaPhim, inserted.PhienBan INTO @KetQua
        WHERE MaPhim = @Ma AND PhienBan = @PhienBan AND DaLuuTru = 0 AND (DangSuDung = 1 OR @CongBo = 0);
        IF @@ROWCOUNT = 0 THROW 51101, N'Phim đã thay đổi hoặc không còn sử dụng để công bố.', 1;
    END;
    COMMIT;
    SELECT MaPhim AS maPhim, PhienBan AS phienBan FROM @KetQua FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_AnhHuongNgungPhim @Ma INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT COUNT(*) FROM dbo.SUAT_CHIEU
    WHERE MaPhim = @Ma AND TrangThai <> N'Đã hủy' AND ThoiGianKetThuc > DATEADD(HOUR, 7, SYSUTCDATETIME());
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_DoiTrangThaiPhim @Ma INT, @PhienBan BINARY(8), @SuDung BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    UPDATE dbo.PHIM SET DangSuDung = @SuDung,
        ChoPhepCongBo = CASE WHEN @SuDung = 0 THEN 0 ELSE ChoPhepCongBo END,
        NgayCongBo = CASE WHEN @SuDung = 0 THEN NULL ELSE NgayCongBo END,
        NgayCapNhat = DATEADD(HOUR, 7, SYSUTCDATETIME())
    WHERE MaPhim = @Ma AND PhienBan = @PhienBan AND DaLuuTru = 0;
    IF @@ROWCOUNT = 0 THROW 51101, N'Phim đã thay đổi. Hãy tải lại thông tin.', 1;
    IF @SuDung = 0 AND EXISTS (SELECT 1 FROM dbo.SUAT_CHIEU WITH (READCOMMITTEDLOCK)
        WHERE MaPhim = @Ma AND TrangThai <> N'Đã hủy' AND ThoiGianKetThuc > DATEADD(HOUR, 7, SYSUTCDATETIME()))
        THROW 51102, N'Phim còn suất chiếu chưa kết thúc hoặc sắp chiếu.', 1;
    COMMIT;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_CongBoPhim @Ma INT, @PhienBan BINARY(8), @CongBo BIT, @Ngay DATETIME2(0)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.PHIM SET ChoPhepCongBo = @CongBo,
        NgayCongBo = CASE WHEN @CongBo = 1 THEN COALESCE(@Ngay, DATEADD(HOUR, 7, SYSUTCDATETIME())) END,
        NgayCapNhat = DATEADD(HOUR, 7, SYSUTCDATETIME())
    WHERE MaPhim = @Ma AND PhienBan = @PhienBan
      AND DaLuuTru = 0 AND (@CongBo = 0 OR (DangSuDung = 1 AND NgayKhoiChieu IS NOT NULL));
    IF @@ROWCOUNT = 0 THROW 51101, N'Phim đã thay đổi hoặc chưa đủ thông tin để công bố.', 1;
END;
GO

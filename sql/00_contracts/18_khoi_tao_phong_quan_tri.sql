USE CineMaxDB;
GO
IF COL_LENGTH('dbo.PHONG_CHIEU','PhienBan') IS NULL ALTER TABLE dbo.PHONG_CHIEU ADD PhienBan ROWVERSION;
IF COL_LENGTH('dbo.PHONG_CHIEU','KhoaTao') IS NULL ALTER TABLE dbo.PHONG_CHIEU ADD KhoaTao UNIQUEIDENTIFIER NULL;
GO
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.PHONG_CHIEU') AND name='UX_Phong_KhoaTao')
    CREATE UNIQUE INDEX UX_Phong_KhoaTao ON dbo.PHONG_CHIEU(KhoaTao) WHERE KhoaTao IS NOT NULL;
GO
CREATE OR ALTER PROCEDURE dbo.sp_TaoPhongQuanTri
    @MaQuanTri INT, @MaCumRap INT, @PhienBan BINARY(8), @KhoaTao UNIQUEIDENTIFIER,
    @TenPhong NVARCHAR(100), @LoaiPhong NVARCHAR(30), @HangGhe NVARCHAR(MAX), @Ghe NVARCHAR(MAX)=N'[]'
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    SET @TenPhong=NULLIF(TRIM(@TenPhong),N'');
    IF @TenPhong IS NULL OR LEN(@TenPhong)>50 OR @LoaiPhong IS NULL
        OR @LoaiPhong NOT IN(N'2D Standard',N'3D',N'IMAX',N'ScreenX')
        OR @KhoaTao IS NULL OR @KhoaTao='00000000-0000-0000-0000-000000000000'
        OR ISJSON(@HangGhe)<>1 OR LEFT(LTRIM(@HangGhe),1)<>'['
        THROW 51202,N'Tên phòng, định dạng hoặc sơ đồ ghế không hợp lệ.',1;
    DECLARE @Rows TABLE(Hang VARCHAR(10), SoGhe INT, LoaiGhe NVARCHAR(30));
    INSERT @Rows SELECT Hang,SoGhe,LoaiGhe FROM OPENJSON(@HangGhe)
        WITH(Hang VARCHAR(10) '$.hang', SoGhe INT '$.soGhe', LoaiGhe NVARCHAR(30) '$.loaiGhe');
    IF (SELECT COUNT(*) FROM @Rows) NOT BETWEEN 1 AND 26
        OR EXISTS(SELECT 1 FROM @Rows WHERE Hang IS NULL OR DATALENGTH(Hang)<>1 OR Hang COLLATE Latin1_General_100_BIN2 NOT LIKE '[A-Z]'
            OR SoGhe IS NULL OR SoGhe NOT BETWEEN 1 AND 40 OR LoaiGhe IS NULL OR LoaiGhe NOT IN(N'Thường',N'VIP',N'Đôi'))
        OR EXISTS(SELECT Hang FROM @Rows GROUP BY Hang HAVING COUNT(*)>1)
        THROW 51202,N'Sơ đồ gồm 1–26 hàng A–Z, mỗi hàng 1–40 ghế và không trùng tên hàng.',1;
    IF @Ghe IS NULL OR ISJSON(@Ghe)<>1 OR LEFT(LTRIM(@Ghe),1)<>'['
        THROW 51202,N'Danh sách phân loại ghế không hợp lệ.',1;
    DECLARE @Seats TABLE(Hang VARCHAR(10), Cot INT, LoaiGhe NVARCHAR(30));
    INSERT @Seats SELECT Hang,Cot,LoaiGhe FROM OPENJSON(@Ghe)
        WITH(Hang VARCHAR(10) '$.hang', Cot INT '$.cot', LoaiGhe NVARCHAR(30) '$.loaiGhe');
    IF (SELECT COUNT(*) FROM @Seats)>1040
        OR EXISTS(SELECT 1 FROM @Seats s LEFT JOIN @Rows r ON r.Hang=s.Hang WHERE r.Hang IS NULL
            OR s.Hang IS NULL OR DATALENGTH(s.Hang)<>1 OR s.Hang COLLATE Latin1_General_100_BIN2 NOT LIKE '[A-Z]'
            OR s.Cot IS NULL OR s.Cot<1 OR s.Cot>r.SoGhe OR s.LoaiGhe IS NULL OR s.LoaiGhe NOT IN(N'Thường',N'VIP',N'Đôi'))
        OR EXISTS(SELECT Hang,Cot FROM @Seats GROUP BY Hang,Cot HAVING COUNT(*)>1)
        THROW 51202,N'Phân loại ghế phải trỏ đến vị trí có trong sơ đồ và không được trùng.',1;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @Current BINARY(8), @Room INT;
        SELECT @Current=PhienBan FROM dbo.CUM_RAP WITH(UPDLOCK,HOLDLOCK) WHERE MaCumRap=@MaCumRap;
        IF @Current IS NULL THROW 51203,N'Không tìm thấy cụm rạp.',1;
        SELECT @Room=MaPhong FROM dbo.PHONG_CHIEU WITH(UPDLOCK,HOLDLOCK) WHERE KhoaTao=@KhoaTao AND MaCumRap=@MaCumRap;
        IF @Room IS NOT NULL BEGIN COMMIT; SELECT @Room; RETURN; END;
        IF @PhienBan IS NULL OR @Current<>@PhienBan THROW 51204,N'Cụm rạp đã thay đổi. Hãy tải lại trước khi khởi tạo phòng.',1;
        IF EXISTS(SELECT 1 FROM dbo.PHONG_CHIEU WITH(UPDLOCK,HOLDLOCK) WHERE MaCumRap=@MaCumRap AND TenPhong=@TenPhong)
            THROW 51205,N'Tên phòng đã tồn tại trong cụm rạp.',1;
        INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai,KhoaTao)
            VALUES(@MaCumRap,@TenPhong,@LoaiPhong,N'Bảo trì',@KhoaTao);
        SET @Room=CONVERT(INT,SCOPE_IDENTITY());
        ;WITH Numbers AS (SELECT 1 n UNION ALL SELECT n+1 FROM Numbers WHERE n<40)
        INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe,TrangThai)
            SELECT @Room,r.Hang,n.n,COALESCE(s.LoaiGhe,r.LoaiGhe),N'Hoạt động' FROM @Rows r JOIN Numbers n ON n.n<=r.SoGhe
                LEFT JOIN @Seats s ON s.Hang=r.Hang AND s.Cot=n.n;
        UPDATE dbo.CUM_RAP SET TenCumRap=TenCumRap WHERE MaCumRap=@MaCumRap;
        INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung)
            VALUES(@MaCumRap,@MaQuanTri,N'Khởi tạo phòng: '+@TenPhong+N' · '+@LoaiPhong+N' · '+CONVERT(NVARCHAR(10),(SELECT SUM(SoGhe) FROM @Rows))+N' ghế');
        COMMIT; SELECT @Room;
    END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_XoaPhongQuanTri
    @MaQuanTri INT, @MaCumRap INT, @MaPhong INT, @PhienBan BINARY(8), @PhienBanPhong BINARY(8)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    EXEC dbo.sp_QuyenQuanTriCumRap @MaQuanTri;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @Current BINARY(8), @RoomVersion BINARY(8), @Ten NVARCHAR(50), @Status NVARCHAR(30);
        SELECT @Current=PhienBan,@Status=TrangThai FROM dbo.CUM_RAP WITH(UPDLOCK,HOLDLOCK) WHERE MaCumRap=@MaCumRap;
        IF @Current IS NULL THROW 51203,N'Không tìm thấy cụm rạp.',1;
        SELECT @RoomVersion=PhienBan,@Ten=TenPhong FROM dbo.PHONG_CHIEU WITH(UPDLOCK,HOLDLOCK) WHERE MaPhong=@MaPhong AND MaCumRap=@MaCumRap;
        IF @RoomVersion IS NULL THROW 51203,N'Không tìm thấy phòng trong cụm rạp này.',1;
        IF @PhienBan IS NULL OR @Current<>@PhienBan OR @PhienBanPhong IS NULL OR @RoomVersion<>@PhienBanPhong
            THROW 51204,N'Phòng hoặc cụm rạp đã thay đổi. Hãy tải lại trước khi xóa.',1;
        IF EXISTS(SELECT 1 FROM dbo.SUAT_CHIEU WHERE MaPhong=@MaPhong)
            OR EXISTS(SELECT 1 FROM dbo.LICH_SU_SUAT_CHIEU WHERE MaPhongCu=@MaPhong OR MaPhongMoi=@MaPhong)
            OR EXISTS(SELECT 1 FROM dbo.BAO_TRI_PHONG WHERE MaPhong=@MaPhong)
            OR EXISTS(SELECT 1 FROM dbo.BAO_TRI_GHE b JOIN dbo.GHE g ON g.MaGhe=b.MaGhe WHERE g.MaPhong=@MaPhong)
            OR EXISTS(SELECT 1 FROM dbo.TRANG_THAI_GHE t JOIN dbo.GHE g ON g.MaGhe=t.MaGhe WHERE g.MaPhong=@MaPhong)
            THROW 51206,N'Phòng đã phát sinh lịch chiếu hoặc dữ liệu nghiệp vụ, không thể xóa. Hãy dùng chức năng bảo trì để ngừng sử dụng.',1;
        IF @Status=N'Đang hoạt động' AND NOT EXISTS(SELECT 1 FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap=@MaCumRap AND p.MaPhong<>@MaPhong
            AND p.TrangThai=N'Sẵn sàng' AND EXISTS(SELECT 1 FROM dbo.GHE g WHERE g.MaPhong=p.MaPhong AND g.TrangThai=N'Hoạt động'))
            THROW 51206,N'Không thể xóa khi cụm rạp đang hoạt động không còn phòng sẵn sàng khác.',1;
        DELETE dbo.GHE WHERE MaPhong=@MaPhong;
        DELETE dbo.PHONG_CHIEU WHERE MaPhong=@MaPhong;
        UPDATE dbo.CUM_RAP SET TenCumRap=TenCumRap WHERE MaCumRap=@MaCumRap;
        INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung) VALUES(@MaCumRap,@MaQuanTri,N'Xóa phòng chưa sử dụng: '+@Ten);
        COMMIT;
    END TRY BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        IF ERROR_NUMBER()=547 THROW 51206,N'Phòng đã có dữ liệu liên quan, không thể xóa. Hãy tải lại và kiểm tra.',1;
        THROW;
    END CATCH;
END;
GO

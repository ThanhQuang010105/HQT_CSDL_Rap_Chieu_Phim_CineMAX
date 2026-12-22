/* Optional demonstration data. Never included in docker-init / docker-upgrade.
   Run in the chosen demo database after setting SESSION_CONTEXT('CineMaxDemoSeed') = 1.
   Branches, contacts and people below are fictional examples, not real CineMax locations.
   Preserve IDs and all sales/payment/history records. Existing occupied seat types stay unchanged.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
IF TRY_CONVERT(INT,SESSION_CONTEXT(N'CineMaxDemoSeed'))<>1 OR SESSION_CONTEXT(N'CineMaxDemoSeed') IS NULL
    THROW 51400,N'Chỉ chạy khi đã chủ động bật CineMaxDemoSeed cho database demo.',1;
IF DB_NAME() NOT LIKE '%Demo%' AND DB_NAME() NOT LIKE '%Preview%'
    THROW 51400,N'Script này chỉ dành cho database có tên Demo hoặc Preview.',1;
IF SCHEMA_ID(N'demo') IS NULL EXEC(N'CREATE SCHEMA demo AUTHORIZATION dbo');
IF OBJECT_ID('demo.CumRap','U') IS NULL
    CREATE TABLE demo.CumRap(ThuTu INT PRIMARY KEY,MaCumRap INT NOT NULL UNIQUE REFERENCES dbo.CUM_RAP(MaCumRap));
BEGIN TRY
BEGIN TRANSACTION;
DECLARE @Sites TABLE(ThuTu INT PRIMARY KEY,Ten NVARCHAR(100),ThanhPho NVARCHAR(30),DiaChi NVARCHAR(200),Slug VARCHAR(40),QuanLy NVARCHAR(100),SoPhong INT);
INSERT @Sites VALUES
 (1,N'CineMax Hùng Vương',N'TP.HCM',N'Tầng 4, 126 Hùng Vương, khu vực Chợ Lớn','hungvuong',N'Trần Hoàng Nam',5),
 (2,N'CineMax Lê Thánh Tôn',N'TP.HCM',N'Tầng 3, 72 Lê Thánh Tôn, khu vực Bến Nghé','lethanhton',N'Nguyễn Minh Khôi',4),
 (3,N'CineMax Bà Triệu',N'Hà Nội',N'Tầng 6, 191 Bà Triệu, khu vực Hai Bà Trưng','batrieu',N'Phạm Thu Hà',5),
 (4,N'CineMax Sông Hương',N'Huế',N'Tầng 3, 45 Hùng Vương, khu vực Phú Hội','songhuong',N'Võ Minh Huy',3),
 (5,N'CineMax Hải Châu',N'Đà Nẵng',N'Tầng 4, 86 Nguyễn Văn Linh, khu vực Hải Châu','haichau',N'Lê Ngọc Anh',4),
 (6,N'CineMax Ninh Kiều',N'Cần Thơ',N'Tầng 3, 58 Đại lộ Hòa Bình, khu vực Ninh Kiều','ninhkieu',N'Trần Gia Bảo',4),
 (7,N'CineMax Biên Hòa',N'Biên Hòa',N'Tầng 4, 132 Phạm Văn Thuận, khu vực Tam Hiệp','bienhoa',N'Đặng Quốc Hưng',3),
 (8,N'CineMax Thủ Đức',N'TP.HCM',N'Tầng 5, 216 Võ Văn Ngân, khu vực Thủ Đức','thuduc',N'Nguyễn Phương Linh',5),
 (9,N'CineMax Hồng Bàng',N'Hải Phòng',N'Tầng 3, 35 Trần Phú, khu vực Hồng Bàng','hongbang',N'Phạm Đức Minh',3),
 (10,N'CineMax Nha Trang',N'Nha Trang',N'Tầng 4, 84 Trần Phú, khu vực Lộc Thọ','nhatrang',N'Bùi Thanh Tâm',4),
 (11,N'CineMax Quy Nhơn',N'Quy Nhơn',N'Tầng 3, 67 Nguyễn Thái Học, khu vực Lê Hồng Phong','quynhon',N'Đỗ Hoài Nam',3),
 (12,N'CineMax Đà Lạt',N'Đà Lạt',N'Tầng 2, 18 Trần Phú, khu vực trung tâm','dalat',N'Nguyễn Bảo Ngọc',3),
 (13,N'CineMax Vũng Tàu',N'Vũng Tàu',N'Tầng 4, 92 Lê Hồng Phong, khu vực Thắng Tam','vungtau',N'Lê Tuấn Kiệt',4),
 (14,N'CineMax Buôn Ma Thuột',N'Buôn Ma Thuột',N'Tầng 3, 54 Nguyễn Tất Thành, khu vực Tân Lợi','buonmathuot',N'Trần Khánh Vy',3),
 (15,N'CineMax Long Xuyên',N'Long Xuyên',N'Tầng 3, 106 Trần Hưng Đạo, khu vực Mỹ Bình','longxuyen',N'Huỳnh Nhật Quang',3),
 (16,N'CineMax Mỹ Tho',N'Mỹ Tho',N'Tầng 2, 48 Ấp Bắc, khu vực trung tâm','mytho',N'Võ Thảo My',3),
 (17,N'CineMax Cầu Giấy',N'Hà Nội',N'Tầng 5, 168 Xuân Thủy, khu vực Cầu Giấy','caugiay',N'Nguyễn Việt Anh',5),
 (18,N'CineMax Tân Bình',N'TP.HCM',N'Tầng 4, 112 Trường Chinh, khu vực Tân Bình','tanbinh',N'Phan Ngọc Mai',4),
 (19,N'CineMax Bình Thạnh',N'TP.HCM',N'Tầng 5, 64 Điện Biên Phủ, khu vực Bình Thạnh','binhthanh',N'Trần Quang Huy',4);

-- Capture only known sample/QA branches. Registry makes later reruns deterministic.
IF NOT EXISTS(SELECT 1 FROM demo.CumRap)
    INSERT demo.CumRap(ThuTu,MaCumRap)
    SELECT ROW_NUMBER() OVER(ORDER BY CASE c.TenCumRap WHEN N'CineMax TP.HCM' THEN 1 WHEN N'CineMax Quận 1' THEN 2 WHEN N'CineMax Hà Nội' THEN 3 ELSE 4 END,c.MaCumRap),c.MaCumRap
    FROM dbo.CUM_RAP c WHERE c.TenCumRap IN(N'CineMax TP.HCM',N'CineMax Quận 1',N'CineMax Hà Nội',N'CineMax CI Danh mục')
        OR c.TenCumRap LIKE N'CI %' OR c.TenCumRap LIKE N'CineMax Thiết lập phòng %';
IF EXISTS(SELECT 1 FROM demo.CumRap WHERE ThuTu>19) THROW 51401,N'Có thêm rạp kiểm thử ngoài danh sách demo. Cần bổ sung tên rõ ràng trước khi chạy.',1;

UPDATE c SET TenCumRap=s.Ten,ThanhPho=s.ThanhPho,DiaChi=s.DiaChi,
    DienThoai=CASE s.ThanhPho WHEN N'Hà Nội' THEN '0247300' WHEN N'Huế' THEN '0234730' WHEN N'Đà Nẵng' THEN '0236730'
        WHEN N'Cần Thơ' THEN '0292730' WHEN N'Biên Hòa' THEN '0251730' WHEN N'Hải Phòng' THEN '0225730' WHEN N'Nha Trang' THEN '0258730'
        WHEN N'Quy Nhơn' THEN '0256730' WHEN N'Đà Lạt' THEN '0263730' WHEN N'Vũng Tàu' THEN '0254730' WHEN N'Buôn Ma Thuột' THEN '0262730'
        WHEN N'Long Xuyên' THEN '0296730' WHEN N'Mỹ Tho' THEN '0273730' ELSE '0287300' END+RIGHT('0000'+CONVERT(VARCHAR(4),s.ThuTu),4),
    Email='rap.'+s.Slug+'@cinemax.demo',
    NgayKhaiTruong=CASE WHEN c.TrangThai=N'Chuẩn bị vận hành' THEN DATEADD(DAY,30+s.ThuTu*4,CONVERT(DATE,DATEADD(HOUR,7,SYSUTCDATETIME())))
        ELSE DATEADD(DAY,s.ThuTu*43,CONVERT(DATE,'2022-03-01')) END
FROM dbo.CUM_RAP c JOIN demo.CumRap d ON d.MaCumRap=c.MaCumRap JOIN @Sites s ON s.ThuTu=d.ThuTu;

DECLARE @Admin INT=(SELECT MIN(MaNhanVien) FROM dbo.NHAN_VIEN WHERE LoaiNV=N'Quản trị hệ thống' AND TrangThaiTaiKhoan=N'Hoạt động');
IF @Admin IS NULL THROW 51402,N'Cần tài khoản quản trị demo đã tồn tại.',1;

-- Fill missing manager profiles; provision their accounts using the existing API separately.
INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,DiaChi,ChucVu,LuongCoBan,MaCumRapQuanLy)
SELECT N'Quản lý',s.QuanLy,DATEADD(DAY,s.ThuTu*83,CONVERT(DATE,'1985-01-01')),
    IIF(s.ThuTu IN(3,5,8,10,12,14,16,18),N'Nữ',N'Nam'),
    '9998'+RIGHT('000'+CONVERT(VARCHAR(3),s.ThuTu),3)+'00000','090700'+RIGHT('0000'+CONVERT(VARCHAR(4),s.ThuTu),4),s.ThanhPho,N'Quản lý cụm rạp',18000000+s.ThuTu*150000,d.MaCumRap
FROM demo.CumRap d JOIN @Sites s ON s.ThuTu=d.ThuTu
WHERE NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN n WHERE n.MaCumRapQuanLy=d.MaCumRap AND n.LoaiNV=N'Quản lý' AND n.TrangThai=N'Đang làm');
UPDATE n SET HoTen=s.QuanLy,ChucVu=N'Quản lý cụm rạp'
FROM dbo.NHAN_VIEN n JOIN demo.CumRap d ON d.MaCumRap=n.MaCumRapQuanLy JOIN @Sites s ON s.ThuTu=d.ThuTu
WHERE n.LoaiNV=N'Quản lý' AND (n.HoTen LIKE N'Quản lý CI%' OR n.HoTen LIKE N'Quản lý mới CI%' OR n.HoTen=N'test');
UPDATE n SET GioiTinh=IIF(s.ThuTu IN(3,5,8,10,12,14,16,18),N'Nữ',N'Nam')
FROM dbo.NHAN_VIEN n JOIN demo.CumRap d ON d.MaCumRap=n.MaCumRapQuanLy JOIN @Sites s ON s.ThuTu=d.ThuTu
WHERE n.LoaiNV=N'Quản lý' AND n.HoTen=s.QuanLy AND s.ThuTu>1;

-- Fictional personnel for actual headcount, without inventing shifts or login sessions.
DECLARE @Names TABLE(Num INT PRIMARY KEY,HoTen NVARCHAR(100));
INSERT @Names VALUES(1,N'Nguyễn Minh Châu'),(2,N'Trần Thảo Nguyên'),(3,N'Lê Anh Dũng'),(4,N'Phạm Ngọc Hân'),
 (5,N'Hoàng Đức Long'),(6,N'Võ Thanh Trúc'),(7,N'Đặng Hải Đăng'),(8,N'Bùi Khánh Linh'),(9,N'Đỗ Minh Nhật'),
 (10,N'Phan Quỳnh Anh'),(11,N'Huỳnh Quốc Bảo'),(12,N'Ngô Thu Trang'),(13,N'Dương Gia Huy'),(14,N'Lý Ngọc Diệp'),
 (15,N'Vũ Thành Đạt'),(16,N'Đinh Bảo Trâm'),(17,N'Tạ Minh Khang'),(18,N'Đoàn Phương Thảo'),(19,N'Trịnh Anh Tú');
;WITH Slots AS(SELECT 1 Num UNION ALL SELECT Num+1 FROM Slots WHERE Num<10)
INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,DiaChi,ChucVu,LuongCoBan,MaCumRapQuanLy)
SELECT CASE WHEN t.Num<=3 THEN N'Bán vé' WHEN t.Num<=6 THEN N'Dịch vụ' WHEN t.Num<=8 THEN N'Soát vé' ELSE N'Kỹ thuật' END,
    n.HoTen,DATEADD(DAY,(s.ThuTu*97+t.Num*173)%3500,CONVERT(DATE,'1993-01-01')),IIF(t.Num%2=0,N'Nữ',N'Nam'),
    '9998'+RIGHT('000'+CONVERT(VARCHAR(3),s.ThuTu),3)+RIGHT('00000'+CONVERT(VARCHAR(5),t.Num),5),
    '0908'+RIGHT('000'+CONVERT(VARCHAR(3),s.ThuTu),3)+RIGHT('000'+CONVERT(VARCHAR(3),t.Num),3),s.ThanhPho,
    N'Nhân viên vận hành',7000000+t.Num*250000,d.MaCumRap
FROM demo.CumRap d JOIN @Sites s ON s.ThuTu=d.ThuTu CROSS JOIN Slots t JOIN @Names n ON n.Num=(s.ThuTu+t.Num-2)%19+1
WHERE NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN x WHERE x.CMND_CCCD='9998'+RIGHT('000'+CONVERT(VARCHAR(3),s.ThuTu),3)+RIGHT('00000'+CONVERT(VARCHAR(5),t.Num),5));
INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien,MaViTri)
SELECT n.MaNhanVien,v.MaViTri FROM dbo.NHAN_VIEN n CROSS APPLY dv.fn_ViTriTheoLoaiNhanVien(n.LoaiNV) v
WHERE (n.CMND_CCCD LIKE '9998%' OR n.MaCumRapQuanLy IN(SELECT MaCumRap FROM demo.CumRap))
    AND NOT EXISTS(SELECT 1 FROM dbo.NHAN_VIEN_VI_TRI x WHERE x.MaNhanVien=n.MaNhanVien AND x.MaViTri=v.MaViTri);

-- Preserve room IDs, normalize QA labels, and add a varied number of rooms per branch.
DECLARE @RoomNames TABLE(MaPhong INT PRIMARY KEY,Ten NVARCHAR(50));
INSERT @RoomNames SELECT p.MaPhong,N'Phòng '+RIGHT('0'+CONVERT(VARCHAR(3),ROW_NUMBER() OVER(PARTITION BY p.MaCumRap ORDER BY p.MaPhong)),2)
    FROM dbo.PHONG_CHIEU p JOIN demo.CumRap d ON d.MaCumRap=p.MaCumRap;
UPDATE p SET TenPhong=N'Demo room '+CONVERT(NVARCHAR(15),p.MaPhong) FROM dbo.PHONG_CHIEU p JOIN @RoomNames r ON r.MaPhong=p.MaPhong;
UPDATE p SET TenPhong=r.Ten FROM dbo.PHONG_CHIEU p JOIN @RoomNames r ON r.MaPhong=p.MaPhong;
;WITH Rooms AS(SELECT 1 Num UNION ALL SELECT Num+1 FROM Rooms WHERE Num<5)
INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai)
SELECT d.MaCumRap,N'Phòng '+RIGHT('0'+CONVERT(VARCHAR(2),r.Num),2),IIF(r.Num%3=2,N'3D',N'2D Standard'),N'Sẵn sàng'
FROM demo.CumRap d JOIN @Sites s ON s.ThuTu=d.ThuTu JOIN Rooms r ON r.Num<=s.SoPhong
WHERE NOT EXISTS(SELECT 1 FROM dbo.PHONG_CHIEU p WHERE p.MaCumRap=d.MaCumRap AND p.TenPhong=N'Phòng '+RIGHT('0'+CONVERT(VARCHAR(2),r.Num),2));

DECLARE @Layout TABLE(MaPhong INT PRIMARY KEY,RowsCount INT,ColsCount INT);
INSERT @Layout SELECT p.MaPhong,IIF(p.LoaiPhong=N'3D',7,8),IIF(p.LoaiPhong=N'3D',10,12)
FROM dbo.PHONG_CHIEU p WITH(UPDLOCK,HOLDLOCK) JOIN demo.CumRap d ON d.MaCumRap=p.MaCumRap
WHERE NOT(d.ThuTu<=3 AND p.KhoaTao IS NOT NULL); -- Keep manually created layouts at the original branches.
DECLARE @Seats TABLE(MaPhong INT,Hang CHAR(1),Cot INT,LoaiGhe NVARCHAR(20),PRIMARY KEY(MaPhong,Hang,Cot));
;WITH Numbers AS(SELECT 1 Num UNION ALL SELECT Num+1 FROM Numbers WHERE Num<12)
INSERT @Seats SELECT l.MaPhong,CHAR(64+r.Num),c.Num,
    CASE WHEN r.Num=l.RowsCount THEN N'Đôi'
        WHEN r.Num BETWEEN 3 AND l.RowsCount-2 AND c.Num BETWEEN 4 AND l.ColsCount-3 THEN N'VIP' ELSE N'Thường' END
FROM @Layout l JOIN Numbers r ON r.Num<=l.RowsCount JOIN Numbers c ON c.Num<=IIF(r.Num=l.RowsCount,l.ColsCount/2,l.ColsCount);
INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe,TrangThai)
SELECT s.MaPhong,s.Hang,s.Cot,s.LoaiGhe,N'Hoạt động' FROM @Seats s
WHERE NOT EXISTS(SELECT 1 FROM dbo.GHE g WHERE g.MaPhong=s.MaPhong AND g.Hang=s.Hang AND g.Cot=s.Cot);
UPDATE g SET LoaiGhe=s.LoaiGhe FROM dbo.GHE g JOIN @Seats s ON s.MaPhong=g.MaPhong AND s.Hang=g.Hang AND s.Cot=g.Cot
WHERE g.LoaiGhe<>s.LoaiGhe
    AND NOT EXISTS(SELECT 1 FROM dbo.VE v WHERE v.MaGhe=g.MaGhe)
    AND NOT EXISTS(SELECT 1 FROM dbo.TRANG_THAI_GHE t WHERE t.MaGhe=g.MaGhe AND t.TrangThaiGhe IN(1,2));

-- Existing seat state (held/sold/maintenance) is never overwritten.
DECLARE @Show INT,@Result VARCHAR(32);
DECLARE Shows CURSOR LOCAL FAST_FORWARD FOR SELECT s.MaSuatChieu FROM dbo.SUAT_CHIEU s JOIN @Layout l ON l.MaPhong=s.MaPhong WHERE s.TrangThai=N'Mở bán';
OPEN Shows; FETCH NEXT FROM Shows INTO @Show;
WHILE @@FETCH_STATUS=0 BEGIN
    EXEC rap.sp_KhoiTaoGheSuat @Show,@Result OUTPUT,0;
    IF @Result<>'OK' THROW 51403,N'Không đồng bộ được sơ đồ ghế suất chiếu demo.',1;
    FETCH NEXT FROM Shows INTO @Show;
END;
CLOSE Shows; DEALLOCATE Shows;
INSERT dbo.LICH_SU_CUM_RAP(MaCumRap,MaNhanVien,NoiDung)
SELECT d.MaCumRap,@Admin,N'Chuẩn hóa dữ liệu trình diễn: thông tin chi nhánh, nhân sự và sơ đồ ghế'
FROM demo.CumRap d WHERE NOT EXISTS(SELECT 1 FROM dbo.LICH_SU_CUM_RAP l WHERE l.MaCumRap=d.MaCumRap AND l.NoiDung=N'Chuẩn hóa dữ liệu trình diễn: thông tin chi nhánh, nhân sự và sơ đồ ghế');
COMMIT;
END TRY BEGIN CATCH IF XACT_STATE()<>0 ROLLBACK; THROW; END CATCH;
SELECT c.MaCumRap,c.TenCumRap,c.ThanhPho,c.SoPhong,c.SoGhe,c.SoNhanVien,c.TrangThai,c.QuanLyHopLe
FROM dbo.v_TongQuanCumRap c JOIN demo.CumRap d ON d.MaCumRap=c.MaCumRap ORDER BY d.ThuTu;

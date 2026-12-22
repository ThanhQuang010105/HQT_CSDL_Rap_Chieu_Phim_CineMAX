-- Only included by the versioned Docker demo migration, inside its transaction.
-- Do not call the live payment gateway or transition orders through the mail queue.
DECLARE @from date=DATEADD(day,-59,@today), @now datetime2=quay.fn_BayGio();

INSERT dbo.CHAM_CONG(MaPhanCong,GioVaoThucTe,GioRaThucTe,SoPhutNghiThucTe,NguoiXacNhan,ThoiGianXacNhan)
SELECT p.MaPhanCong,t.starts,DATEADD(hour,12,t.starts),60,p.NguoiPhanCa,DATEADD(hour,12,t.starts)
FROM dbo.PHAN_CONG_CA p JOIN dbo.CA_LAM c ON c.MaCa=p.MaCa
JOIN @dates d ON d.d=p.NgayLam
CROSS APPLY (VALUES (DATEADD(hour,DATEPART(hour,c.GioBatDau),CONVERT(datetime2,p.NgayLam)))) t(starts)
WHERE p.NgayLam<@today AND c.TenCa IN (N'Demo 00–12',N'Demo 12–24') AND p.TrangThai=N'Hoàn thành'
  AND NOT EXISTS(SELECT 1 FROM dbo.CHAM_CONG x WHERE x.MaPhanCong=p.MaPhanCong);

-- Use actual prices and shifts. Only seed already-started template shows in demo rooms.
-- Demand rises on Friday nights and weekends, varies by cinema, title, day and time.
SELECT s.MaSuatChieu AS showId,r.MaCumRap AS cinema,s.ThoiGianBatDau AS starts,
    b.GiaVe AS price,staff.box,staff.snack,
    (CASE WHEN t.hr<10 THEN 8 WHEN t.hr<14 THEN 13 WHEN t.hr<17 THEN 19 ELSE 31 END
     + CASE t.weekdayNo WHEN 4 THEN 6 WHEN 5 THEN 18 WHEN 6 THEN 14 ELSE 0 END
     + CASE r.MaCumRap WHEN 1 THEN 5 WHEN 2 THEN -2 ELSE 1 END
     + CASE WHEN s.MaPhim%7=0 THEN 12 WHEN s.MaPhim%5=0 THEN 6 ELSE 0 END
     + ABS(CHECKSUM(t.d,r.MaCumRap,713)%10)-5 + ABS(CHECKSUM(s.MaPhim,s.MaPhong,t.d)%13)-6
    ) AS demand
INTO #screens
FROM dbo.SUAT_CHIEU s JOIN dbo.PHONG_CHIEU r ON r.MaPhong=s.MaPhong
JOIN dbo.CUM_RAP c ON c.MaCumRap=r.MaCumRap
JOIN dbo.BANG_GIA b ON b.MaGia=s.MaGia
CROSS APPLY (VALUES(CONVERT(date,s.ThoiGianBatDau),DATEPART(hour,s.ThoiGianBatDau),
    DATEDIFF(day,'19000101',s.ThoiGianBatDau)%7)) t(d,hr,weekdayNo)
CROSS APPLY (
    SELECT MIN(IIF(p.MaViTri='BOX_OFFICE',p.MaNhanVien,NULL)) box,
           MIN(IIF(p.MaViTri='CONCESSION',p.MaNhanVien,NULL)) snack
    FROM dbo.PHAN_CONG_CA p JOIN dbo.CA_LAM ca ON ca.MaCa=p.MaCa
    WHERE p.MaCumRap=r.MaCumRap AND p.NgayLam=t.d AND p.TrangThai IN (N'Hoàn thành',N'Đã phân công')
      AND ca.TenCa=IIF(t.hr<12,N'Demo 00–12',N'Demo 12–24')
) staff
WHERE s.ThoiGianBatDau>=@from AND s.ThoiGianBatDau<=@now AND s.TrangThai=N'Mở bán'
  AND c.TrangThai=N'Đang hoạt động' AND r.MaPhong<=@roomLimit AND s.MaPhim<=@filmLimit
  AND DATEDIFF(minute,t.d,s.ThoiGianBatDau)-5*(r.MaPhong%3) IN (495,715,935,1155);

-- Neighbours book together. Leave all existing reservations and sales intact.
DECLARE @vip decimal(18,2)=(SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo='PhuThuGheVIP'),
        @pair decimal(18,2)=(SELECT GiaTri FROM dbo.THAM_SO_HE_THONG WHERE TenThamSo='HeSoGheDoi');
;WITH available AS (
    SELECT s.showId,g.MaGhe,g.Hang,g.Cot,
        CASE g.LoaiGhe WHEN N'VIP' THEN s.price+@vip WHEN N'Đôi' THEN s.price*@pair ELSE s.price END price,
        (g.Cot-1)/CASE WHEN g.LoaiGhe=N'Đôi' THEN 1 WHEN roll.n<18 THEN 1
                       WHEN roll.n<75 THEN 2 WHEN roll.n<92 THEN 3 ELSE 4 END AS blockNo,
        IIF(s.demand<4,4,s.demand) AS demand
    FROM #screens s JOIN dbo.TRANG_THAI_GHE t WITH(UPDLOCK,HOLDLOCK) ON t.MaSuatChieu=s.showId
    JOIN dbo.GHE g ON g.MaGhe=t.MaGhe
    CROSS APPLY (VALUES(ABS(CHECKSUM(s.starts,s.showId,g.Hang)%100))) roll(n)
    WHERE t.TrangThaiGhe=0 AND g.TrangThai=N'Hoạt động'
), chosen AS (
    SELECT *,DENSE_RANK() OVER(ORDER BY showId,Hang,blockNo) AS party
    FROM available
    WHERE ABS(CHECKSUM(showId,Hang,blockNo,93)%100)<demand
)
-- A single worker acquires the update locks for this one-time backfill.
SELECT party,showId,MaGhe,price INTO #tickets FROM chosen OPTION(MAXDOP 1);
CREATE UNIQUE CLUSTERED INDEX IX_tickets ON #tickets(party,MaGhe);

-- An independent concession sale for some visits. Counter sales must have a clerk.
;WITH groups AS (
    SELECT party,showId,COUNT(*) seats,SUM(price) fare FROM #tickets GROUP BY party,showId
)
SELECT g.party*2+v.onlyFood AS saleId,g.party,s.cinema,s.starts,g.seats,
    CASE WHEN v.onlyFood=1 THEN 0 ELSE g.fare END AS fare,
    CASE WHEN ch.online=1 THEN NULL WHEN v.onlyFood=1 THEN s.snack ELSE s.box END AS clerk,
    DATEADD(second,-(CASE WHEN ch.online=1 THEN 1800+ABS(CHECKSUM(g.party,s.starts)%5100)
                          ELSE 980+ABS(CHECKSUM(s.starts,g.party,17)%1720) END),s.starts) AS paid,
    CASE WHEN ch.online=1 THEN CASE WHEN rnd.pay<55 THEN N'QR' WHEN rnd.pay<81 THEN N'Ví điện tử' ELSE N'Thẻ' END
         WHEN rnd.pay<55 THEN N'Tiền mặt' ELSE N'QR' END AS method,
    IIF(v.onlyFood=1 OR ABS(CHECKSUM(s.starts,g.party,73)%100)<36+g.seats*6,1,0) AS withFood,
    CONVERT(int,NULL) AS guest
INTO #sales
FROM groups g JOIN #screens s ON s.showId=g.showId
CROSS JOIN (VALUES(0),(1)) v(onlyFood)
CROSS APPLY (VALUES(ABS(CHECKSUM(g.party,s.starts,25)%100))) rnd(pay)
CROSS APPLY (VALUES(IIF(v.onlyFood=0 AND (s.box IS NULL OR ABS(CHECKSUM(g.party,7,s.starts)%100)<56),1,0))) ch(online)
WHERE v.onlyFood=0 OR (s.snack IS NOT NULL AND ABS(CHECKSUM(g.party,s.starts,49)%100)<22);
CREATE UNIQUE CLUSTERED INDEX IX_sales ON #sales(saleId);

-- Rotate fictional walk-in profiles. Never reuse a real account or create an email.
;WITH visits AS (
    SELECT saleId,cinema,CONVERT(date,paid) d,
        ROW_NUMBER() OVER(PARTITION BY cinema,CONVERT(date,paid) ORDER BY saleId) n
    FROM #sales WHERE clerk IS NULL
)
SELECT saleId,cinema*10000+n+(DATEDIFF(day,@from,d)*41)%320 AS persona INTO #visits FROM visits;
DECLARE @guests TABLE(persona int PRIMARY KEY,id int);
MERGE dbo.KHACH_HANG AS dest
USING (SELECT DISTINCT persona FROM #visits) AS src ON 1=0
WHEN NOT MATCHED THEN INSERT(HoTen,DienThoai)
VALUES(CONCAT(CHOOSE(1+persona%10,N'Nguyễn',N'Trần',N'Lê',N'Phạm',N'Huỳnh',N'Phan',N'Vũ',N'Đặng',N'Bùi',N'Đỗ'),
    CHOOSE(1+(persona/10)%8,N' Minh ',N' Khánh ',N' Ngọc ',N' Gia ',N' Hoàng ',N' Bảo ',N' Thanh ',N' Hải '),
    CHOOSE(1+(persona/80)%12,N'An',N'Linh',N'Anh',N'Phúc',N'Khang',N'Tú',N'Vy',N'Ngân',N'Thư',N'Hà',N'Châu',N'Nam')),
    CONCAT('09990',persona))
OUTPUT src.persona,inserted.MaKhachHang INTO @guests;
UPDATE s SET guest=g.id FROM #sales s JOIN #visits v ON v.saleId=s.saleId JOIN @guests g ON g.persona=v.persona;

-- Keep a few receipts visible in the two demo customer accounts on fresh installs.
IF @last IS NULL
BEGIN
    ;WITH demo AS (
        SELECT *,ROW_NUMBER() OVER(PARTITION BY cinema,CONVERT(date,paid) ORDER BY saleId) rn
        FROM #sales WHERE fare>0 AND clerk IS NOT NULL AND cinema IN(1,2) AND paid>=DATEADD(day,-3,@today) AND paid<@today
    )
    UPDATE demo SET guest=(SELECT MaKhachHang FROM dbo.KHACH_HANG WHERE TenDangNhap=IIF(cinema=1,'kh.an01','kh.binh02'))
    WHERE rn=1;
END;

-- Choose from the priced demo catalog. Larger parties favour combos, single
-- visitors buy more drinks and snacks. Allow a second distinct item on the bill.
;WITH menu AS (
    SELECT MaSanPham product,CAST(NULL AS int) combo,DonGia price,
        ROW_NUMBER() OVER(ORDER BY MaSanPham) n,COUNT(*) OVER() total
    FROM dbo.SAN_PHAM WHERE TrangThai=N'Đang bán' AND DonGia>0
    UNION ALL
    SELECT NULL,MaCombo,GiaCombo,ROW_NUMBER() OVER(ORDER BY GiaCombo,MaCombo),COUNT(*) OVER()
    FROM dbo.COMBO c WHERE TrangThai=N'Đang bán' AND GiaCombo>0
      AND EXISTS(SELECT 1 FROM dbo.CHI_TIET_COMBO k WHERE k.MaCombo=c.MaCombo)
)
SELECT s.saleId,m.product,m.combo,m.price,
       IIF(m.product IS NOT NULL AND s.seats>=2 AND rnd.quantity<32,2,1) qty
INTO #basket
FROM #sales s CROSS APPLY (VALUES(ABS(CHECKSUM(s.saleId,s.paid,125)%100),
    ABS(CHECKSUM(s.paid,s.saleId,8)%100))) rnd(kind,quantity)
CROSS APPLY (VALUES(IIF(rnd.kind<CASE WHEN s.seats=1 THEN 18 WHEN s.seats=2 THEN 50 ELSE 68 END,1,0))) pick(combo)
JOIN menu m ON (m.product IS NOT NULL AND pick.combo=0 AND m.n=1+ABS(CHECKSUM(s.paid,s.saleId)%m.total))
    OR (m.combo IS NOT NULL AND pick.combo=1 AND m.n=CASE
        WHEN s.seats>=3 AND rnd.kind<37 THEN m.total
        WHEN s.seats=1 THEN 1 ELSE 1+ABS(CHECKSUM(s.saleId,s.paid)%IIF(m.total>1,m.total-1,1)) END)
WHERE s.withFood=1;

;WITH extras AS (
    SELECT MaSanPham,DonGia,ROW_NUMBER() OVER(ORDER BY MaSanPham) n,COUNT(*) OVER() total
    FROM dbo.SAN_PHAM WHERE TrangThai=N'Đang bán' AND DonGia>0
)
INSERT #basket(saleId,product,combo,price,qty)
SELECT x.saleId,e.MaSanPham,NULL,e.DonGia,1 FROM #basket x
JOIN extras e ON e.n=1+ABS(CHECKSUM(x.saleId,47)%e.total)
WHERE ABS(CHECKSUM(x.saleId,56)%100)<26 AND (x.product IS NULL OR x.product<>e.MaSanPham);

-- Map generated identity values by source id, independent of insert order.
SELECT s.*,COALESCE(b.amount,0) food,s.fare+COALESCE(b.amount,0) total
INTO #receipts FROM #sales s LEFT JOIN (
    SELECT saleId,SUM(price*qty) amount FROM #basket GROUP BY saleId
) b ON b.saleId=s.saleId
WHERE s.fare>0 OR b.amount>0;
CREATE TABLE #ids(saleId bigint PRIMARY KEY,invoice int UNIQUE);
MERGE dbo.HOA_DON AS dest USING #receipts AS src ON 1=0
WHEN NOT MATCHED THEN INSERT(TongTienGoc,TongThanhToan,NgayLap,NgayXuat,TrangThai)
VALUES(src.total,src.total,DATEADD(minute,-2,src.paid),src.paid,N'Đã thanh toán')
OUTPUT src.saleId,inserted.MaHoaDon INTO #ids;

INSERT dbo.DAT_VE(MaKhachHang,MaNhanVien,MaHoaDon,ThoiGianDat,KenhDat,ThoiGianHetHan,TrangThai)
SELECT r.guest,r.clerk,i.invoice,DATEADD(minute,-2,r.paid),IIF(r.clerk IS NULL,N'Online',N'Quầy'),
    DATEADD(minute,8,r.paid),N'Đã thanh toán'
FROM #receipts r JOIN #ids i ON i.saleId=r.saleId WHERE r.fare>0;

INSERT dbo.VE(MaDatVe,MaSuatChieu,MaGhe,GiaVeApDung,TienThucTra,TrangThai,ThoiGianXuat)
SELECT d.MaDatVe,t.showId,t.MaGhe,t.price,t.price,N'Đã xuất',h.NgayXuat
FROM #tickets t JOIN #ids i ON i.saleId=t.party*2
JOIN dbo.DAT_VE d ON d.MaHoaDon=i.invoice JOIN dbo.HOA_DON h ON h.MaHoaDon=i.invoice;
UPDATE g SET TrangThaiGhe=2 FROM dbo.TRANG_THAI_GHE g
JOIN #tickets t ON t.showId=g.MaSuatChieu AND t.MaGhe=g.MaGhe WHERE g.TrangThaiGhe=0;
IF @@ROWCOUNT<>(SELECT COUNT(*) FROM #tickets) THROW 51001,N'Ghế lịch sử không còn trống.',1;

INSERT dbo.THANH_TOAN(MaHoaDon,MaNhanVien,PhuongThuc,SoTien,ThoiGianThanhToan,MaGiaoDich)
SELECT i.invoice,r.clerk,r.method,r.total,r.paid,
    CASE WHEN r.method<>N'Tiền mặt' THEN CONCAT('DEMO-HISTORY-',i.invoice) END
FROM #receipts r JOIN #ids i ON i.saleId=r.saleId;

INSERT dbo.DON_HANG_DICH_VU(MaHoaDon,MaCumRap,MaKhachHang,MaNhanVien,ThoiGianDat,ThoiDiemGiao,TongTien,TrangThai)
SELECT i.invoice,r.cinema,r.guest,r.clerk,DATEADD(minute,-2,r.paid),
    IIF(r.fare>0,DATEADD(minute,-5-ABS(CHECKSUM(r.saleId,67)%10),r.starts),DATEADD(minute,3,r.paid)),
    r.food,N'Đã giao'
FROM #receipts r JOIN #ids i ON i.saleId=r.saleId
WHERE r.food>0;

INSERT dbo.CHI_TIET_DON_HANG(MaDonHang,MaSanPham,MaCombo,SoLuong,DonGia,ThanhTien)
SELECT d.MaDonHang,b.product,b.combo,b.qty,b.price,b.qty*b.price
FROM #basket b JOIN #ids i ON i.saleId=b.saleId JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon=i.invoice;

-- Record the actual recipe components. Historical deliveries cover the seeded
-- consumption each week so the live stock and any reservations stay untouched.
SELECT COALESCE(ct.MaSanPham,k.MaSanPham) product,d.MaCumRap cinema,d.MaNhanVien clerk,
       ct.MaChiTiet detail,ct.SoLuong*COALESCE(k.SoLuong,1) qty,h.NgayXuat paid
INTO #consumption
FROM #ids i JOIN dbo.HOA_DON h ON h.MaHoaDon=i.invoice
JOIN dbo.DON_HANG_DICH_VU d ON d.MaHoaDon=i.invoice
JOIN dbo.CHI_TIET_DON_HANG ct ON ct.MaDonHang=d.MaDonHang
LEFT JOIN dbo.CHI_TIET_COMBO k ON k.MaCombo=ct.MaCombo;

INSERT dbo.BIEN_DONG_KHO(MaSanPham,MaCumRap,MaNhanVien,LoaiBienDong,SoLuong,ThoiGian,GhiChu)
SELECT product,cinema,MIN(n.MaNhanVien),N'Nhập đầu kỳ',SUM(qty),DATEADD(hour,-5,MIN(paid)),N'Nhập kho tuần (demo)'
FROM #consumption x CROSS APPLY (
    SELECT MIN(MaNhanVien) MaNhanVien FROM dbo.NHAN_VIEN WHERE MaCumRapQuanLy=x.cinema AND LoaiNV=N'Quản lý'
) n
GROUP BY product,cinema,DATEDIFF(day,@from,paid)/7;

INSERT dbo.BIEN_DONG_KHO(MaSanPham,MaCumRap,MaNhanVien,MaChiTiet,LoaiBienDong,SoLuong,ThoiGian)
SELECT product,cinema,clerk,detail,N'Bán',qty,paid FROM #consumption;

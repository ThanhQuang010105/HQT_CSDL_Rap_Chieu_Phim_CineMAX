-- Quầy (TV3): nhân viên xin nghỉ phép (quay.sp_GuiDonNghiPhep, quay.sp_LayDonNghiPhepCuaToi).
-- Tự dựng hai cụm rạp, quản lý, nhân viên bán vé, dịch vụ rồi gọi đúng thủ tục thật, kể cả bước duyệt của quản lý.
-- Sai ở bước nào thì THROW nêu tên bước. Chạy trong một giao tác rồi ROLLBACK nên chạy lại được và không để lại dữ liệu.
-- CMND dùng dải 0790000091xx, không trùng fixture của các nhóm khác (CMND_CCCD là UNIQUE).
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;

BEGIN TRANSACTION;

DECLARE @LucNay DATETIME2(0) = quay.fn_BayGio();
DECLARE @HomNay DATE = CONVERT(DATE, @LucNay);
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax CI Nghỉ phép A', N'TP.HCM', N'Rạp thử nghỉ phép A');
DECLARE @Rap INT = SCOPE_IDENTITY();
INSERT dbo.CUM_RAP (TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax CI Nghỉ phép B', N'TP.HCM', N'Rạp thử nghỉ phép B');
DECLARE @RapKhac INT = SCOPE_IDENTITY();

DECLARE @MatKhau VARCHAR(255) = (SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ql.nam01');
INSERT dbo.NHAN_VIEN (LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, MaCumRapQuanLy, TenDangNhap, MatKhauMaHoa, TrangThaiTaiKhoan)
VALUES (N'Quản lý', N'CI nghỉ phép quản lý', '20000101', N'Khác', '079000009141', '0900009041', 8000000, @Rap, 'ci.np.ql', @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI nghỉ phép bán vé', '20000101', N'Khác', '079000009142', '0900009042', 8000000, @Rap, 'ci.np.bv', @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI nghỉ phép bán vé khác', '20000101', N'Khác', '079000009143', '0900009043', 8000000, @Rap, 'ci.np.bv2', @MatKhau, N'Hoạt động'),
       (N'Dịch vụ', N'CI nghỉ phép dịch vụ', '20000101', N'Khác', '079000009144', '0900009044', 8000000, @Rap, 'ci.np.dv', @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI nghỉ phép ngoài ca', '20000101', N'Khác', '079000009145', '0900009045', 8000000, @Rap, 'ci.np.ngoaica', @MatKhau, N'Hoạt động'),
       (N'Bán vé', N'CI nghỉ phép rạp khác', '20000101', N'Khác', '079000009146', '0900009046', 8000000, @RapKhac, 'ci.np.rapkhac', @MatKhau, N'Hoạt động'),
       -- Hồ sơ cũ chưa có cụm quản lý nhưng vẫn có ca: không quản lý nào thấy đơn của người này.
       (N'Bán vé', N'CI nghỉ phép chưa có cụm quản lý', '20000101', N'Khác', '079000009147', '0900009047', 8000000, NULL, 'ci.np.mocoi', @MatKhau, N'Hoạt động'),
       -- Soát vé và sảnh có ca nhưng không thuộc ba vai trò được xin nghỉ.
       (N'Soát vé', N'CI nghỉ phép soát vé', '20000101', N'Khác', '079000009148', '0900009048', 8000000, @Rap, 'ci.np.soatve', @MatKhau, N'Hoạt động');
DECLARE @QuanLy INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.ql');
DECLARE @BanVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.bv');
DECLARE @BanVe2 INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.bv2');
DECLARE @DichVu INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.dv');
DECLARE @NgoaiCa INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.ngoaica');
DECLARE @RapKhacNV INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.rapkhac');
DECLARE @MoCoi INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.mocoi');
DECLARE @SoatVe INT = (SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'ci.np.soatve');

INSERT dbo.NHAN_VIEN_VI_TRI (MaNhanVien, MaViTri)
VALUES (@QuanLy, 'MANAGER'), (@BanVe, 'BOX_OFFICE'), (@BanVe2, 'BOX_OFFICE'), (@DichVu, 'CONCESSION'),
       (@NgoaiCa, 'BOX_OFFICE'), (@RapKhacNV, 'BOX_OFFICE'), (@MoCoi, 'BOX_OFFICE'), (@SoatVe, 'FLOOR');

-- Ba ngày liền (hôm qua, hôm nay, ngày mai) hai ca Demo để luôn có ca đang trực; nhân viên ngoài ca không có phân công.
INSERT dbo.PHAN_CONG_CA (MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
SELECT nv.Ma, @QuanLy, nv.Rap, ca.MaCa, DATEADD(DAY, ngay.DoLech, @HomNay), nv.ViTri
FROM (VALUES (@QuanLy, @Rap, 'MANAGER'), (@BanVe, @Rap, 'BOX_OFFICE'), (@BanVe2, @Rap, 'BOX_OFFICE'),
             (@DichVu, @Rap, 'CONCESSION'), (@RapKhacNV, @RapKhac, 'BOX_OFFICE'), (@MoCoi, @Rap, 'BOX_OFFICE'),
             (@SoatVe, @Rap, 'FLOOR')) nv (Ma, Rap, ViTri)
CROSS JOIN dbo.CA_LAM ca
CROSS JOIN (VALUES (-1), (0), (1)) ngay (DoLech)
WHERE ca.TenCa IN (N'Demo 00–12', N'Demo 12–24');

-- Quản lý thử nghiệm được phân công vào cụm rạp của ca, như hồ sơ vận hành thật.
UPDATE n SET MaCumRapQuanLy=q.MaCumRap
FROM dbo.NHAN_VIEN n JOIN (
    SELECT MaNhanVien,MIN(MaCumRap) MaCumRap FROM dbo.PHAN_CONG_CA
    WHERE TrangThai<>N'Hủy' GROUP BY MaNhanVien HAVING COUNT(DISTINCT MaCumRap)=1
) q ON q.MaNhanVien=n.MaNhanVien
WHERE n.LoaiNV=N'Quản lý' AND n.MaCumRapQuanLy IS NULL;


DECLARE @Ngay1 DATE = DATEADD(DAY, 1, @HomNay), @Ngay2 DATE = DATEADD(DAY, 2, @HomNay),
        @Ngay3 DATE = DATEADD(DAY, 3, @HomNay), @Ngay4 DATE = DATEADD(DAY, 4, @HomNay),
        @Ngay10 DATE = DATEADD(DAY, 10, @HomNay), @Ngay12 DATE = DATEADD(DAY, 12, @HomNay);
DECLARE @R TABLE (MaKetQua VARCHAR(32), MaDon INT, TrangThai NVARCHAR(20), SoCa INT, ChiTiet NVARCHAR(200));
DECLARE @Don1 INT, @Don2 INT, @Don3 INT, @Dem INT;
DECLARE @LyDoDai NVARCHAR(400) = REPLICATE(N'a', 301), @LyDo300 NVARCHAR(300) = REPLICATE(N'b', 300);
DECLARE @QuaKhu1 DATE = DATEADD(DAY, -5, @HomNay), @QuaKhu2 DATE = DATEADD(DAY, -4, @HomNay),
        @Ngay39 DATE = DATEADD(DAY, 39, @HomNay), @Ngay50 DATE = DATEADD(DAY, 50, @HomNay),
        @Xa1 DATE = DATEADD(DAY, 366, @HomNay), @Xa2 DATE = DATEADD(DAY, 367, @HomNay);

-- 1. Gửi đơn hợp lệ: Chờ duyệt, chưa có người duyệt, báo số ca còn trong kỳ nghỉ (ngày mai có hai ca Demo).
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay1, @Ngay2, N'  Việc gia đình  ';
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK' AND MaDon IS NOT NULL AND TrangThai = N'Chờ duyệt' AND SoCa = 2)
    THROW 51001, N'1. gửi đơn hợp lệ phải OK, Chờ duyệt, còn 2 ca trong kỳ', 1;
SELECT @Don1 = MaDon FROM @R;
IF NOT EXISTS (
    SELECT 1 FROM dbo.DON_NGHI_PHEP
    WHERE MaDonNghiPhep = @Don1 AND MaNhanVien = @BanVe AND NgayBatDau = @Ngay1 AND NgayKetThuc = @Ngay2
      AND LyDo = N'Việc gia đình' AND TrangThaiDuyet = N'Chờ duyệt' AND MaNguoiDuyet IS NULL AND NgayDuyet IS NULL)
    THROW 51002, N'1. dòng đơn phải đúng nhân viên, ngày, lý do đã cắt khoảng trắng, chưa có người duyệt', 1;

-- 2. Trùng kỳ với đơn đang chờ: trùng hoàn toàn, trùng một phần, bao trùm; ChiTiet nêu đơn trùng.
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'TRUNG_DON_NGHI_PHEP' AND MaDon IS NULL AND ChiTiet LIKE N'Đơn #' + CONVERT(NVARCHAR(20), @Don1) + N'%')
    THROW 51003, N'2. trùng hoàn toàn phải TRUNG_DON_NGHI_PHEP và nêu đơn trùng', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay2, @Ngay4, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'TRUNG_DON_NGHI_PHEP')
    THROW 51004, N'2. trùng ngày cuối phải bị chặn', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay1, @Ngay10, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'TRUNG_DON_NGHI_PHEP')
    THROW 51005, N'2. đơn bao trùm đơn cũ phải bị chặn', 1;
SELECT @Dem = COUNT(*) FROM dbo.DON_NGHI_PHEP WHERE MaNhanVien = @BanVe;
IF @Dem <> 1 THROW 51006, N'2. đơn bị chặn không được ghi dòng nào', 1;

-- 3. Ngày liền kề không trùng; người khác cùng kỳ nghỉ vẫn gửi được (mỗi người một đơn).
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay3, @Ngay4, N'Khám bệnh';
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK' AND SoCa = 0)
    THROW 51007, N'3. ngày liền kề phải OK và không còn ca (ngày +3 chưa có phân công)', 1;
SELECT @Don2 = MaDon FROM @R;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe2, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK')
    THROW 51008, N'3. nhân viên khác cùng kỳ nghỉ phải gửi được', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.DON_NGHI_PHEP WHERE MaNhanVien = @BanVe2 AND LyDo IS NULL)
    THROW 51009, N'3. lý do bỏ trống phải lưu NULL', 1;

-- 4. Dữ liệu sai: ngày rỗng, ngược, hôm nay, quá khứ, quá 30 ngày, quá xa, lý do quá dài, lý do chỉ có khoảng trắng hợp lệ.
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, NULL, @Ngay12, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'DU_LIEU_KHONG_HOP_LE') THROW 51010, N'4. ngày bắt đầu rỗng', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay12, @Ngay10, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'DU_LIEU_KHONG_HOP_LE') THROW 51011, N'4. ngày kết thúc trước ngày bắt đầu', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay10, @Ngay12, @LyDoDai;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'DU_LIEU_KHONG_HOP_LE') THROW 51012, N'4. lý do dài hơn 300 ký tự', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @HomNay, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE') THROW 51013, N'4. nghỉ từ hôm nay phải bị chặn', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @QuaKhu1, @QuaKhu2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE') THROW 51014, N'4. nghỉ trong quá khứ phải bị chặn', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay10, @Ngay50, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE') THROW 51015, N'4. quá 30 ngày phải bị chặn', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Xa1, @Xa2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE') THROW 51016, N'4. bắt đầu quá 365 ngày nữa phải bị chặn', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, '99991231', '99991231', NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'NGAY_NGHI_KHONG_HOP_LE') THROW 51017, N'4. năm 9999 phải bị chặn, không tràn ngày', 1;
-- Đúng 30 ngày và lý do đúng 300 ký tự là biên hợp lệ.
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay10, @Ngay39, @LyDo300;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK') THROW 51018, N'4. đúng 30 ngày và lý do 300 ký tự phải OK', 1;
SELECT @Don3 = MaDon FROM @R;

-- 5. Quyền: quản lý, nhân viên ngoài ca, nhân viên rạp khác (khai sai cụm) đều bị từ chối; dịch vụ trong ca gửi được.
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @QuanLy, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51019, N'5. quản lý không xin nghỉ qua luồng này', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @NgoaiCa, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51020, N'5. nhân viên không có ca đang trực', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @RapKhacNV, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51021, N'5. cụm rạp khai không khớp ca đang trực', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep 0, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'DU_LIEU_KHONG_HOP_LE') THROW 51022, N'5. mã nhân viên không hợp lệ', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @DichVu, @Rap, @Ngay1, @Ngay2, N'Nhân viên dịch vụ dùng chung';
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK') THROW 51023, N'5. nhân viên dịch vụ trong ca phải gửi được', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @MoCoi, @Rap, @Ngay1, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'KHONG_CO_QUYEN')
    THROW 51034, N'5. nhân viên chưa có cụm quản lý phải bị từ chối: đơn sẽ không quản lý nào duyệt được', 1;
SELECT @Dem = COUNT(*) FROM dbo.DON_NGHI_PHEP WHERE MaNhanVien IN (@QuanLy, @NgoaiCa, @RapKhacNV, @MoCoi);
IF @Dem <> 0 THROW 51024, N'5. đơn bị từ chối quyền không được ghi dòng nào', 1;

-- 6. Đọc đơn của chính mình: quản lý và nhân viên ngoài ca không đọc được (nội dung danh sách kiểm tra qua API).
DECLARE @OK TABLE (MaKetQua VARCHAR(32));
INSERT @OK EXEC quay.sp_LayDonNghiPhepCuaToi @QuanLy, @Rap;
IF NOT EXISTS (SELECT 1 FROM @OK WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51025, N'6. quản lý không đọc danh sách xin nghỉ', 1;
DELETE @OK; INSERT @OK EXEC quay.sp_LayDonNghiPhepCuaToi @NgoaiCa, @Rap;
IF NOT EXISTS (SELECT 1 FROM @OK WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51026, N'6. nhân viên ngoài ca không đọc được', 1;

-- Quản lý duyệt đơn 1 và từ chối đơn 2 bằng thủ tục thật của QL3: đơn của nhân viên phải đi qua được đúng luồng đó.
DECLARE @Xu TABLE (MaKetQua VARCHAR(32), MaDon INT, TrangThai NVARCHAR(20), NgayDuyet DATETIME2(0));
DELETE @Xu; INSERT @Xu EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don1, 1;
IF NOT EXISTS (SELECT 1 FROM @Xu WHERE MaKetQua = 'CON_CA_TRONG_KY_NGHI')
    THROW 51027, N'7. đơn còn ca trong kỳ nghỉ phải bị QL3 chặn như SoCaTrongKy đã báo', 1;
DELETE dbo.PHAN_CONG_CA WHERE MaNhanVien = @BanVe AND NgayLam BETWEEN @Ngay1 AND @Ngay2;
DELETE @Xu; INSERT @Xu EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don1, 1;
IF NOT EXISTS (SELECT 1 FROM @Xu WHERE MaKetQua = 'OK' AND TrangThai = N'Đã duyệt')
    THROW 51028, N'7. quản lý phải duyệt được đơn nhân viên vừa gửi', 1;
DELETE @Xu; INSERT @Xu EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don2, 0;
IF NOT EXISTS (SELECT 1 FROM @Xu WHERE MaKetQua = 'OK' AND TrangThai = N'Từ chối')
    THROW 51029, N'7. quản lý phải từ chối được đơn nhân viên vừa gửi', 1;

-- 8. Sau khi quyết định: đơn đã duyệt vẫn chặn đơn trùng; đơn bị từ chối thì gửi lại đúng kỳ đó được.
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay2, @Ngay2, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'TRUNG_DON_NGHI_PHEP' AND ChiTiet LIKE N'%Đã duyệt%')
    THROW 51030, N'8. đơn đã duyệt phải chặn đơn trùng và nêu trạng thái Đã duyệt', 1;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe, @Rap, @Ngay3, @Ngay4, N'Gửi lại sau khi bị từ chối';
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK') THROW 51031, N'8. đơn bị từ chối rồi phải gửi lại được', 1;

-- 9. Tổng số đơn của nhân viên bán vé: duyệt, từ chối, 30 ngày, gửi lại.
SELECT @Dem = COUNT(*) FROM dbo.DON_NGHI_PHEP WHERE MaNhanVien = @BanVe;
IF @Dem <> 4 THROW 51033, N'9. nhân viên bán vé phải có đúng 4 đơn: duyệt, từ chối, 30 ngày, gửi lại', 1;

-- 10. Thu hồi đơn (quay.sp_ThuHoiDonNghiPhep): chỉ chủ đơn, chỉ khi còn Chờ duyệt, đơn được giữ lại để xem lịch sử.
DECLARE @T TABLE (MaKetQua VARCHAR(32), MaDon INT, TrangThai NVARCHAR(20));
DECLARE @Don4 INT, @Don5 INT;
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe2, @Rap, @Ngay10, @Ngay12, N'Đơn để thu hồi';
SELECT @Don4 = MaDon FROM @R;
IF @Don4 IS NULL THROW 51040, N'10. phải gửi được đơn để thu hồi', 1;

DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @BanVe, @Rap, @Don4;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'KHONG_TIM_THAY_DON' AND MaDon IS NULL)
    THROW 51041, N'10. người khác không được thu hồi đơn của chủ đơn', 1;
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @QuanLy, @Rap, @Don4;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51042, N'10. quản lý không thu hồi qua luồng này', 1;
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @NgoaiCa, @Rap, @Don4;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51043, N'10. nhân viên ngoài ca không thu hồi được', 1;
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @BanVe2, @Rap, 0;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'DU_LIEU_KHONG_HOP_LE') THROW 51044, N'10. mã đơn không hợp lệ', 1;
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @BanVe2, @Rap, 2147483647;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'KHONG_TIM_THAY_DON') THROW 51045, N'10. đơn không tồn tại', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.DON_NGHI_PHEP WHERE MaDonNghiPhep = @Don4 AND TrangThaiDuyet = N'Chờ duyệt')
    THROW 51046, N'10. các lần bị từ chối ở trên không được đổi trạng thái đơn', 1;

DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @BanVe2, @Rap, @Don4;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'OK' AND MaDon = @Don4 AND TrangThai = N'Đã thu hồi')
    THROW 51047, N'10. chủ đơn phải thu hồi được đơn Chờ duyệt', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.DON_NGHI_PHEP
               WHERE MaDonNghiPhep = @Don4 AND TrangThaiDuyet = N'Đã thu hồi' AND MaNguoiDuyet IS NULL AND NgayDuyet IS NULL)
    THROW 51048, N'10. đơn thu hồi phải còn trong bảng, chưa có người duyệt', 1;

-- Soát vé và sảnh đang trong ca vẫn không được xin, xem hay thu hồi nghỉ phép (chỉ Bán vé, Dịch vụ, Kỹ thuật).
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @SoatVe, @Rap, @Ngay10, @Ngay12, NULL;
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51057, N'10. soát vé và sảnh không được gửi đơn', 1;
DELETE @OK; INSERT @OK EXEC quay.sp_LayDonNghiPhepCuaToi @SoatVe, @Rap;
IF NOT EXISTS (SELECT 1 FROM @OK WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51058, N'10. soát vé và sảnh không đọc được danh sách đơn', 1;
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @SoatVe, @Rap, @Don4;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'KHONG_CO_QUYEN') THROW 51059, N'10. soát vé và sảnh không thu hồi được', 1;

-- Thu hồi lần hai và quản lý duyệt/từ chối đơn đã thu hồi đều báo đơn đã xử lý, không đổi trạng thái.
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @BanVe2, @Rap, @Don4;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'DON_DA_XU_LY' AND TrangThai = N'Đã thu hồi')
    THROW 51049, N'10. thu hồi lần hai phải báo DON_DA_XU_LY', 1;
DELETE @Xu; INSERT @Xu EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don4, 1;
IF NOT EXISTS (SELECT 1 FROM @Xu WHERE MaKetQua = 'DON_DA_XU_LY') THROW 51050, N'10. quản lý không duyệt được đơn đã thu hồi', 1;
DELETE @Xu; INSERT @Xu EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don4, 0;
IF NOT EXISTS (SELECT 1 FROM @Xu WHERE MaKetQua = 'DON_DA_XU_LY') THROW 51051, N'10. quản lý không từ chối được đơn đã thu hồi', 1;

-- Đơn đã thu hồi không còn chặn đơn mới trùng kỳ.
DELETE @R; INSERT @R EXEC quay.sp_GuiDonNghiPhep @BanVe2, @Rap, @Ngay10, @Ngay12, N'Gửi lại sau khi thu hồi';
IF NOT EXISTS (SELECT 1 FROM @R WHERE MaKetQua = 'OK') THROW 51052, N'10. đơn đã thu hồi không được chặn đơn mới trùng kỳ', 1;
SELECT @Don5 = MaDon FROM @R;

-- Quản lý duyệt trước thì nhân viên không thu hồi được nữa: đơn giữ nguyên Đã duyệt.
DELETE @Xu; INSERT @Xu EXEC dv.sp_XuLyDonNghiPhep @QuanLy, @Rap, @Don5, 1;
IF NOT EXISTS (SELECT 1 FROM @Xu WHERE MaKetQua = 'OK' AND TrangThai = N'Đã duyệt') THROW 51053, N'10. quản lý phải duyệt được đơn gửi lại', 1;
DELETE @T; INSERT @T EXEC quay.sp_ThuHoiDonNghiPhep @BanVe2, @Rap, @Don5;
IF NOT EXISTS (SELECT 1 FROM @T WHERE MaKetQua = 'DON_DA_XU_LY' AND TrangThai = N'Đã duyệt')
    THROW 51054, N'10. đơn đã duyệt không được thu hồi', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.DON_NGHI_PHEP WHERE MaDonNghiPhep = @Don5 AND TrangThaiDuyet = N'Đã duyệt' AND MaNguoiDuyet = @QuanLy)
    THROW 51055, N'10. đơn đã duyệt phải giữ nguyên người duyệt', 1;
SELECT @Dem = COUNT(*) FROM dbo.DON_NGHI_PHEP WHERE MaNhanVien = @BanVe2;
IF @Dem <> 3 THROW 51056, N'10. nhân viên bán vé 2 phải có 3 đơn: cùng kỳ, thu hồi, gửi lại', 1;

SELECT 'QUAY_OK' AS KetQua;
ROLLBACK TRANSACTION;

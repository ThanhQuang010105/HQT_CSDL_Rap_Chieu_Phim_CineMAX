import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('chưa tới ngày khởi chiếu không được khai thác, tạo suất hoặc mở bán suất nháp', async () => {
  const tag = randomUUID().slice(0, 8), username = 'ci.release.' + tag;
  const data = JSON.parse(runSql(`SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRANSACTION;
    DECLARE @Today DATE=CONVERT(DATE,DATEADD(HOUR,7,SYSUTCDATETIME())), @Day DATE=CONVERT(DATE,DATEADD(DAY,14,DATEADD(HOUR,7,SYSUTCDATETIME())));
    INSERT dbo.CUM_RAP(TenCumRap,ThanhPho,DiaChi,TrangThai) VALUES(N'CI Release ${tag}',N'Huế',N'Địa chỉ kiểm thử',N'Đang hoạt động');
    DECLARE @Rap INT=SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
    SELECT N'Quản lý',N'CI Release Manager','19900101',N'Nam','${String(Date.now()).slice(-12)}','0900000001',15000000,@Rap,'${username}',MatKhauMaHoa,N'Hoạt động' FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin';
    DECLARE @NV INT=SCOPE_IDENTITY();
    INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai) VALUES(@Rap,N'Phòng CI',N'2D Standard',N'Sẵn sàng');
    DECLARE @Phong INT=SCOPE_IDENTITY();
    INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe,TrangThai) VALUES(@Phong,'A',1,N'Thường',N'Hoạt động');
    INSERT dbo.PHIM(TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo) VALUES(N'CI Future ${tag}',100,DATEADD(DAY,1,@Today),1,DATEADD(DAY,-1,@Today));
    DECLARE @Future INT=SCOPE_IDENTITY();
    INSERT dbo.PHIM(TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo) VALUES(N'CI Today ${tag}',100,@Today,1,DATEADD(DAY,-1,@Today));
    DECLARE @Released INT=SCOPE_IDENTITY();
    DECLARE @Gia INT=(SELECT TOP(1) MaGia FROM dbo.BANG_GIA WHERE LoaiPhong=N'2D Standard' AND KhungGio=N'Suất sớm'
      AND LoaiNgay=CASE WHEN DATEDIFF(DAY,'19000101',@Day)%7>=5 THEN N'Cuối tuần' ELSE N'Ngày thường' END
      AND NgayApDung<=@Day AND (NgayKetThuc IS NULL OR NgayKetThuc>=@Day));
    IF @Gia IS NULL THROW 51000,'Missing test price',1;
    COMMIT;
    SELECT @Rap rap,@NV employee,@Phong room,@Gia price,@Future future,@Released released,CONVERT(VARCHAR(10),@Today,23) today,CONVERT(VARCHAR(10),@Day,23) day FOR JSON PATH,WITHOUT_ARRAY_WRAPPER;`));
  const user = await login(username, 'QuanLy');
  const post = (path, body = {}) => request(path, { cookie: user.cookie, body });
  const detail = async id => (await readJson(await request('/api/rap/phim/' + id, user), 200)).items[0];
  const assignment = { batDau: data.day };
  const futureRoot = '/api/rap/phim/' + data.future;
  let denied = await readJson(await post(futureRoot + '/them', assignment), 409);
  assert.equal(denied.maKetQua, 'CHUA_TOI_NGAY_KHOI_CHIEU');
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.PHIM_CUM_RAP WHERE MaCumRap=${data.rap} AND MaPhim=${data.future};`), '0');

  // Mô phỏng dữ liệu cũ đã được bổ sung và có suất nháp trước khi áp dụng quy tắc.
  const draft = Number(runSql(`SET NOCOUNT ON;
    INSERT dbo.PHIM_CUM_RAP(MaCumRap,MaPhim,NgayBatDauKhaiThac,DangKhaiThac) VALUES(${data.rap},${data.future},'${data.today}',1);
    INSERT dbo.SUAT_CHIEU(MaPhim,MaPhong,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy,TrangThai)
    VALUES(${data.future},${data.room},${data.price},${data.employee},'${data.day}T10:00:00','${data.day}T12:00:00','${data.day}T09:45:00',N'Chưa mở bán');
    SELECT SCOPE_IDENTITY();`));
  const show = { maPhim: data.future, maPhong: data.room, maGia: data.price, thoiGianBatDau: data.day + 'T13:00:00' };
  denied = await readJson(await post('/api/rap/lich-chieu', show), 409);
  assert.equal(denied.maKetQua, 'CHUA_TOI_NGAY_KHOI_CHIEU');
  denied = await readJson(await post(`/api/rap/lich-chieu/${draft}/trang-thai-nhap?moBan=true`), 409);
  assert.equal(denied.maKetQua, 'CHUA_TOI_NGAY_KHOI_CHIEU');
  const form = await readJson(await request('/api/rap/lich-chieu/du-lieu?ngay=' + data.day, user), 200);
  assert.ok(!form.phim.some(movie => movie.maPhim === data.future));
  await readJson(await post(`/api/rap/lich-chieu/${draft}/trang-thai-nhap?moBan=false`), 200);
  await readJson(await post(futureRoot + '/ngung', { phienBan: (await detail(data.future)).phienBan }), 200);
  denied = await readJson(await post(futureRoot + '/mo-lai', { ...assignment, phienBan: (await detail(data.future)).phienBan }), 409);
  assert.equal(denied.maKetQua, 'CHUA_TOI_NGAY_KHOI_CHIEU');

  // Đúng ngày khởi chiếu được khai thác và tạo suất; ngày bắt đầu không được lùi trước ngày khởi chiếu.
  const yesterday = new Date(Date.parse(data.today) - 86400000).toISOString().slice(0, 10);
  denied = await readJson(await post(`/api/rap/phim/${data.released}/them`, { batDau: yesterday }), 400);
  assert.equal(denied.maKetQua, 'TRUOC_NGAY_KHOI_CHIEU');
  await readJson(await post(`/api/rap/phim/${data.released}/them`, { batDau: data.today }), 200);
  const created = await readJson(await post('/api/rap/lich-chieu', { ...show, maPhim: data.released }), 200);
  assert.ok(created.maSuatChieu > 0);
  await readJson(await post(`/api/rap/lich-chieu/${created.maSuatChieu}/trang-thai-nhap?moBan=true`), 200);
});

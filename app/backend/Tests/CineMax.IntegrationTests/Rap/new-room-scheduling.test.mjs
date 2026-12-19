import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('phòng mới khởi tạo qua quản trị được lập lịch sau khi kỹ thuật xác nhận sẵn sàng', async () => {
  const tag = randomUUID().slice(0, 8), techName = 'ci.newroom.tech.' + tag;
  const data = JSON.parse(runSql(`SET NOCOUNT ON;
    DECLARE @Manager INT=(SELECT MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap='ql.nam01');
    DECLARE @Rap INT=(SELECT MaCumRapQuanLy FROM dbo.NHAN_VIEN WHERE MaNhanVien=@Manager);
    DECLARE @Today DATE=CONVERT(DATE,DATEADD(HOUR,7,SYSUTCDATETIME()));
    INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,MaCumRapQuanLy,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
    SELECT N'Kỹ thuật',N'CI New Room Tech','19900101',N'Nam','${String(Date.now()).slice(-12)}','0900000001',8000000,@Rap,'${techName}',MatKhauMaHoa,N'Hoạt động'
    FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin';
    DECLARE @Tech INT=SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien,MaViTri) VALUES(@Tech,'TECHNICAL');
    INSERT dbo.CA_LAM(TenCa,GioBatDau,GioKetThuc,LoaiCa) VALUES(N'CI New Room ${tag}','00:00','23:59:59',N'Sáng');
    DECLARE @Shift INT=SCOPE_IDENTITY();
    INSERT dbo.PHAN_CONG_CA(MaNhanVien,NguoiPhanCa,MaCumRap,MaCa,NgayLam,MaViTri) VALUES(@Tech,@Manager,@Rap,@Shift,@Today,'TECHNICAL');
    INSERT dbo.PHIM(TenPhim,ThoiLuong,NgayKhoiChieu,ChoPhepCongBo,NgayCongBo)
    VALUES(N'CI New Room ${tag}',90,@Today,1,DATEADD(DAY,-1,@Today));
    DECLARE @Movie INT=SCOPE_IDENTITY();
    SELECT @Rap cinema,@Movie movie,CONVERT(VARCHAR(10),@Today,23) today,CONVERT(VARCHAR(10),DATEADD(DAY,7,@Today),23) day FOR JSON PATH,WITHOUT_ARRAY_WRAPPER;`));
  const admin = await login('admin', 'QuanTri'), manager = await login('ql.nam01', 'QuanLy');
  const root = '/api/quan-tri/cum-rap/' + data.cinema;
  const cinema = await readJson(await request(root, admin), 200);
  const created = await readJson(await request(root + '/phong', { cookie: admin.cookie, body: {
    tenPhong: 'Phòng mới ' + tag, loaiPhong: '2D Standard', khoaTao: randomUUID(), phienBan: cinema.phienBan,
    hangGhe: [{ hang: 'A', soGhe: 8, loaiGhe: 'Thường' }, { hang: 'B', soGhe: 8, loaiGhe: 'VIP' }],
  } }), 201);
  const roomId = created.maPhong;
  const form = await readJson(await request('/api/rap/lich-chieu/du-lieu?ngay=' + data.day, manager), 200);
  assert.equal(form.phong.find(room => room.maPhong === roomId)?.trangThai, 'Bảo trì');
  await readJson(await request(`/api/rap/phim/${data.movie}/them`, { cookie: manager.cookie, body: { batDau: data.today } }), 200);
  const weekend = [0, 6].includes(new Date(data.day + 'T12:00:00Z').getUTCDay());
  const price = form.bangGia.find(row => row.loaiPhong === '2D Standard' && row.khungGio === 'Suất sớm'
    && row.loaiNgay === (weekend ? 'Cuối tuần' : 'Ngày thường') && row.ngayApDung <= data.day && (!row.ngayKetThuc || row.ngayKetThuc >= data.day));
  assert.ok(price);
  const body = { maPhim: data.movie, maPhong: roomId, maGia: price.maGia, thoiGianBatDau: data.day + 'T13:00:00' };
  assert.equal((await readJson(await request('/api/rap/lich-chieu', { cookie: manager.cookie, body }), 409)).maKetQua, 'PHONG_BAO_TRI');
  const technician = await login(techName, 'KyThuat');
  await readJson(await request(`/api/rap/phong-chieu/${roomId}/trang-thai`, { cookie: technician.cookie, body: { trangThai: 'Sẵn sàng' } }), 200);
  const refreshed = await readJson(await request('/api/rap/lich-chieu/du-lieu?ngay=' + data.day, manager), 200);
  assert.equal(refreshed.phong.find(room => room.maPhong === roomId)?.trangThai, 'Sẵn sàng');
  const show = await readJson(await request('/api/rap/lich-chieu', { cookie: manager.cookie, body }), 200);
  const schedule = await readJson(await request('/api/rap/lich-chieu?ngay=' + data.day, manager), 200);
  assert.ok(schedule.some(row => row.maSuatChieu === show.maSuatChieu && row.maPhong === roomId));
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${show.maSuatChieu};`), '16');
});

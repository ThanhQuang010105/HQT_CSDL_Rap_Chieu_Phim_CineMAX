import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { login, readJson, request, runSql as executeSql } from '../DichVu/test-support.mjs';

// sqlcmd emits row-count messages unless NOCOUNT is enabled in each connection.
const runSql = sql => executeSql('SET NOCOUNT ON;\n' + sql);

test('quản trị khởi tạo phòng/ghế nguyên tử, xóa phòng chưa dùng và giữ dữ liệu nghiệp vụ', async () => {
  const { cookie } = await login('admin', 'QuanTri');
  const root = '/api/quan-tri/cum-rap';
  const call = (path, status, options = {}) => request(root + path, { cookie, ...options }).then(res => readJson(res, status));
  const { maCumRap: id } = await call('', 201, { body: { tenCumRap: 'CI Rooms ' + randomUUID(), thanhPho: 'Huế', diaChi: '123 Đường thử', khoaTao: randomUUID() } });
  let detail = await call('/' + id, 200);
  const body = { tenPhong: 'Phòng riêng', loaiPhong: '3D', khoaTao: randomUUID(), phienBan: detail.phienBan,
    hangGhe: [{ hang: 'A', soGhe: 8, loaiGhe: 'Thường' }, { hang: 'B', soGhe: 6, loaiGhe: 'VIP' }, { hang: 'C', soGhe: 4, loaiGhe: 'Đôi' }],
    ghe: [{ hang: 'A', cot: 4, loaiGhe: 'VIP' }, { hang: 'A', cot: 5, loaiGhe: 'VIP' }, { hang: 'B', cot: 1, loaiGhe: 'Thường' }, { hang: 'C', cot: 1, loaiGhe: 'Thường' }] };
  const path = '/' + id + '/phong';
  await readJson(await request(root + path, { body }), 401);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const manager = await login(hour < 12 ? 'ql.nam01' : 'ql.linh02', 'QuanLy');
  await readJson(await request(root + path, { cookie: manager.cookie, body }), 403);
  for (const data of [{ ...body, tenPhong: ' ' }, { ...body, loaiPhong: 'Unknown' }, { ...body, hangGhe: [] },
    { ...body, hangGhe: [{ hang: 'A', soGhe: 41, loaiGhe: 'Thường' }] },
    { ...body, hangGhe: [body.hangGhe[0], body.hangGhe[0]] }, { ...body, khoaTao: '00000000-0000-0000-0000-000000000000' }])
    await call(path, 400, { body: data });
  for (const ghe of [[{ hang:'Z', cot:1, loaiGhe:'VIP' }], [{ hang:'A', cot:9, loaiGhe:'VIP' }],
    [{ hang:'A', cot:0, loaiGhe:'VIP' }], [{ hang:'A', cot:2, loaiGhe:'Unknown' }],
    [body.ghe[0],body.ghe[0]], [null]]) await call(path,400,{body:{...body,ghe}});
  const responses = await Promise.all([call(path, 201, { body }), call(path, 201, { body })]);
  assert.equal(responses[0].maPhong, responses[1].maPhong);
  const roomId = responses[0].maPhong;
  detail = await call('/' + id, 200);
  assert.equal(detail.soPhong, 1); assert.equal(detail.soGhe, 18);
  const room = detail.phongChieu[0];
  assert.equal(room.trangThai, 'Bảo trì'); assert.ok(room.phienBan);
  assert.equal(runSql(`SELECT CONCAT(COUNT(*),':',SUM(CASE WHEN LoaiGhe=N'VIP' THEN 1 ELSE 0 END),':',SUM(CASE WHEN LoaiGhe=N'Đôi' THEN 1 ELSE 0 END)) FROM dbo.GHE WHERE MaPhong=${roomId};`), '18:7:3');
  assert.equal(runSql(`SELECT LoaiGhe FROM dbo.GHE WHERE MaPhong=${roomId} AND Hang='A' AND Cot=3;`),'Thường');
  assert.equal(runSql(`SELECT LoaiGhe FROM dbo.GHE WHERE MaPhong=${roomId} AND Hang='A' AND Cot=4;`),'VIP');
  assert.equal(runSql(`SELECT LoaiGhe FROM dbo.GHE WHERE MaPhong=${roomId} AND Hang='B' AND Cot=1;`),'Thường');
  await call(path, 409, { body: { ...body, khoaTao: randomUUID(), phienBan: detail.phienBan } });
  await call(path, 409, { body: { ...body, khoaTao: randomUUID(), tenPhong: 'Bản cũ' } });
  assert.ok(detail.lichSu.some(entry => entry.noiDung.includes('Khởi tạo phòng')));
  const deleteBody = { phienBan: detail.phienBan, phienBanPhong: room.phienBan };
  await call('/1/phong/' + roomId, 409, { method: 'DELETE', body: deleteBody });
  await readJson(await request(root + path + '/' + roomId, { cookie: manager.cookie, method: 'DELETE', body: deleteBody }), 403);
  runSql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Sẵn sàng' WHERE MaPhong=${roomId};`);
  await call(path + '/' + roomId, 409, { method: 'DELETE', body: deleteBody });
  detail = await call('/' + id, 200);
  await call(path + '/' + roomId, 204, { method: 'DELETE', body: { phienBan: detail.phienBan, phienBanPhong: detail.phongChieu[0].phienBan } });
  detail = await call('/' + id, 200);
  assert.equal(detail.soPhong, 0); assert.equal(detail.soGhe, 0);
  assert.ok(detail.lichSu.some(entry => entry.noiDung.includes('Xóa phòng')));

  // Even a past/cancelled show or maintenance record must preserve the room.
  async function createRoom(name) {
    detail = await call('/' + id, 200);
    const result = await call(path, 201, { body: { ...body, khoaTao: randomUUID(), tenPhong: name, phienBan: detail.phienBan } });
    return result.maPhong;
  }
  const used = await createRoom('Có lịch chiếu');
  runSql(`INSERT dbo.SUAT_CHIEU(MaPhong,MaPhim,MaGia,MaNhanVien,ThoiGianBatDau,ThoiGianKetThuc,ThoiGianHetHanDangKy,TrangThai)
    SELECT TOP(1) ${used},MaPhim,MaGia,MaNhanVien,'2020-01-01T10:00:00','2020-01-01T12:00:00','2020-01-01T09:45:00',N'Đã hủy' FROM dbo.SUAT_CHIEU;`);
  detail = await call('/' + id, 200);
  await call(path + '/' + used, 409, { method: 'DELETE', body: { phienBan: detail.phienBan, phienBanPhong: detail.phongChieu.find(r => r.maPhong === used).phienBan } });
  assert.equal(Number(runSql(`SELECT COUNT(*) FROM dbo.GHE WHERE MaPhong=${used};`)),18);
  const maintenance = await createRoom('Có bảo trì');
  runSql(`INSERT dbo.BAO_TRI_PHONG(MaPhong,MaNhanVien,LoaiThietBi,ThoiGianBatDau,MoTa)
    SELECT ${maintenance},MaNhanVien,N'Máy chiếu',DATEADD(HOUR,7,SYSUTCDATETIME()),N'Kiểm thử giữ lịch sử' FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin';`);
  detail = await call('/' + id, 200);
  await call(path + '/' + maintenance, 409, { method: 'DELETE', body: { phienBan: detail.phienBan, phienBanPhong: detail.phongChieu.find(r => r.maPhong === maintenance).phienBan } });

  const ready = await createRoom('Sẵn sàng cuối cùng');
  detail = await call('/' + id, 200);
  const managerId = Number(runSql(`INSERT dbo.NHAN_VIEN(LoaiNV,HoTen,NgaySinh,GioiTinh,CMND_CCCD,DienThoai,LuongCoBan,TenDangNhap,MatKhauMaHoa,TrangThaiTaiKhoan)
    SELECT N'Quản lý',N'Quản lý CI Rooms',NgaySinh,GioiTinh,'${randomInt(100000000000,999999999999)}','0912345678',LuongCoBan,
      'ci.rooms.${randomUUID().slice(0,8)}',MatKhauMaHoa,N'Hoạt động' FROM dbo.NHAN_VIEN WHERE TenDangNhap='admin'; SELECT CONVERT(INT,SCOPE_IDENTITY());`));
  await call('/' + id, 200, { method: 'PUT', body: { tenCumRap: detail.tenCumRap, thanhPho: detail.thanhPho, diaChi: detail.diaChi, maQuanLy: managerId, phienBan: detail.phienBan } });
  runSql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Sẵn sàng' WHERE MaPhong=${ready};`);
  detail = await call('/' + id, 200);
  await call('/' + id + '/trang-thai', 204, { method: 'PUT', body: { trangThai: 'Đang hoạt động', phienBan: detail.phienBan } });
  detail = await call('/' + id, 200);
  await call(path + '/' + ready, 409, { method: 'DELETE', body: { phienBan: detail.phienBan, phienBanPhong: detail.phongChieu.find(r => r.maPhong === ready).phienBan } });
  const secondReady = await createRoom('Sẵn sàng khác');
  runSql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Sẵn sàng' WHERE MaPhong=${secondReady};`);
  detail = await call('/' + id, 200);
  const removals = await Promise.all([ready, secondReady].map(ma => request(root + path + '/' + ma, { cookie, method: 'DELETE',
    body: { phienBan: detail.phienBan, phienBanPhong: detail.phongChieu.find(r => r.maPhong === ma).phienBan } })));
  assert.deepEqual(removals.map(res => res.status).sort(), [204, 409]);
  detail = await call('/' + id, 200);
  assert.equal(detail.soPhongSanSang, 1);
});

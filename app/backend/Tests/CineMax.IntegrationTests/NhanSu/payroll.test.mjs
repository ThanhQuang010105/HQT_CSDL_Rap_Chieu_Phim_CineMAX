import assert from 'node:assert/strict';
import { test } from 'node:test';
import { login, readJson, request, runSql } from '../DichVu/test-support.mjs';

test('lương theo kỳ giữ đúng mức cũ khi đổi hồ sơ, chốt và mở lại', async () => {
  const [nhanVien, maDon] = runSql(`
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    INSERT dbo.CUM_RAP(TrangThai, TenCumRap, ThanhPho, DiaChi) VALUES (N'Đang hoạt động', N'CineMax Test Chốt lương', N'TP.HCM', N'Địa chỉ kiểm thử');
    DECLARE @Rap INT = SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN(LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai, LuongCoBan, TenDangNhap,
        MatKhauMaHoa, TrangThaiTaiKhoan, MaCumRapQuanLy, LoaiHinhLamViec, HinhThucLuong)
    SELECT N'Quản lý', N'Quản lý kiểm thử lương', '19900501', N'Nam', '099860000001', '0900860001', 10000000,
           'test.payroll.manager', MatKhauMaHoa, N'Hoạt động', @Rap, N'Full-time', N'Theo tháng'
    FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'admin';
    DECLARE @QuanLy INT = SCOPE_IDENTITY();
    INSERT dbo.NHAN_VIEN_VI_TRI(MaNhanVien, MaViTri) VALUES(@QuanLy, 'MANAGER');
    INSERT dbo.NHAN_VIEN(LoaiNV, HoTen, NgaySinh, GioiTinh, CMND_CCCD, DienThoai,
        LuongCoBan, MaCumRapQuanLy, LoaiHinhLamViec, HinhThucLuong)
    VALUES (N'Dịch vụ', N'Nhân viên kiểm thử lương', '20000501', N'Nữ', '099860000002', '0900860002',
        6000000, @Rap, N'Full-time', N'Theo tháng');
    DECLARE @NV INT = SCOPE_IDENTITY();
    DECLARE @HomNay DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time');
    INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    SELECT @QuanLy, @QuanLy, @Rap, MaCa, d.Ngay, 'MANAGER'
    FROM dbo.CA_LAM CROSS JOIN (VALUES (@HomNay), (DATEADD(DAY, 1, @HomNay))) d(Ngay)
    WHERE TenCa IN (N'Demo 00–12', N'Demo 12–24');
    INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, TrangThai, MaViTri)
    SELECT @NV, @QuanLy, @Rap, MaCa, '20251130', N'Hoàn thành', 'CONCESSION' FROM dbo.CA_LAM WHERE TenCa=N'Ca đóng';
    INSERT dbo.CHAM_CONG(MaPhanCong, GioVaoThucTe, GioRaThucTe, SoPhutNghiThucTe, NguoiXacNhan, ThoiGianXacNhan)
    VALUES (SCOPE_IDENTITY(), '2025-11-30T16:00:00', '2025-12-01T00:30:00', 30, @QuanLy, '2025-12-01T00:45:00');
    INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, MaViTri)
    SELECT @NV, @QuanLy, @Rap, MaCa, '20251129', 'CONCESSION' FROM dbo.CA_LAM WHERE TenCa=N'Ca đóng';
    INSERT dbo.DON_NGHI_PHEP(MaNhanVien, MaNguoiDuyet, NgayBatDau, NgayKetThuc, TrangThaiDuyet, NgayDuyet)
    VALUES (@NV, @QuanLy, '20251130', '20251130', N'Đã duyệt', '20251129');
    SELECT CONCAT(@NV, ',', CONVERT(INT, SCOPE_IDENTITY()));
    COMMIT TRANSACTION;
  `).split(',').map(Number);
  assert.ok(nhanVien && maDon);

  const base = '/api/nhan-su/luong';
  const ky = base + '/2025/11';
  const heSo = '/api/dichvu/tham-so/HeSoTangCa';
  let admin;
  let heSoGoc;
  try {
    const manager = await login('test.payroll.manager', 'QuanLy');
    admin = await login('admin', 'QuanTri');
    const thamSo = await readJson(await request('/api/dichvu/tham-so', admin), 200);
    heSoGoc = thamSo.find(row => row.tenThamSo === 'HeSoTangCa').giaTri;
    const ghi = (url, body, method = 'POST') => request(url, { ...manager, method, body });
    const doc = async (thang = 11, lan) => readJson(
      await request(base + '?nam=2025&thang=' + thang + (lan ? '&maLanChot=' + lan : ''), manager), 200);
    const luongNV = bang => bang.nhanVien.find(row => row.maNhanVien === nhanVien);
    const [namHienTai, thangHienTai] = runSql(`SET NOCOUNT ON;
      SELECT CONVERT(CHAR(7), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'SE Asia Standard Time', 126);`).split('-').map(Number);
    const docKyHienTai = async () => readJson(
      await request(base + '?nam=' + namHienTai + '&thang=' + thangHienTai, manager), 200);
    const chot = phienBan => ghi(ky + '/chot', { phienBan });
    await readJson(await ghi(ky, { gioCongChuan: 6 }, 'PUT'), 204);
    let bang = await doc();
    assert.equal(luongNV(bang).soCaChuaXacNhan, 1);
    assert.deepEqual(bang.caCanDoiChieu.map(ca => [ca.maNhanVien, ca.ngayLam, ca.tenCa, ca.trungGio]),
      [[nhanVien, '2025-11-29', 'Ca đóng', false]]);
    assert.equal(bang.donNghi.find(don => don.maDonNghiPhep === maDon).maNhanVien, nhanVien);
    assert.deepEqual(bang.gioNghi, []);
    assert.equal(luongNV(bang).soGiayLam, 8 * 3600);
    assert.equal((await readJson(await chot(bang.phienBan), 409)).maKetQua, 'BANG_LUONG_CAN_XU_LY');
    await readJson(await ghi(ky + '/nghi-huong-luong/' + maDon + '/2025-11-30',
      { gioBatDau: '16:00:00', gioKetThuc: '17:00:00' }, 'PUT'), 409);
    runSql(`SET NOCOUNT ON;
      UPDATE dbo.PHAN_CONG_CA SET TrangThai=N'Hủy' WHERE MaNhanVien=${nhanVien} AND NgayLam='20251129';`);
    const truocDoiLuong = await doc();
    await readJson(await ghi(`${base}/${namHienTai}/${thangHienTai}`, { gioCongChuan: 6 }, 'PUT'), 204);
    runSql(`SET NOCOUNT ON;
      UPDATE dbo.NHAN_VIEN SET HinhThucLuong=NULL WHERE MaNhanVien=${nhanVien};`);
    assert.equal(luongNV(await docKyHienTai()).canXuLy, true);
    assert.deepEqual(luongNV(await doc()), luongNV(truocDoiLuong));

    const hoSoUrl = '/api/nhan-su/nhan-vien/' + nhanVien;
    const hoSo = await readJson(await request(hoSoUrl, manager), 200);
    await readJson(await ghi(hoSoUrl, { ...hoSo, luongCoBan: 55000, hinhThucLuong: 'Theo giờ' }, 'PUT'), 200);
    const luongQuanLyUrl = '/api/quan-tri/tai-khoan-nhan-vien/' + manager.maNhanVien + '/luong';
    const luongQuanLyCu = await readJson(await request(luongQuanLyUrl, admin), 200);
    await readJson(await request(luongQuanLyUrl, { ...admin, method: 'PUT', body: {
      daXem: luongQuanLyCu, moi: { ...luongQuanLyCu, luongCoBan: 12000000 },
    } }), 200);

    const draftHienTai = await docKyHienTai();
    assert.equal(luongNV(draftHienTai).luongCoBan, 55000);
    assert.equal(luongNV(draftHienTai).hinhThucLuong, 'Theo giờ');
    assert.equal(draftHienTai.nhanVien.find(row => row.maNhanVien === manager.maNhanVien).luongCoBan, 12000000);
    let draft = await doc();
    assert.deepEqual(draft.nhanVien, truocDoiLuong.nhanVien);
    assert.equal(draft.phienBan, truocDoiLuong.phienBan);
    await readJson(await ghi(base + '/2025/12', { gioCongChuan: 6 }, 'PUT'), 204);
    const kyCuTaoSauKhiDoiLuong = luongNV(await doc(12));
    assert.equal(kyCuTaoSauKhiDoiLuong.luongCoBan, 6000000);
    assert.equal(kyCuTaoSauKhiDoiLuong.hinhThucLuong, 'Theo tháng');
    assert.equal(kyCuTaoSauKhiDoiLuong.soGiayLam, 0);
    const caTrung = Number(runSql(`
      SET NOCOUNT ON;
      INSERT dbo.PHAN_CONG_CA(MaNhanVien, NguoiPhanCa, MaCumRap, MaCa, NgayLam, TrangThai, MaViTri)
      SELECT ${nhanVien}, nv.MaNhanVien, nv.MaCumRapQuanLy, ca.MaCa, '20251130', N'Hoàn thành', 'CONCESSION'
      FROM dbo.NHAN_VIEN nv CROSS JOIN dbo.CA_LAM ca
      WHERE nv.TenDangNhap='test.payroll.manager' AND ca.TenCa=N'Ca cao điểm tối';
      DECLARE @PhanCong INT = SCOPE_IDENTITY();
      INSERT dbo.CHAM_CONG(MaPhanCong, GioVaoThucTe, GioRaThucTe, SoPhutNghiThucTe, NguoiXacNhan, ThoiGianXacNhan)
      SELECT @PhanCong, '2025-11-30T18:00:00', '2025-11-30T21:00:00', 0, MaNhanVien, '2025-11-30T22:00:00'
      FROM dbo.NHAN_VIEN WHERE TenDangNhap='test.payroll.manager';
      SELECT @PhanCong;
    `));
    draft = await doc();
    assert.equal(luongNV(draft).trungGioLam, true);
    assert.equal(draft.caCanDoiChieu.filter(ca => ca.trungGio).length, 2);
    assert.ok(draft.caCanDoiChieu.some(ca => ca.maPhanCong === caTrung));
    runSql(`SET NOCOUNT ON;
      DELETE dbo.CHAM_CONG WHERE MaPhanCong=${caTrung};
      DELETE dbo.PHAN_CONG_CA WHERE MaPhanCong=${caTrung};`);
    draft = await doc();
    assert.equal(draft.coTheChot, true);
    assert.deepEqual(draft.caCanDoiChieu, []);
    await readJson(await ghi(ky, { gioCongChuan: 7 }, 'PUT'), 204);
    assert.equal((await readJson(await chot(draft.phienBan), 409)).maKetQua, 'BANG_LUONG_DA_DOI');
    await readJson(await ghi(ky, { gioCongChuan: 6 }, 'PUT'), 204);
    draft = await doc();
    const concurrent = await Promise.all([chot(draft.phienBan), chot(draft.phienBan)]);
    assert.deepEqual(concurrent.map(result => result.status).sort(), [204, 409]);
    bang = await doc();
    const lanDau = bang.maLanChot;
    assert.ok(lanDau);
    assert.equal(bang.lichSu.length, 1);
    assert.equal((await readJson(await ghi(ky, { gioCongChuan: 7 }, 'PUT'), 409)).maKetQua, 'KY_LUONG_DA_CHOT');
    assert.equal((await request(base + '?nam=2025&thang=11&maLanChot=' + lanDau, admin)).status, 403);

    await readJson(await request(heSo, { ...admin, body: { giaTri: heSoGoc === 2 ? 1.5 : 2 } }), 200);
    assert.deepEqual(luongNV(await doc()), luongNV(bang));
    assert.equal((await doc()).heSoTangCa, heSoGoc);
    const moLai = ky + '/mo-lai/' + lanDau;
    assert.equal((await ghi(moLai, { lyDo: '   ' })).status, 400);
    await readJson(await ghi(moLai, { lyDo: 'Đối chiếu lại tăng ca' }), 204);
    draft = await doc();
    assert.equal(draft.lichSu[0].lyDoMoLai, 'Đối chiếu lại tăng ca');
    assert.equal(luongNV(draft).luongCoBan, 6000000);
    assert.equal(luongNV(draft).hinhThucLuong, 'Theo tháng');
    assert.notEqual(luongNV(draft).tienTangCa, luongNV(bang).tienTangCa);
    await readJson(await chot(draft.phienBan), 204);
    assert.equal((await doc()).lichSu.length, 2);
    assert.deepEqual(luongNV(await doc(11, lanDau)), luongNV(bang));
  } finally {
    try {
      if (admin && heSoGoc !== undefined)
        await readJson(await request(heSo, { ...admin, body: { giaTri: heSoGoc } }), 200);
    } finally {
      runSql(`
        SET NOCOUNT ON;
        DECLARE @Rap INT = (SELECT MaCumRapQuanLy FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'test.payroll.manager');
        DELETE c FROM dbo.CHI_TIET_CHOT_LUONG c JOIN dbo.LAN_CHOT_LUONG l ON c.MaLanChot=l.MaLanChot
        JOIN dbo.KY_LUONG k ON k.MaKyLuong=l.MaKyLuong WHERE k.MaCumRap=@Rap;
        DELETE l FROM dbo.LAN_CHOT_LUONG l JOIN dbo.KY_LUONG k ON k.MaKyLuong=l.MaKyLuong WHERE k.MaCumRap=@Rap;
        DELETE dbo.KY_LUONG WHERE MaCumRap=@Rap;
        DELETE dbo.DON_NGHI_PHEP WHERE MaNhanVien=${nhanVien};
        DELETE c FROM dbo.CHAM_CONG c JOIN dbo.PHAN_CONG_CA p ON p.MaPhanCong=c.MaPhanCong WHERE p.MaCumRap=@Rap;
        DELETE dbo.PHAN_CONG_CA WHERE MaCumRap=@Rap;
        DELETE v FROM dbo.NHAN_VIEN_VI_TRI v JOIN dbo.NHAN_VIEN nv ON nv.MaNhanVien=v.MaNhanVien WHERE nv.MaCumRapQuanLy=@Rap;
        DELETE dbo.NHAN_VIEN WHERE MaCumRapQuanLy=@Rap;
        DELETE dbo.CUM_RAP WHERE MaCumRap=@Rap;
      `);
    }
  }
});

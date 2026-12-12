import assert from 'node:assert/strict';
import { test as nodeTest } from 'node:test';
import { readJson, request, runSql } from '../DichVu/test-support.mjs';

export function registerConcessionRegressions(getContext) {
  let maSuatMo; let maCumRap; let maPepsi; let kh1; let kh2;
  const test = (name, run) => nodeTest(name, async () => {
    ({ maSuatMo, maCumRap, maPepsi, kh1, kh2 } = getContext());
    await run();
  });
  const sqlSettings = 'SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;';
  const bodyMon = () => ({ danhSachMon: [{ maSanPham: maPepsi, soLuong: 1 }] });
  async function taoPhieuKiemTra(cookie) {
    const ghe = Number(runSql(`${sqlSettings}
      SELECT TOP (1) MaGhe FROM dbo.TRANG_THAI_GHE
      WHERE MaSuatChieu = ${maSuatMo} AND TrangThaiGhe = 0 ORDER BY MaGhe DESC;`));
    assert.ok(ghe > 0);
    const res = await request('/api/datve/phieu', { cookie, body: { maSuatChieu: maSuatMo, danhSachMaGhe: [ghe] } });
    const phieu = (await readJson(res, 200)).phieuDat;
    return { phieu, cookie: cookie || res.headers.getSetCookie().map((x) => x.split(';')[0]).join('; '), ghe };
  }
  function snapshot(id) {
    return runSql(`${sqlSettings}
      SELECT CONCAT(d.TrangThai, '|', h.TrangThai, '|', d.MaKhachHang, '|', h.TongTienGoc, '|', h.TongThanhToan,
        '|', v.TrangThai, '|', t.TrangThaiGhe, '|', m.TrangThai, '|', m.MaKhachHang,
        '|', (SELECT COUNT(*) FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe = d.MaDatVe),
        '|', (SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi}),
        '|', (SELECT COUNT(*) FROM dbo.BIEN_DONG_KHO b JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet = b.MaChiTiet WHERE c.MaDonHang = m.MaDonHang))
      FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon = d.MaHoaDon
      JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
      JOIN dbo.TRANG_THAI_GHE t ON t.MaGhe = v.MaGhe AND t.MaSuatChieu = v.MaSuatChieu
      LEFT JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon = d.MaHoaDon WHERE d.MaDatVe = ${id};`);
  }
  async function huy(p) {
    return readJson(await request(`/api/datve/phieu/${p.phieu.maDatVe}/huy`, { cookie: p.cookie, body: {} }), 200);
  }

  test('sửa SĐT sau khi chốt món luôn đồng bộ khách của vé và đơn món', async () => {
    const p = await taoPhieuKiemTra(); const id = p.phieu.maDatVe;
    await readJson(await request(`/api/datve/phieu/${id}/dich-vu`, { cookie: p.cookie, body: bodyMon() }), 200);
    for (const sdt of ['0931666001', '0931666002']) {
      await readJson(await request(`/api/datve/phieu/${id}/khach-vang-lai`, {
        cookie: p.cookie, method: 'PUT', body: { hoTenKhachVangLai: 'F2 sửa thông tin', dienThoaiKhachVangLai: sdt },
      }), 200);
      assert.equal(runSql(`${sqlSettings} SELECT CASE WHEN d.MaKhachHang = m.MaKhachHang THEN 'SYNC' ELSE 'ERROR' END
        FROM dbo.DAT_VE d JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon = d.MaHoaDon WHERE d.MaDatVe = ${id};`), 'SYNC');
    }
    await huy(p);
  });

  test('IDOR trên phiếu quá hạn: GET, thêm món, sửa khách và hủy đều không ghi DB', async () => {
    const p = await taoPhieuKiemTra(); const id = p.phieu.maDatVe;
    await readJson(await request(`/api/datve/phieu/${id}/dich-vu`, { cookie: p.cookie, body: bodyMon() }), 200);
    runSql(`${sqlSettings} UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, SYSDATETIME()) WHERE MaDatVe = ${id};`);
    const beforeDb = snapshot(id);
    const wrong = `cinemax.kh.phieu=${id}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;
    for (const cookie of [wrong, kh1.cookie]) {
      assert.equal((await request(`/api/datve/phieu/${id}`, { cookie })).status, 403);
      assert.equal((await request(`/api/datve/phieu/${id}/dich-vu`, { cookie, body: bodyMon() })).status, 403);
      assert.equal((await request(`/api/datve/phieu/${id}/khach-vang-lai`, { cookie, method: 'PUT',
        body: { hoTenKhachVangLai: 'Sai chủ', dienThoaiKhachVangLai: '0931666999' } })).status, 403);
      assert.equal((await request(`/api/datve/phieu/${id}/huy`, { cookie, body: {} })).status, 403);
      assert.equal(snapshot(id), beforeDb);
    }
    // Chu phieu van doc duoc ket qua het han: xac thuc truoc khi xoa token.
    const expired = await readJson(await request(`/api/datve/phieu/${id}`, { cookie: p.cookie }), 200);
    assert.equal(expired.trangThaiPhieu, 'Hết hạn');
    assert.equal(expired.donDichVu.trangThai, 'Đã hủy');
  });

  test('hủy Online: đủ 401/403 cho các phiên sai, hoàn kho đúng một lần và đặt lại được ghế', async () => {
    for (const member of [false, true]) {
      const p = await taoPhieuKiemTra(member ? kh1.cookie : undefined); const id = p.phieu.maDatVe;
      await readJson(await request(`/api/datve/phieu/${id}/dich-vu`, { cookie: p.cookie, body: bodyMon() }), 200);
      const beforeDb = snapshot(id);
      for (const cookie of [undefined, kh2.cookie, `cinemax.kh.phieu=${id + 999}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
        `cinemax.kh.phieu=${id}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`]) {
        assert.equal((await request(`/api/datve/phieu/${id}/huy`, { cookie, body: {} })).status, 403);
        assert.equal(snapshot(id), beforeDb);
      }
      assert.equal((await request(`/api/datve/phieu/${id}/huy`, { body: { yeuCauDangNhap: true } })).status, 401);
      assert.equal(snapshot(id), beforeDb);
      await huy(p); const closed = snapshot(id); await huy(p); assert.equal(snapshot(id), closed);
      assert.match(closed, /^Đã hủy\|Đã hủy/);
      const again = await request('/api/datve/phieu', { body: { maSuatChieu: maSuatMo, danhSachMaGhe: [p.ghe] } });
      const rebook = (await readJson(again, 200)).phieuDat;
      await huy({ phieu: rebook, cookie: again.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ') });
    }
  });

  test('hủy thất bại khi ghế không trả được hoặc món đã thanh toán: rollback cả phiếu và kho', async () => {
    const p = await taoPhieuKiemTra(); const id = p.phieu.maDatVe;
    await readJson(await request(`/api/datve/phieu/${id}/dich-vu`, { cookie: p.cookie, body: bodyMon() }), 200);
    runSql(`${sqlSettings} UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 2 WHERE MaSuatChieu = ${maSuatMo} AND MaGhe = ${p.ghe};`);
    let beforeDb = snapshot(id);
    let failure = await readJson(await request(`/api/datve/phieu/${id}/huy`, { cookie: p.cookie, body: {} }), 409);
    assert.equal(failure.maKetQua, 'TRA_GHE_THAT_BAI'); assert.equal(snapshot(id), beforeDb);
    runSql(`${sqlSettings} UPDATE dbo.TRANG_THAI_GHE SET TrangThaiGhe = 1 WHERE MaSuatChieu = ${maSuatMo} AND MaGhe = ${p.ghe};
      UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Đã thanh toán' WHERE MaHoaDon = ${p.phieu.maHoaDon};`);
    beforeDb = snapshot(id);
    failure = await readJson(await request(`/api/datve/phieu/${id}/huy`, { cookie: p.cookie, body: {} }), 409);
    assert.equal(failure.maKetQua, 'DON_MON_KHONG_CHO_THANH_TOAN'); assert.equal(snapshot(id), beforeDb);
    runSql(`${sqlSettings} UPDATE dbo.DON_HANG_DICH_VU SET TrangThai = N'Chờ thanh toán' WHERE MaHoaDon = ${p.phieu.maHoaDon};`);
    await huy(p);
  });

  test('thêm món tranh chấp hủy phiếu không để lọt đơn món hoặc trừ kho sau hủy', async () => {
    const p = await taoPhieuKiemTra(); const id = p.phieu.maDatVe;
    const stock = runSql(`${sqlSettings} SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi};`);
    const [add, cancel] = await Promise.all([
      request(`/api/datve/phieu/${id}/dich-vu`, { cookie: p.cookie, body: bodyMon() }),
      request(`/api/datve/phieu/${id}/huy`, { cookie: p.cookie, body: {} }),
    ]);
    assert.equal(cancel.status, 200); assert.ok([200, 409].includes(add.status));
    assert.match(snapshot(id), /^Đã hủy\|Đã hủy/);
    assert.equal(runSql(`${sqlSettings} SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap = ${maCumRap} AND MaSanPham = ${maPepsi};`), stock);
  });

  test('thêm món và hủy hỗ trợ giao tác ngoài, rollback không đổi ghế/kho/hóa đơn', async () => {
    const p = await taoPhieuKiemTra(); const id = p.phieu.maDatVe; const beforeDb = snapshot(id);
    const result = runSql(`${sqlSettings}
      DECLARE @Hash VARBINARY(32) = (SELECT MaBiMatHash FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe = ${id});
      DECLARE @Ct dv.ChiTietLapPhieuDichVu; INSERT INTO @Ct VALUES (${maPepsi}, NULL, 1);
      BEGIN TRANSACTION;
      EXEC datve.sp_ThemMonKemVeOnline @MaDatVe = ${id}, @MaBiMatPhienHash = @Hash, @ChiTiet = @Ct;
      EXEC datve.sp_HuyPhieuOnline @MaDatVe = ${id}, @MaBiMatPhienHash = @Hash;
      SELECT CONCAT('TRANCOUNT:', @@TRANCOUNT);
      ROLLBACK TRANSACTION;`);
    assert.ok(result.includes('TRANCOUNT:1')); assert.equal(snapshot(id), beforeDb); await huy(p);
  });


  test('API thêm món/hủy/đọc không chạm phiếu Quầy; hủy từ chối phiếu Online đã thanh toán', async () => {
    const free = Number(runSql(`${sqlSettings} SELECT TOP (1) MaGhe FROM dbo.TRANG_THAI_GHE
      WHERE MaSuatChieu = ${maSuatMo} AND TrangThaiGhe = 0 ORDER BY MaGhe DESC;`));
    const created = runSql(`${sqlSettings}
      DECLARE @NV INT = (SELECT TOP (1) MaNhanVien FROM dbo.NHAN_VIEN WHERE TenDangNhap = 'nv.banve01');
      DECLARE @Ghe datve.DanhSachGheDat; INSERT INTO @Ghe VALUES (${free});
      EXEC datve.sp_TaoPhieuDat @KenhDat = N'Quầy', @MaNhanVien = @NV, @MaKhachHang = ${kh1.maKhachHang},
        @MaSuatChieu = ${maSuatMo}, @DanhSachGhe = @Ghe;
      SELECT CONCAT('QUAY:', d.MaDatVe) FROM dbo.DAT_VE d JOIN dbo.VE v ON v.MaDatVe = d.MaDatVe
        WHERE d.KenhDat = N'Quầy' AND v.MaSuatChieu = ${maSuatMo} AND v.MaGhe = ${free} AND v.TrangThai = N'Chưa xuất';`);
    const id = Number(created.match(/QUAY:(\d+)/)?.[1]); assert.ok(id > 0, created);
    const beforeDb = snapshot(id);
    assert.equal((await request(`/api/datve/phieu/${id}`, { cookie: kh1.cookie })).status, 403);
    assert.equal((await request(`/api/datve/phieu/${id}/dich-vu`, { cookie: kh1.cookie, body: bodyMon() })).status, 403);
    assert.equal((await request(`/api/datve/phieu/${id}/huy`, { cookie: kh1.cookie, body: {} })).status, 403);
    assert.equal(snapshot(id), beforeDb);
    runSql(`${sqlSettings}
      UPDATE dbo.DAT_VE SET ThoiGianHetHan = DATEADD(MINUTE, -1, SYSDATETIME()) WHERE MaDatVe = ${id} AND KenhDat = N'Quầy';
      DECLARE @HD INT = (SELECT MaHoaDon FROM dbo.DAT_VE WHERE MaDatVe = ${id}); DECLARE @Kq VARCHAR(32);
      EXEC quay.sp_XuLyHuyPhieu @MaHoaDon = @HD, @MaNhanVien = NULL, @LyDo = N'Hết hạn', @MaKetQua = @Kq OUTPUT;
      IF @Kq <> 'OK' THROW 50001, N'Khong don duoc phieu Quay fixture', 1;`);
    const p = await taoPhieuKiemTra(kh1.cookie);
    runSql(`${sqlSettings} UPDATE dbo.DAT_VE SET TrangThai = N'Đã thanh toán' WHERE MaDatVe = ${p.phieu.maDatVe};
      UPDATE dbo.HOA_DON SET TrangThai = N'Đã thanh toán', NgayXuat = SYSDATETIME() WHERE MaHoaDon = ${p.phieu.maHoaDon};`);
    const paid = snapshot(p.phieu.maDatVe);
    const result = await readJson(await request(`/api/datve/phieu/${p.phieu.maDatVe}/huy`, { cookie: p.cookie, body: {} }), 409);
    assert.equal(result.maKetQua, 'PHIEU_DA_THANH_TOAN'); assert.equal(snapshot(p.phieu.maDatVe), paid);
    runSql(`${sqlSettings} UPDATE dbo.DAT_VE SET TrangThai = N'Đang giữ chỗ' WHERE MaDatVe = ${p.phieu.maDatVe};
      UPDATE dbo.HOA_DON SET TrangThai = N'Chờ thanh toán', NgayXuat = NULL WHERE MaHoaDon = ${p.phieu.maHoaDon};`);
    await huy(p);
  });

}

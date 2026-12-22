import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { readJson, request } from '../DichVu/test-support.mjs';
import { chaySqlSongSong } from '../Quay/quay-sql.mjs';
import { charges, prepareStaff, setupCheckout, sql, waitUntil } from './online-payment-support.mjs';

function replay(booking, code, method = 'QR') {
  return `SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET NOCOUNT ON; SET XACT_ABORT ON; SET LOCK_TIMEOUT 5000;
    DECLARE @k VARCHAR(32), @tt INT, @ngay DATETIME2(0);
    SELECT @ngay=NgayLap FROM dbo.HOA_DON WHERE MaHoaDon=${booking.maHoaDon};
    EXEC datve.sp_ChotThanhToanOnline ${booking.maDatVe},${booking.maHoaDon},@ngay,
      '${code}',N'${method}',${booking.tongThanhToan},@k OUTPUT,@tt OUTPUT;
    SELECT CONCAT(@k,'|',COALESCE(@tt,0));`;
}

// Dùng mã mới trong giao tác rollback để kiểm tra điều kiện tiếp nhận trước khi
// đọc lại kết quả cũ. Không sửa dữ liệu của phiếu Quầy đang có trong hệ thống.
function checkRefundGuards(booking, manager) {
  const hd = booking.maHoaDon;
  const receive = `EXEC quay.sp_TiepNhanHoanGiaoDichTre @ma,${hd},N'QR',${booking.tongThanhToan},@k OUTPUT;`;
  assert.equal(sql(`BEGIN TRANSACTION;
    DECLARE @ma VARCHAR(50)='CI-${randomUUID()}', @k VARCHAR(32), @mon VARCHAR(32), @ve VARCHAR(32);
    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Chờ thanh toán' WHERE MaHoaDon=${hd};
    ${receive}
    SET @mon=@k;
    UPDATE dbo.DON_HANG_DICH_VU SET TrangThai=N'Đã hủy' WHERE MaHoaDon=${hd};
    UPDATE v SET TrangThai=N'Chưa xuất' FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe=v.MaDatVe
      WHERE d.MaHoaDon=${hd} AND d.KenhDat=N'Online';
    ${receive}
    SET @ve=@k;
    UPDATE v SET TrangThai=N'Đã hủy' FROM dbo.VE v JOIN dbo.DAT_VE d ON d.MaDatVe=v.MaDatVe
      WHERE d.MaHoaDon=${hd} AND d.KenhDat=N'Online';
    UPDATE dbo.DAT_VE SET KenhDat=N'Quầy',MaNhanVien=${manager} WHERE MaHoaDon=${hd} AND KenhDat=N'Online';
    ${receive}
    SELECT CONCAT(@mon,'|',@ve,'|',@k,'|',(SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaGiaoDich=@ma));
    ROLLBACK;`), 'PHIEU_CHUA_DON_XONG|PHIEU_CHUA_DON_XONG|PHIEU_DA_HUY|0');
}

test('khách tự hủy, không có sự cố rạp thì không tiếp nhận hoàn tự động', async () => {
  const { book } = await setupCheckout();
  const { booking, path, cookie } = await book(false);
  await readJson(await request(path + '/huy', { cookie, body: {} }), 200);
  const code = 'CI-' + randomUUID();
  assert.equal(sql(`DECLARE @k VARCHAR(32);
    EXEC quay.sp_TiepNhanHoanGiaoDichTre '${code}',${booking.maHoaDon},N'QR',${booking.tongThanhToan},@k OUTPUT;
    SELECT @k;`), 'PHIEU_DA_HUY');
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${booking.maHoaDon};`), '0');
});

for (const move of [false, true]) {
  test(`F3 · ${move ? 'chuyển phòng' : 'hủy suất'} sau khi cổng thu, hoàn đúng một lần cả vé và món`, async () => {
    const { book, cinema, product, show } = await setupCheckout();
    const { manager } = prepareStaff(cinema);
    const { path, cookie, seat } = await book(false);
    const stock = () => Number(sql(`SELECT SoLuongTon FROM dbo.TON_KHO WHERE MaCumRap=${cinema} AND MaSanPham=${product};`));
    const before = stock();
    const { phieuDat: booking } = await readJson(await request(path + '/dich-vu', {
      cookie, body: { danhSachMon: [{ maSanPham: product, soLuong: 1 }] },
    }), 200);
    const hd = booking.maHoaDon;
    const room = Number(sql(`SELECT MaPhong FROM dbo.SUAT_CHIEU WHERE MaSuatChieu=${show};`));
    // Bán ghế thất bại sau thu. Giữ phòng cũ bảo trì đến khi giao tác của rạp đã dọn xong.
    try {
      sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Bảo trì' WHERE MaPhong=${room};`);
      const payment = await request(path + '/thanh-toan', {
        cookie, body: { phuongThuc: 'QR', maYeuCau: randomUUID() },
      });
      assert.equal((await readJson(payment, 409)).maKetQua, 'THU_LAI');
      assert.equal(charges(booking)[0].DaXuLyXong, false);
      assert.equal(stock(), before - 1);
      const incident = move ? `
        INSERT dbo.PHONG_CHIEU(MaCumRap,TenPhong,LoaiPhong,TrangThai)
          VALUES (${cinema},N'CI đổi ${show}',N'2D Standard',N'Sẵn sàng');
        DECLARE @moi INT=SCOPE_IDENTITY();
        INSERT dbo.GHE(MaPhong,Hang,Cot,LoaiGhe,TrangThai) VALUES (@moi,'A',1,N'Thường',N'Hoạt động');
        EXEC rap.sp_ChuyenPhong ${manager},${cinema},${show},@moi,N'CI F3 chuyển phòng';`
        : `EXEC rap.sp_HuySuat ${manager},${cinema},${show},N'CI F3 hủy suất';`;
      assert.match(sql(incident), /^OK\s+1$/);
    } finally {
      sql(`UPDATE dbo.PHONG_CHIEU SET TrangThai=N'Sẵn sàng' WHERE MaPhong=${room};`);
    }

    const code = charges(booking)[0].MaGiaoDich;
    assert.match(code, /^GD[0-9]{14}[a-f0-9]{12}$/i);
    // Hủy suất để job tự nhận. Chuyển phòng mô phỏng hai phiên chốt cùng mã trước khi cổng nhận phản hồi.
    if (move) {
      const results = await Promise.all([1, 2].map(() => chaySqlSongSong(replay(booking, code))));
      for (const result of results) {
        assert.equal(result.status, 0, result.output);
        assert.equal(result.output, 'DA_CHUYEN_HOAN|0');
      }
    }
    await waitUntil(() => charges(booking)[0]?.DaXuLyXong, 85_000, 'Job bỏ sót khoản đã thu khi rạp xử lý sự cố', 2000);
    assert.equal(charges(booking).length, 1);
    assert.equal(charges(booking)[0].KetQuaXuLy, 'DA_CHUYEN_HOAN');
    assert.equal(sql(replay(booking, code)), 'DA_CHUYEN_HOAN|0');
    assert.equal(sql(replay(booking, code, 'Thẻ')), 'GIAO_DICH_KHONG_KHOP|0');
    if (!move) checkRefundGuards(booking, manager);
    assert.equal(sql(`SELECT CONCAT(d.TrangThai,'|',h.TrangThai,'|',v.TrangThai,'|',g.TrangThaiGhe,'|',m.TrangThai,
        '|',(SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon=h.MaHoaDon),
        '|',(SELECT COUNT(*) FROM dbo.HOAN_TIEN WHERE MaVe=v.MaVe))
      FROM dbo.DAT_VE d JOIN dbo.HOA_DON h ON h.MaHoaDon=d.MaHoaDon
      JOIN dbo.VE v ON v.MaDatVe=d.MaDatVe JOIN dbo.DON_HANG_DICH_VU m ON m.MaHoaDon=h.MaHoaDon
      JOIN dbo.TRANG_THAI_GHE g ON g.MaSuatChieu=v.MaSuatChieu AND g.MaGhe=v.MaGhe
      WHERE d.MaDatVe=${booking.maDatVe} AND v.MaSuatChieu=${show} AND v.MaGhe=${seat};`),
    'Đã hủy|Đã hủy|Đã hủy|0|Đã hủy|0|0');
    assert.equal(sql(`SELECT CONCAT(MaGiaoDich,'|',PhuongThuc,'|',SoTienDaThu,'|',TrangThai)
      FROM dbo.HOAN_GIAO_DICH_TRE WHERE MaHoaDon=${hd};`), `${code}|QR|${booking.tongThanhToan.toFixed(2)}|Chờ duyệt`);
    assert.equal(sql(`SELECT CONCAT(COUNT(*),'|',SUM(b.SoLuong)) FROM dbo.BIEN_DONG_KHO b
      JOIN dbo.CHI_TIET_DON_HANG c ON c.MaChiTiet=b.MaChiTiet
      WHERE c.MaDonHang=${booking.donDichVu.maDonHang} AND b.LoaiBienDong=N'Hoàn trả';`), '1|1');
    assert.equal(stock(), before);
  });
}

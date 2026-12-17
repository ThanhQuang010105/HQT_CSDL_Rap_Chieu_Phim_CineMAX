import assert from 'node:assert/strict';
import test from 'node:test';
import { setupCheckout, sql } from './online-payment-support.mjs';

test('giữ từng ghế dùng một phiếu: kiểm tra quyền, xung đột, giá tiền, hạn giữ và trả ghế cuối', async () => {
  const fixture = await setupCheckout();
  const mine = await fixture.book(false, false);
  const other = await fixture.book(false, false);
  const id = mine.booking.maDatVe;
  const token = sql(`SELECT CONVERT(VARCHAR(66),MaBiMatHash,1) FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe=${id};`);
  const free = Number(sql(`SELECT TOP(1) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${fixture.show} AND TrangThaiGhe=0 ORDER BY MaGhe;`));
  const snapshot = () => sql(`SELECT CONCAT(CONVERT(VARCHAR(30),dv.ThoiGianHetHan,126),'|',COUNT(v.MaVe),'|',MAX(h.TongThanhToan))
    FROM dbo.DAT_VE dv JOIN dbo.HOA_DON h ON h.MaHoaDon=dv.MaHoaDon
    JOIN dbo.VE v ON v.MaDatVe=dv.MaDatVe WHERE dv.MaDatVe=${id} GROUP BY dv.ThoiGianHetHan;`);
  const change = (seat, hold, secret = token) => sql(`EXEC datve.sp_CapNhatGheGiuOnline
    @MaDatVe=${id},@MaGhe=${seat},@Giu=${hold ? 1 : 0},@MaBiMatPhienHash=${secret};`);
  const before = snapshot().split('|');
  assert.match(change(free, true, '0x' + '00'.repeat(32)), /^KHONG_CO_QUYEN/);
  assert.equal(snapshot(), before.join('|'));
  assert.match(change(other.seat, true), /^GHE_DA_CO_NGUOI/);
  assert.equal(snapshot(), before.join('|'), 'Xung đột không sửa phiếu hoặc tổng tiền');
  assert.match(change(free, true), /^OK/);
  let after = snapshot().split('|');
  assert.equal(after[0], before[0], 'Thêm ghế không gia hạn');
  assert.equal(Number(after[1]), 2);
  assert.equal(Number(after[2]), Number(before[2]) * 2);
  assert.match(change(free, true), /^OK/, 'Gửi lại giữ ghế không nhân đôi vé');
  assert.equal(snapshot(), after.join('|'));
  assert.match(change(mine.seat, false), /^OK/);
  after = snapshot().split('|');
  assert.equal(after[0], before[0]);
  assert.equal(Number(after[1]), 1);
  assert.equal(Number(after[2]), Number(before[2]));
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${fixture.show} AND MaGhe=${mine.seat};`), '0');
  assert.match(change(mine.seat, false), /^OK/, 'Trả lại ghế đã bỏ chọn không ảnh hưởng ghế khác');
  assert.match(change(free, false), /^DA_HUY/);
  assert.equal(sql(`SELECT CONCAT(dv.TrangThai,'|',h.TrangThai,'|',g.TrangThaiGhe)
    FROM dbo.DAT_VE dv JOIN dbo.HOA_DON h ON h.MaHoaDon=dv.MaHoaDon
    JOIN dbo.TRANG_THAI_GHE g ON g.MaSuatChieu=${fixture.show} AND g.MaGhe=${free} WHERE dv.MaDatVe=${id};`), 'Đã hủy|Đã hủy|0');
});

test('phiếu hết hạn không được thêm ghế hoặc đổi thời hạn giữ', async () => {
  const fixture = await setupCheckout();
  const mine = await fixture.book(false, false);
  const id = mine.booking.maDatVe;
  const token = sql(`SELECT CONVERT(VARCHAR(66),MaBiMatHash,1) FROM datve.PHIEN_PHIEU_VANG_LAI WHERE MaDatVe=${id};`);
  const free = Number(sql(`SELECT TOP(1) MaGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${fixture.show} AND TrangThaiGhe=0;`));
  sql(`UPDATE dbo.DAT_VE SET ThoiGianDat=DATEADD(MINUTE,-20,DATEADD(HOUR,7,SYSUTCDATETIME())),
    ThoiGianHetHan=DATEADD(MINUTE,-1,DATEADD(HOUR,7,SYSUTCDATETIME())) WHERE MaDatVe=${id};`);
  assert.match(sql(`EXEC datve.sp_CapNhatGheGiuOnline @MaDatVe=${id},@MaGhe=${free},@Giu=1,@MaBiMatPhienHash=${token};`), /^PHIEU_HET_HAN/);
  assert.equal(sql(`SELECT COUNT(*) FROM dbo.VE WHERE MaDatVe=${id};`), '1');
  assert.equal(sql(`SELECT TrangThaiGhe FROM dbo.TRANG_THAI_GHE WHERE MaSuatChieu=${fixture.show} AND MaGhe=${free};`), '0');
});

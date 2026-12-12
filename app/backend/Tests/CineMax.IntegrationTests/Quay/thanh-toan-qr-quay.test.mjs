import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as cho } from 'node:timers/promises';
import { test } from 'node:test';
import { chaySqlSongSong, runSql } from './quay-sql.mjs';

// Mỗi chaySqlSongSong là một kết nối SQL độc lập (CI: Compose; máy cá nhân: CINEMAX_TEST_SQL_DB, xem quay-sql.mjs).

// QR: mã giao dịch + số tiền là kết quả cổng giả lập mà backend truyền vào (ở đây giả bằng mã CI-*).
const thuQr = (hd, nv, rap, ma, soTien = 90000) =>
  `EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = ${hd}, @MaNhanVien = ${nv}, @MaCumRap = ${rap}, @PhuongThuc = N'QR', @MaGiaoDich = '${ma}', @SoTienDaThu = ${soTien};`;
const thuTienMat = (hd, nv, rap) =>
  `EXEC quay.sp_XacNhanThanhToanQuay @MaHoaDon = ${hd}, @MaNhanVien = ${nv}, @MaCumRap = ${rap}, @PhuongThuc = N'Tiền mặt', @SoTienKhachDua = 500000;`;
const giuHoaDon = (hd, giay) =>
  `SET XACT_ABORT ON; BEGIN TRANSACTION; SELECT COUNT(*) FROM dbo.HOA_DON WITH (UPDLOCK, HOLDLOCK) WHERE MaHoaDon = ${hd}; WAITFOR DELAY '00:00:0${giay}'; COMMIT TRANSACTION;`;
const giuKhoa = (ma, giay) =>
  `SET XACT_ABORT ON; BEGIN TRANSACTION; EXEC quay.sp_KhoaMaGiaoDich @MaGiaoDich = '${ma}'; WAITFOR DELAY '00:00:0${giay}'; COMMIT TRANSACTION;`;
const maKetQua = output => output.match(/^([A-Z_]+) \d+ /m)?.[1];

test('quầy: QR dùng chung chống trùng với cổng, chỉ ghi hoàn sau khi dọn phiếu xong', async () => {
  const ketQua = runSql(readFileSync(new URL('./thanh-toan-qr-quay.fixture.sql', import.meta.url), 'utf8'));

  // Trả ghế thất bại: chưa ghi hoàn, báo lại mã giao dịch và số tiền để ghi nhận lại sau.
  // (chỉ so phần ASCII: sqlcmd trên Windows in dấu tiếng Việt theo code page của console)
  assert.match(ketQua, /BUOC_4B\s+TRA_GHE_THAT_BAI\b[^\n]*CI-Q1-\d+ \(190000 /);
  // Mã đã đưa đi hoàn: cùng phiếu (kể cả chữ thường) -> DA_CHUYEN_HOAN; phiếu khác -> GIAO_DICH_KHONG_KHOP.
  assert.match(ketQua, /BUOC_4D1\s+DA_CHUYEN_HOAN\b/);
  assert.match(ketQua, /BUOC_4D2\s+DA_CHUYEN_HOAN\b/);
  assert.match(ketQua, /BUOC_4D3\s+GIAO_DICH_KHONG_KHOP\b/);
  // Gửi lại cùng mã: trả MaThanhToan cũ.
  const maTTQ2 = ketQua.match(/MA_TT_Q2 (\d+)/)[1];
  assert.match(ketQua, new RegExp(`BUOC_4E1\\s+DA_GHI_NHAN \\d+ ${maTTQ2} `));
  assert.match(ketQua, new RegExp(`BUOC_4E2\\s+DA_GHI_NHAN \\d+ ${maTTQ2} `));
  assert.match(ketQua, /BUOC_4E3\s+GIAO_DICH_KHONG_KHOP\b/);
  const maTTO3 = ketQua.match(/MA_TT_O3 (\d+)/)[1];
  assert.match(ketQua, new RegExp(`BUOC_4H\\s+DA_GHI_NHAN \\d+ ${maTTO3} `));
  // Sai số tiền / cùng mã khác số tiền / mã thứ hai cho hóa đơn đã thu.
  assert.match(ketQua, /BUOC_4J1\s+SAI_SO_TIEN\b/);
  assert.match(ketQua, /BUOC_4J2\s+GIAO_DICH_KHONG_KHOP\b/);
  assert.match(ketQua, /BUOC_4J3\s+PHIEU_DA_THANH_TOAN\b/);
  // Phiếu không có vé hợp lệ: cả tiền mặt lẫn QR đều rollback.
  assert.match(ketQua, /BUOC_4L1\s+PHIEU_KHONG_CO_VE_HOP_LE\b/);
  assert.match(ketQua, /BUOC_4L2\s+PHIEU_KHONG_CO_VE_HOP_LE\b/);
  // Bán ghế lỗi sau khi cổng đã thu: rollback; xử lý lại cùng mã OK; gửi lại sau commit: kết quả cũ.
  assert.match(ketQua, /BUOC_4M1\s+GHE_CHUA_GIU\b/);
  const maTTQ7 = ketQua.match(/MA_TT_Q7 (\d+)/)[1];
  assert.match(ketQua, new RegExp(`BUOC_4M2\\s+DA_GHI_NHAN \\d+ ${maTTQ7} `));
  // Tổng tiền đổi sau khi backend đọc; đơn món sai trạng thái.
  assert.match(ketQua, /BUOC_4N1\s+SAI_SO_TIEN\b/);
  assert.match(ketQua, /BUOC_4N2\s+DON_MON_KHONG_HOP_LE\b/);
  // Hoàn kho lỗi (tràn số) ném lỗi, giao tác rollback; sau khi sửa kho: chuyển hoàn; gửi lại: DA_CHUYEN_HOAN.
  assert.match(ketQua, /LOI_HOAN_KHO 8115\b/);
  assert.match(ketQua, /BUOC_4O2\s+DA_CHUYEN_HOAN\b/);
  assert.match(ketQua, /THANH_TOAN_QR_QUAY_OK/);

  const [, q4, q5, nv, rap, hau, q10, q11] = ketQua.match(/DONG_THOI (\d+) (\d+) (\d+) (\d+) (\d+) (\d+) (\d+)/);

  // Hai giao tác 1: phiên A giữ khóa mã chữ HOA 7 giây; phiên B thu QR cùng mã viết thường
  // phải chờ đúng khóa đó rồi báo 51222 (hết thời gian chờ khóa mã giao dịch), không ghi gì.
  const phienA = chaySqlSongSong(giuKhoa(`CI-DT1-${hau}`, 7));
  await cho(1000);
  const batDau = Date.now();
  const phienB = await chaySqlSongSong(thuQr(q4, nv, rap, `ci-dt1-${hau}`));
  assert.notEqual(phienB.status, 0, phienB.output);
  assert.match(phienB.output, /Msg 51222/);
  assert.ok(Date.now() - batDau >= 4000, 'Phiên B phải chờ khóa mã giao dịch của phiên A');
  assert.equal((await phienA).status, 0);
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = ${q4};`), '0');

  // Hai giao tác 2: hai nhân viên cùng bấm xác nhận QR một mã (HOA / thường) cho một phiếu.
  // Phiên C giữ khóa để hai lần bấm chắc chắn chồng lên nhau: đúng một OK, lần kia DA_GHI_NHAN.
  const phienC = chaySqlSongSong(giuKhoa(`CI-DT2-${hau}`, 2));
  await cho(500);
  const [lan1, lan2] = await Promise.all([
    chaySqlSongSong(thuQr(q5, nv, rap, `CI-DT2-${hau}`)),
    chaySqlSongSong(thuQr(q5, nv, rap, `ci-dt2-${hau}`)),
  ]);
  assert.equal((await phienC).status, 0);
  assert.deepEqual([maKetQua(lan1.output), maKetQua(lan2.output)].sort(), ['DA_GHI_NHAN', 'OK'],
    [lan1.output, lan2.output].join('\n'));
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = ${q5};`), '1');

  // Hai giao tác 3: QR và tiền mặt cùng lúc cho một phiếu. Phiên giữ HOA_DON để hai lần thu chồng lên nhau:
  // đúng một bên OK, bên kia PHIEU_DA_THANH_TOAN; chỉ có một THANH_TOAN.
  const giu3 = chaySqlSongSong(giuHoaDon(q10, 2));
  await cho(500);
  const [qr3, tm3] = await Promise.all([
    chaySqlSongSong(thuQr(q10, nv, rap, `CI-DT3-${hau}`)),
    chaySqlSongSong(thuTienMat(q10, nv, rap)),
  ]);
  assert.equal((await giu3).status, 0);
  assert.deepEqual([maKetQua(qr3.output), maKetQua(tm3.output)].sort(), ['OK', 'PHIEU_DA_THANH_TOAN'],
    [qr3.output, tm3.output].join('\n'));
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = ${q10};`), '1');

  // Hai giao tác 4: hai mã giao dịch KHÁC nhau cùng lúc cho một phiếu: chỉ một khoản được ghi nhận.
  const giu4 = chaySqlSongSong(giuHoaDon(q11, 2));
  await cho(500);
  const [ma4a, ma4b] = await Promise.all([
    chaySqlSongSong(thuQr(q11, nv, rap, `CI-DT4A-${hau}`)),
    chaySqlSongSong(thuQr(q11, nv, rap, `CI-DT4B-${hau}`)),
  ]);
  assert.equal((await giu4).status, 0);
  assert.deepEqual([maKetQua(ma4a.output), maKetQua(ma4b.output)].sort(), ['OK', 'PHIEU_DA_THANH_TOAN'],
    [ma4a.output, ma4b.output].join('\n'));
  assert.equal(runSql(`SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.THANH_TOAN WHERE MaHoaDon = ${q11};`), '1');
});

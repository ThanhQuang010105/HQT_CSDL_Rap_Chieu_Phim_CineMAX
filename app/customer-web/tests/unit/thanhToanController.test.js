import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dongHoPhieu, veDaSanSang, taoDieuPhoiThanhToan } from '../../src/features/payment/thanhToanController.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const paid = { maDatVe: 12, tongThanhToan: 100000, trangThaiPhieu: 'Đã thanh toán', trangThaiHoaDon: 'Đã thanh toán',
  thanhToan: { maThanhToan: 7, phuongThuc: 'Thẻ', soTien: 100000 },
  danhSachVe: [{ maVe: 21, trangThai: 'Đã xuất' }] };
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }
function setup() {
  const completed = []; const errors = [];
  const bridge = { liveBookingId: 12, isLoggedIn: true,
    completeLivePaymentSuccess: p => completed.push(p), showLivePaymentError: e => errors.push(e) };
  return { bridge, completed, errors, controller: taoDieuPhoiThanhToan(() => bridge) };
}

test('chỉ hiển thị vé sau khi server xác nhận đúng phiếu đã thanh toán', async t => {
  const { controller, completed, errors } = setup();
  t.mock.method(globalThis, 'fetch', async () => json({ maKetQua: 'OK', phieuDat: { ...paid, trangThaiHoaDon: 'Chờ thanh toán' } }));
  await controller.handleLivePaymentResolve('momo', 'F3-123');
  assert.equal(completed.length, 0);
  assert.equal(errors.length, 1);
});

test('phản hồi thanh toán cũ không áp dụng cho phiếu mới', async t => {
  const { controller, bridge, completed } = setup(); const pending = deferred();
  t.mock.method(globalThis, 'fetch', () => pending.promise);
  const running = controller.handleLivePaymentResolve('momo', 'F3-123');
  controller.resetLivePayment(); bridge.liveBookingId = 13;
  pending.resolve(json({ maKetQua: 'OK', phieuDat: paid }));
  await running;
  assert.equal(completed.length, 0);
});

test('lỗi contract không báo thành công và lần thử lại dùng cùng mã', async t => {
  const { controller, completed, errors } = setup(); const payloads = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    if (options.method !== 'POST') return json({}, 503);
    payloads.push(JSON.parse(options.body));
    return json({ maKetQua: 'CONTRACT_CHUA_SAN_SANG', message: 'Chưa sẵn sàng' }, 503);
  });
  await controller.handleLivePaymentResolve('vnpay', 'F3-123');
  await controller.handleLivePaymentResolve('vnpay', 'F3-123');
  assert.equal(completed.length, 0); assert.equal(errors.length, 2);
  assert.deepEqual(payloads.map(p => [p.phuongThuc, p.maYeuCau]), [['QR', 'F3-123'], ['QR', 'F3-123']]);
});

test('mất phản hồi sau commit đọc lại phiếu thật trước khi hiển thị vé', async t => {
  const { controller, completed, errors } = setup();
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    if (options.method === 'POST') throw new TypeError('Network error');
    return json(paid);
  });
  await controller.handleLivePaymentResolve('card', 'F3-123');
  assert.deepEqual(completed, [paid]); assert.equal(errors.length, 0);
});

test('dòng Hết hạn lúc dùng giờ SQL, đồng hồ hết hạn không cấp lại 600 giây', () => {
  const { hanSql, mocDemNguoc } = dongHoPhieu({ thoiGianHetHan: '2026-12-12T08:45:00', soGiayConLai: 0 }, 100);
  assert.equal(hanSql, Date.parse('2026-12-12T01:45:00Z'));
  assert.equal(mocDemNguoc, 100);
});

test('chỉ xuất vé khi món kèm đã chốt hoặc đã giao', () => {
  assert.equal(veDaSanSang({ ...paid, donDichVu: { trangThai: 'Chờ thanh toán' } }, 12), false);
  assert.equal(veDaSanSang({ ...paid, donDichVu: { trangThai: 'Đã thanh toán' } }, 12), true);
  assert.equal(veDaSanSang({ ...paid, donDichVu: { trangThai: 'Đã giao' } }, 12), true);
});

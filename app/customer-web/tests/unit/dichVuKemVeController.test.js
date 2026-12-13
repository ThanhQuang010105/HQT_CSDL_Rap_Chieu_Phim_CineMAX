import assert from 'node:assert/strict';
import { test } from 'node:test';
import { taoDieuPhoiDichVuKemVe } from '../../src/pages/dichVuKemVeController.js';
import { taoDieuPhoiHuyPhieu } from '../../src/pages/huyPhieuOnlineController.js';

const menu = { danhSachMon: [{ maSanPham: 1, ten: 'Pepsi', donGia: 35000, soLuongCoTheBan: 10 }] };
const phieu = { maDatVe: 101, maHoaDon: 301, donDichVu: {
  maDonHang: 401, tongTien: 35000, danhSachMon: [{ maSanPham: 1, tenMon: 'Pepsi', donGia: 35000, soLuong: 1 }],
} };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; }

function setup(t) {
  const nodes = [];
  const element = () => {
    const e = { style: {}, dataset: {}, events: {}, children: [], setAttribute() {},
      append(...xs) { this.children.push(...xs); }, appendChild(x) { this.children.push(x); },
      replaceChildren() { this.children = []; }, addEventListener(n, f) { this.events[n] = f; } };
    nodes.push(e); return e;
  };
  const container = element(); const button = element();
  globalThis.document = { createElement: element, getElementById: (id) => id === 'booking-menu' ? container : button };
  t.after(() => { delete globalThis.document; });
  const commits = []; const toasts = [];
  const bridge = { liveBookingId: 101, liveShowtimeId: 1, isLoggedIn: true,
    completeLiveSnacksCommit: (p) => commits.push(p), showToast: (m) => toasts.push(m),
    updateAllCalculations() {}, getLiveTicketPrice: () => 80000 };
  const c = taoDieuPhoiDichVuKemVe(() => bridge);
  return { c, bridge, commits, toasts, plus: () => nodes.findLast((n) => n.textContent === '+').events.click() };
}

test('response thêm món cũ không khôi phục đơn sau reset/đổi phiếu', async (t) => {
  const { c, bridge, commits, plus } = setup(t); const pending = deferred();
  t.mock.method(globalThis, 'fetch', async (_, opts) => opts.method === 'POST' ? pending.promise : json(menu));
  await c.loadLiveBookingMenu(1); plus();
  const send = c.handleLiveCommitSnacks(); c.resetLiveSnacks(); bridge.liveBookingId = 202;
  pending.resolve(json({ phieuDat: phieu })); await send;
  assert.equal(commits.length, 0); assert.equal(c.getLiveBookingSnackSummary().hold, null);
});

test('menu của suất cũ không ghi đè menu mới khi response đảo thứ tự', async (t) => {
  const { c, bridge, plus } = setup(t); const pending = deferred();
  t.mock.method(globalThis, 'fetch', async (url) => url.includes('/1/') ? pending.promise : json(menu));
  const oldLoad = c.loadLiveBookingMenu(1); c.resetLiveSnacks(); bridge.liveBookingId = 202; bridge.liveShowtimeId = 2;
  await c.loadLiveBookingMenu(2); pending.resolve(json({ danhSachMon: [] })); await oldLoad; plus();
  assert.equal(c.getLiveBookingSnackSummary().total, 35000);
});

test('đọc lại đơn sau DA_CO_MON_KEM cũng bỏ response khi phiên đã đổi', async (t) => {
  const { c, bridge, commits, plus } = setup(t); const read = deferred(); const reading = deferred();
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (opts.method === 'POST') return json({ maKetQua: 'DA_CO_MON_KEM' }, 409);
    if (url.includes('/phieu/')) { reading.resolve(); return read.promise; }
    return json(menu);
  });
  await c.loadLiveBookingMenu(1); plus(); const send = c.handleLiveCommitSnacks(); await reading.promise;
  c.resetLiveSnacks(); bridge.liveBookingId = 202; read.resolve(json(phieu)); await send;
  assert.equal(commits.length, 0); assert.equal(c.getLiveBookingSnackSummary().hold, null);
});

test('hủy chỉ xóa phiếu UI sau khi server thành công, lỗi giữ nguyên để thử lại', async (t) => {
  const { bridge } = setup(t); let clears = 0;
  bridge.clearBooking = () => { clears += 1; bridge.liveBookingId = null; };
  const cancel = taoDieuPhoiHuyPhieu(() => bridge); let fail = true;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.match(url, /101\/huy$/); assert.equal(JSON.parse(opts.body).yeuCauDangNhap, true);
    return fail ? json({ maKetQua: 'TRA_GHE_THAT_BAI' }, 409) : json({ maKetQua: 'OK' });
  });
  assert.equal(await cancel(), false); assert.equal(clears, 0); assert.equal(bridge.liveBookingId, 101);
  fail = false; assert.equal(await cancel(), true); assert.equal(clears, 1);
});

test('response hủy phiếu cũ không xóa phiếu mới', async (t) => {
  const { bridge } = setup(t); const pending = deferred(); let clears = 0;
  bridge.clearBooking = () => { clears += 1; };
  t.mock.method(globalThis, 'fetch', () => pending.promise);
  const cancel = taoDieuPhoiHuyPhieu(() => bridge); const result = cancel(); bridge.liveBookingId = 202;
  pending.resolve(json({ maKetQua: 'OK' })); assert.equal(await result, false); assert.equal(clears, 0);
});

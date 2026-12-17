import { docChiTietPhieuDat, huyPhieuOnline } from '../api/datVe.js';
import { goiKhach } from '../api/khach.js';
import { dinhDangTien } from './datVeHelpers.js';
import { veDaSanSang } from './thanhToanController.js';

export const doiSoat = 'Cổng đã thu tiền. CineMax đang đối soát. Không thanh toán thêm.';
export const conGiu = p => p.trangThaiPhieu === 'Đang giữ chỗ' &&
  p.trangThaiHoaDon === 'Chờ thanh toán' && p.soGiayConLai > 0 && p.danhSachVe?.length > 0;

function nut(label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-action btn-ghost';
  button.textContent = label;
  button.onclick = async () => {
    button.disabled = true;
    try { await action(); } finally { button.disabled = false; }
  };
  return button;
}

export function thePhieu(p, bridge, refresh, active, resume) {
  const card = document.createElement('article');
  card.className = 'phieu-giu';
  const add = (tag, value) => {
    const line = document.createElement(tag);
    line.textContent = value;
    card.append(line);
  };
  const date = value => {
    const [day, time] = value.split('T');
    return day.split('-').reverse().join('/') + ' ' + time.slice(0, 8);
  };
  add('h3', 'PD-' + p.maDatVe + ' · HD-' + p.maHoaDon);
  add('p', p.tenPhim + ' · ' + p.tenCumRap + ' · ' + p.tenPhong);
  add('p', date(p.thoiGianBatDau) + ' · Ghế ' + p.danhSachVe.map(v => v.maGheHienThi).join(', '));
  if (p.donDichVu) add('p', p.donDichVu.danhSachMon.map(m => m.soLuong + ' × ' + m.tenMon).join(', '));
  add('p', dinhDangTien(p.tongThanhToan) + ' · Giữ đến ' + date(p.thoiGianHetHan));
  if (p.choDoiSoat) add('strong', doiSoat);
  else if (!resume && p.maKhachHang) add('p', 'Nếu trả tại quầy, hãy đưa mã phiếu cho nhân viên trước hạn.');
  else add('p', 'Đang giữ chỗ · Chờ thanh toán');
  const actions = document.createElement('div');
  actions.className = 'inline-actions';
  if (resume && !p.choDoiSoat) {
    const pay = nut('Tiếp tục thanh toán', resume);
    pay.classList.replace('btn-ghost', 'btn-primary');
    actions.append(pay);
  }
  actions.append(nut('Kiểm tra trạng thái', refresh));
  if (!p.choDoiSoat) actions.append(nut('Hủy giữ chỗ', () => {
    bridge.showSystemModal({
      title: 'Hủy phiếu PD-' + p.maDatVe + '?',
      htmlContent: '<p>Ghế và món kèm đang giữ sẽ được trả lại.</p>',
      confirmText: 'Hủy giữ chỗ',
      onConfirm: async () => {
        bridge.closeSystemModal();
        if (!active()) return;
        try {
          await huyPhieuOnline(p.maDatVe, Boolean(resume));
          if (!active()) return;
          if (bridge.liveBookingId === p.maDatVe) bridge.clearBooking();
          bridge.refreshLiveShowtimes();
          bridge.showToast('Đã hủy giữ chỗ PD-' + p.maDatVe + '.');
        } catch (err) { if (active()) bridge.showToast(err.message); }
        if (active()) await refresh();
      },
    });
  }));
  card.append(actions);
  return card;
}

export function ganGioPhieu(bridge) {
  const list = document.getElementById('other-holds');
  const cart = document.getElementById('view-cart');
  let version = 0;
  let timer;
  function reset() {
    version++;
    clearTimeout(timer);
    list.replaceChildren();
    bridge.otherHoldCount = 0;
  }
  bridge.resetHolds = reset;
  bridge.loadHolds = async () => {
    reset();
    if (!bridge.isLoggedIn) return;
    const request = version;
    const current = () => request === version && bridge.isLoggedIn;
    const active = () => current() && cart.classList.contains('active');
    list.textContent = 'Đang kiểm tra phiếu…';
    bridge.updateCart();
    try {
      const ids = await goiKhach('datve/phieu/dang-giu');
      if (!current()) return;
      const data = await Promise.all(ids.map(id => docChiTietPhieuDat(id, undefined, true)));
      if (!current()) return;
      const holds = data.filter(conGiu);
      list.replaceChildren();
      const live = holds.find(p => p.maDatVe === bridge.liveBookingId);
      if (live?.choDoiSoat) bridge.markReconciling();
      if (bridge.liveBookingId && !live && active() && !bridge.reconciling) bridge.clearBooking();
      for (const p of holds) {
        if (p.maDatVe === bridge.liveBookingId) continue;
        const resume = async () => {
          try {
            const detail = await docChiTietPhieuDat(p.maDatVe, undefined, true);
            if (!active()) return;
            if (veDaSanSang(detail, p.maDatVe)) return bridge.showIssuedBooking(detail, 'mytickets');
            if (!conGiu(detail) || detail.choDoiSoat) return bridge.loadHolds();
            reset();
            bridge.restoreHold(detail);
            bridge.loadHolds();
          } catch (err) { if (active()) bridge.showToast(err.message); }
        };
        list.append(thePhieu(p, bridge, bridge.loadHolds, active, resume));
        bridge.otherHoldCount++;
      }
      if (holds.length) timer = setTimeout(() => {
        if (current()) bridge.loadHolds();
      }, Math.min(...holds.map(p => p.soGiayConLai)) * 1000 + 250);
    } catch {
      if (!current()) return;
      list.replaceChildren('Chưa tải được giỏ hàng. ', nut('Thử lại', bridge.loadHolds));
    }
    if (current()) bridge.updateCart();
  };

  window.addEventListener('focus', () => {
    if (cart.classList.contains('active') && bridge.isLoggedIn) bridge.loadHolds();
  });
  document.getElementById('check-receipt').onclick = async () => {
    const id = bridge.liveBookingId;
    if (!id) return;
    try {
      const p = await docChiTietPhieuDat(id, undefined, bridge.isLoggedIn);
      if (id !== bridge.liveBookingId) return;
      if (veDaSanSang(p, id)) {
        bridge.completeLivePaymentSuccess(p);
        bridge.refreshLiveShowtimes();
      } else if (['Hết hạn', 'Đã hủy'].includes(p.trangThaiPhieu)) {
        bridge.clearBooking();
        bridge.openHome();
        bridge.showToast('PD-' + id + ' · ' + p.trangThaiPhieu + '. Hãy tra cứu hoàn tiền. Không thanh toán thêm.', 7000);
      } else bridge.showToast('Chưa có vé đã xuất. Hãy kiểm tra lại sau, không thanh toán thêm.');
    } catch (err) { if (id === bridge.liveBookingId) bridge.showToast(err.message); }
  };
}

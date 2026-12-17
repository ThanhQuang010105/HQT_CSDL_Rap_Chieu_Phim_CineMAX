import { thePhieu, conGiu } from './phieuDangGiu.js';
import { docMaPhieu } from './maPhieu.js';
import customerFetch from '../api/customerFetch.js';
import { docChiTietPhieuDat, traCuuVeVangLai } from '../api/datVe.js';
import { coTheXemLichSu, ganHuyVe } from './huyVe.js';

export function ganTraCuuVe(bridge) {
  ganHuyVe(bridge);
  const list = document.getElementById('live-issued-bookings');
  const form = document.getElementById('live-guest-ticket');
  const view = member => document.getElementById(member ? 'view-mytickets' : 'view-guest-lookup');
  const search = document.getElementById('mytickets-search');
  let version = 0;
  let timer;
  const guestStatus = form.querySelector('[role="status"]');
  function clearLookup() {
    clearTimeout(timer);
    version++;
    guestStatus.replaceChildren();
  }
  bridge.clearGuestLookup = clearLookup;
  form.addEventListener('input', clearLookup);
  let history = [];
  const active = (member, id) => version === id && Boolean(bridge.isLoggedIn) === member && view(member).classList.contains('active');

  async function openTicket(id, member, status) {
    clearTimeout(timer);
    status.textContent = 'Đang kiểm tra phiếu…';
    const request = ++version;
    try {
      const ticket = member ? await docChiTietPhieuDat(id, undefined, true)
        : await traCuuVeVangLai(id, form.elements.phone.value.trim());
      if (!active(member, request)) return;
      if (!member && ticket.maDatVe === id && conGiu(ticket)) {
        const current = () => active(false, request);
        const refresh = () => current() && openTicket(id, false, status);
        if (ticket.choDoiSoat && bridge.liveBookingId === id) bridge.markReconciling();
        status.replaceChildren(thePhieu(ticket, bridge, refresh, current));
        timer = setTimeout(refresh, ticket.soGiayConLai * 1000 + 250);
        return;
      }
      if (!coTheXemLichSu(ticket, id)) {
        status.textContent = ['Hết hạn', 'Đã hủy'].includes(ticket.trangThaiPhieu)
          ? 'PD-' + id + ' · ' + ticket.trangThaiPhieu + '. Nếu đã trả tiền, hãy tra cứu hoàn tiền.'
          : 'Phiếu chưa có vé đã xuất để xem.';
        return;
      }
      status.replaceChildren();
      if (bridge.liveBookingId === id) bridge.clearBooking();
      if (!member) form.elements.phone.value = '';
      bridge.showIssuedBooking(ticket, member ? 'mytickets' : 'lookup');
    } catch (err) {
      if (active(member, request)) status.textContent = err.message || 'Không đọc được vé.';
    }
  }

  function render() {
    const query = search.value.trim().toLocaleLowerCase('vi').replace(/^dv-/, 'pd-');
    list.replaceChildren();
    for (const row of history) {
      const label = row.tenPhim + ' · HD-' + row.maHoaDon + ' · PD-' + row.maDatVe;
      if (!label.toLocaleLowerCase('vi').includes(query)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-action btn-ghost';
      button.textContent = label;
      const status = document.createElement('p');
      button.onclick = () => openTicket(row.maDatVe, true, status);
      list.append(button, status);
    }
    if (!list.childElementCount) list.textContent = 'Chưa có vé Online phù hợp.';
  }
  search.placeholder = 'Tìm theo phim, mã hóa đơn hoặc mã phiếu';
  for (const id of ['mytickets-category', 'mytickets-status']) document.getElementById(id).closest('label').hidden = true;
  search.addEventListener('input', render);
  bridge.resetIssuedBookings = () => {
    clearLookup();
    history = [];
    form.elements.phone.value = '';
    list.replaceChildren();
    bridge.resetTicketCancellation();
    if (document.getElementById('flow-step-4').classList.contains('active')) bridge.openHome();
  };
  bridge.loadIssuedBookings = async () => {
    bridge.resetIssuedBookings();
    const request = version;
    list.textContent = 'Đang tải vé…';
    try {
      const response = await customerFetch('/api/datve/ve-da-xuat');
      if (!response.ok) throw new Error('Không tải được danh sách vé.');
      const rows = await response.json();
      if (!active(true, request)) return;
      history = rows;
      render();
    } catch (err) {
      if (active(true, request)) list.textContent = err.message;
    }
  };
  form.hidden = false;
  form.nextElementSibling.hidden = true;
  form.elements.booking.value = sessionStorage.getItem('cinemax.lastGuestBooking') || '';
  form.addEventListener('submit', event => {
    event.preventDefault();
    const raw = docMaPhieu(form.elements.booking.value);
    const status = form.querySelector('[role="status"]');
    if (!raw) {
      status.textContent = 'Nhập mã phiếu hợp lệ.';
      return;
    }
    openTicket(Number(raw), false, status);
  });
}

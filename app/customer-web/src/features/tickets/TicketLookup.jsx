import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import customerFetch from '../../api/customerFetch';
import { traCuuVeVangLai } from '../../api/datVe';
import { coTheXemLichSu } from '../refunds/huyVe';
import { useSession } from '../auth/Session';

import { docMaPhieu } from '../../utils/maPhieu';
import { useBooking } from '../booking/BookingState';
import HeldTicket, { isHeld } from '../booking/HeldTicket';
import LateRefunds from '../refunds/LateRefunds';
import TicketHistoryCard from './TicketHistoryCard';
import './ticketHistory.css';
import './guestLookup.css';

export function GuestLookup() {
  const { member } = useSession();
  if (member) return <TicketHistory />;
  return <LookupForm />;
}

function LookupForm() {
  const [held, setHeld] = useState(null);
  const { put, clear } = useBooking();
  const version = useRef(0);
  useEffect(() => () => { version.current++; }, []);
  function reset() {
    version.current++;
    setHeld(null);
    setBusy(false);
    setError('');
  }
  const navigate = useNavigate();
  const [booking, setBooking] = useState(() => {
    try { return sessionStorage.getItem('cinemax.lastGuestBooking') ?? ''; }
    catch { return ''; }
  });
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function lookup(event) {
    event?.preventDefault();
    if (busy) return;
    const id = docMaPhieu(booking);
    if (!id) { setError('Nhập mã phiếu hợp lệ.'); return; }
    const request = ++version.current;
    setHeld(null);
    setBusy(true);
    setError('');
    try {
      const ticket = await traCuuVeVangLai(id, phone.trim());
      if (request !== version.current) return;
      if (ticket.maDatVe !== id) throw new Error('Chi tiết không khớp mã phiếu.');
      if (isHeld(ticket)) {
        put(ticket, null);
        setHeld(ticket);
        return;
      }
      clear(id);
      if (!coTheXemLichSu(ticket, id) && ['Hết hạn', 'Đã hủy'].includes(ticket.trangThaiPhieu)) {
        setError('PD-' + id + ' · ' + ticket.trangThaiPhieu + '. Nếu đã trả tiền, hãy tra cứu hoàn tiền.');
        return;
      }
      if (!coTheXemLichSu(ticket, id)) throw new Error('Phiếu chưa có vé đã xuất để xem.');
      setPhone('');
      navigate('/ve/' + id + '?khach=vang-lai', { state: { back: '/tra-cuu-ve' } });
    } catch (failure) { if (request === version.current) setError(failure.message); }
    finally { if (request === version.current) setBusy(false); }
  }
  return <section id="view-guest-lookup" className="view-panel active guest-lookup-page">
    <header className="guest-lookup-heading"><p>Vé của bạn</p><h1>Tra cứu vé</h1><p>Nhập mã phiếu và số điện thoại đã đặt để xem lại thông tin vé.</p></header>
    <div className="surface guest-lookup-panel">
      <h2 id="guest-lookup-title">Thông tin đặt vé</h2>
      <form id="live-guest-ticket" className="lookup-form" aria-labelledby="guest-lookup-title" onSubmit={lookup} onInput={reset}>
      <label className="field">Mã phiếu đặt vé<input name="booking" placeholder="PD-123" required value={booking} onChange={e => setBooking(e.target.value)} /></label>
      <label className="field">Số điện thoại<input type="tel" name="phone" placeholder="Số điện thoại đã đặt vé" required value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <button className="btn-action btn-primary cinema-cta" disabled={busy}>{busy ? 'Đang tra cứu…' : 'Xem vé của phiên này'}</button>
      <p role="status" className="field-error">{error}</p>
    </form>
    {held && <HeldTicket row={held} owner={null} reload={() => lookup()} />}</div>
    <LateRefunds />
  </section>;
}

export function TicketHistory() {
  const { member } = useSession();
  const [results, setResults] = useState(null);
  const history = results?.owner === member?.maKhachHang ? results?.rows : null;
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!member) return;
    const abort = new AbortController();
    async function load() {
      try {
        const response = await customerFetch('/api/datve/ve-da-xuat', { signal: abort.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Không tải được danh sách vé.');
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Danh sách vé không hợp lệ.');
        if (!abort.signal.aborted) setResults({ owner: member.maKhachHang, rows });
      } catch (failure) { if (!abort.signal.aborted) setError(failure.message); }
    }
    load();
    return () => abort.abort();
  }, [member, retry]);
  const text = search.trim().toLocaleLowerCase('vi').replace(/^dv-/, 'pd-');
  const matching = (history ?? []).filter(row => [row.tenPhim, 'PD-' + row.maDatVe, 'HD-' + row.maHoaDon]
    .join(' ').toLocaleLowerCase('vi').includes(text));
  return <section id="view-mytickets" className="view-panel active history-page">
    <h1>Vé của tôi</h1>
    <p className="history-description">Xem lại vé đã mua và thông tin giao dịch của bạn.</p>
    {member === undefined ? <p role="status">Đang kiểm tra phiên…</p>
      : !member ? <p>Đăng nhập tài khoản để xem vé đã mua. <Link to="/tra-cuu-ve">Tra cứu vé vãng lai</Link></p>
      : <><div className="history-toolbar"><label className="field">Tìm vé<span className="history-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
          <input id="mytickets-search" type="search" value={search}
            placeholder="Tìm theo phim, mã hóa đơn hoặc mã phiếu" onChange={e => setSearch(e.target.value)} /></span></label>
          {history && !error && <span className="history-results-count" role="status">{search.trim() ? matching.length + ' / ' + history.length : history.length} phiếu</span>}
        </div>
        {error ? <p role="alert" className="history-error">{error} <button className="btn-action btn-ghost" onClick={() => { setError(''); setRetry(n => n + 1); }}>Thử lại</button></p>
          : !history ? <div className="history-loading" role="status" aria-label="Đang tải vé" aria-busy="true"><span /><span /><span /><span className="sr-only">Đang tải vé…</span></div>
          : <div id="live-issued-bookings">
            {!matching.length ? <div className="history-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5zM15 5v14" /></svg>
              <h2>{history.length ? 'Không tìm thấy vé phù hợp' : 'Bạn chưa có vé nào'}</h2>
              <p>{history.length ? 'Thử tìm bằng tên phim, mã hóa đơn hoặc mã phiếu khác.' : 'Khám phá phim và chọn suất chiếu để bắt đầu.'}</p>
              {history.length ? <button className="btn-action btn-ghost" onClick={() => setSearch('')}>Xóa tìm kiếm</button>
                : <Link className="btn-action btn-primary cinema-cta" to="/">Khám phá phim</Link>}
            </div> : matching.map(row => <TicketHistoryCard key={row.maDatVe} row={row} />)}
          </div>}
      </>}
    {member && <LateRefunds key={member.maKhachHang} member />}
  </section>;
}

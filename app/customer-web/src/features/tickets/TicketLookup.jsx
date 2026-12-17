import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import customerFetch from '../../api/customerFetch';
import { traCuuVeVangLai } from '../../api/datVe';
import { coTheXemLichSu } from '../refunds/huyVe';
import { useSession } from '../auth/Session';

export function GuestLookup() {
  const navigate = useNavigate();
  const [booking, setBooking] = useState(() => {
    try { return sessionStorage.getItem('cinemax.lastGuestBooking') ?? ''; }
    catch { return ''; }
  });
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function lookup(event) {
    event.preventDefault();
    if (busy) return;
    const raw = booking.trim().replace(/^(PD|DV)-/i, '');
    const id = Number(raw);
    if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(id)) { setError('Nhập mã phiếu hợp lệ.'); return; }
    setBusy(true);
    setError('');
    try {
      const ticket = await traCuuVeVangLai(id, phone.trim());
      if (!coTheXemLichSu(ticket, id)) throw new Error('Phiếu chưa có vé đã xuất để xem.');
      setPhone('');
      navigate('/ve/' + id + '?khach=vang-lai', { state: { back: '/tra-cuu-ve' } });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <section id="view-guest-lookup" className="view-panel active">
    <h1>Tra cứu vé</h1>
    <div className="surface"><form id="live-guest-ticket" className="lookup-form" onSubmit={lookup}>
      <label className="field">Mã phiếu đặt vé<input name="booking" placeholder="PD-123" required value={booking} onChange={e => setBooking(e.target.value)} /></label>
      <label className="field">Số điện thoại<input type="tel" name="phone" required value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <button className="btn-action btn-primary" disabled={busy}>{busy ? 'Đang tra cứu…' : 'Xem vé của phiên này'}</button>
      <p role="status" className="field-error">{error}</p>
    </form></div>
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
  return <section id="view-mytickets" className="view-panel active">
    <h1>Vé của tôi</h1>
    {member === undefined ? <p role="status">Đang kiểm tra phiên…</p>
      : !member ? <p>Đăng nhập tài khoản để xem vé đã mua. <Link to="/tra-cuu-ve">Tra cứu vé vãng lai</Link></p>
      : <div className="surface"><label className="field">Tìm vé<input id="mytickets-search" type="search" value={search}
        placeholder="Tìm theo phim, mã hóa đơn hoặc mã phiếu" onChange={e => setSearch(e.target.value)} /></label>
        {error ? <p role="alert">{error} <button className="btn-action btn-ghost" onClick={() => { setError(''); setRetry(n => n + 1); }}>Thử lại</button></p>
          : !history ? <p role="status">Đang tải vé…</p>
          : <div id="live-issued-bookings" className="product-list">
            {!matching.length ? <p>Chưa có vé Online phù hợp.</p> : matching.map(row =>
              <Link key={row.maDatVe} className="btn-action btn-ghost" to={'/ve/' + row.maDatVe} state={{ back: '/ve-cua-toi' }}>
                {row.tenPhim} · HD-{row.maHoaDon} · PD-{row.maDatVe}
              </Link>)}
          </div>}
      </div>}
  </section>;
}


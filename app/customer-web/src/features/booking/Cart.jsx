import React, { useEffect, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Dialog from '../../components/ui/Dialog';
import CartTicket from './CartTicket';
import { useBooking, useRemaining } from './BookingState';

import { useSession } from '../auth/Session';
import { goiKhach } from '../../api/khach';
import { docChiTietPhieuDat } from '../../api/datVe';
import HeldTicket, { isHeld } from './HeldTicket';

export default function Cart() {
  const { member } = useSession();
  if (member === undefined) return <p role="status">Đang tải giỏ hàng…</p>;
  return member ? <MemberCart key={member.maKhachHang} owner={member.maKhachHang} /> : <GuestCart />;
}

function MemberCart({ owner }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [revision, revise] = useState(0);
  const { booking, clear, put } = useBooking();
  const reload = useCallback(() => { setError(''); setRows(null); revise(n => n+1); }, []);
  useEffect(() => {
    const request = new AbortController();
    async function load() {
      const ids = await goiKhach('datve/phieu/dang-giu');
      if (request.signal.aborted) return;
      const held = await Promise.all(ids.map(async id => {
        const detail = await docChiTietPhieuDat(id, request.signal, true);
        if (detail?.maDatVe !== id) throw new Error('Chi tiết không khớp mã phiếu.');
        return detail;
      }));
      if (!request.signal.aborted) setRows(held.filter(isHeld));
    }
    load().catch(e => { if (!request.signal.aborted) setError(e.message); });
    return () => request.abort();
  }, [revision]);
  useEffect(() => {
    if (!rows || !booking) return;
    const current = rows.find(r => r.maDatVe === booking.phieu.maDatVe);
    if (!current) clear(booking.phieu.maDatVe);
    else if (current.choDoiSoat !== booking.phieu.choDoiSoat) put(current, owner);
  }, [rows, booking, owner, clear, put]);
  return <section className="view-panel active cart-page"><h1>Giỏ hàng</h1>
    <p className="cart-description">{rows?.length ? rows.length + ' phiếu đang giữ chỗ. Hoàn tất thanh toán trước khi hết hạn.' : 'Các vé và bắp nước đang được giữ cho bạn.'}</p>
    {error ? <p role="alert">{error} <button className="btn-action btn-ghost" onClick={reload}>Thử lại</button></p>
      : !rows ? <p role="status">Đang tải giỏ hàng…</p>
      : !rows.length ? <div className="cart-empty"><p>Giỏ hàng đang trống.</p><Link className="btn-action btn-primary cinema-cta" to="/">Chọn suất chiếu</Link></div>
      : <div id="other-holds" className="held-list">{rows.map(row => <HeldTicket key={row.maDatVe} row={row} owner={owner} reload={reload} presentation="cart" />)}</div>}
  </section>;
}

function GuestCart() {
  const { booking, restoring, restoreError, cancel, runExclusive } = useBooking();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remaining = useRemaining(booking?.deadline);
  async function confirm() {
    setBusy(true);
    setError('');
    try { await runExclusive(() => cancel(booking)); setAsk(false); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <section className="view-panel active cart-page">
    <h1>Giỏ hàng</h1>
    <p className="cart-description">Các vé và bắp nước đang được giữ cho bạn.</p>
    {restoring ? <p role="status">Đang tải giỏ hàng…</p> : restoreError ? <p role="alert">{restoreError}</p>
      : booking?.phieu.choDoiSoat ? <CartTicket row={booking.phieu}><div className="cart-actions"><Link className="btn-action cinema-cta cart-secondary" to={'/thanh-toan/' + booking.phieu.maDatVe}>Cổng đã thu tiền. Kiểm tra trạng thái</Link></div></CartTicket>
      : booking && remaining > 0 ? <CartTicket row={booking.phieu} remaining={remaining}>
        <div className="cart-actions"><Link className="btn-action btn-primary cinema-cta" to={'/bap-nuoc-kem/' + booking.phieu.maDatVe}>Tiếp tục đặt vé</Link>
        <button className="btn-action cart-cancel" onClick={() => setAsk(true)}>Hủy phiếu giữ chỗ</button></div>
      </CartTicket> : <div className="cart-empty"><p>{booking ? 'Phiếu đã hết thời gian giữ ghế.' : 'Giỏ hàng đang trống.'}</p>
        <Link className="btn-action btn-primary cinema-cta" to="/">Chọn suất chiếu</Link></div>}
    {ask && booking && <Dialog title="Hủy phiếu giữ chỗ?" onClose={() => { if (!busy) setAsk(false); }}>
      <p>Ghế và bắp nước đã giữ cho phiếu này sẽ được trả lại.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="btn-action btn-ghost" disabled={busy} onClick={() => setAsk(false)}>Quay lại</button>
        <button className="btn-action btn-primary" disabled={busy} onClick={confirm}>Xác nhận hủy phiếu</button></div>
    </Dialog>}
  </section>;
}

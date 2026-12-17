import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Dialog from '../../components/ui/Dialog';
import BookingSummary from './BookingSummary';
import { useBooking, useRemaining } from './BookingState';

export default function Cart() {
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
  return <section className="view-panel active">
    <h1>Giỏ hàng</h1>
    {restoring ? <p role="status">Đang tải giỏ hàng…</p> : restoreError ? <p role="alert">{restoreError}</p>
      : booking && remaining > 0 ? <BookingSummary phieu={booking.phieu} remaining={remaining}>
        <Link className="btn-action btn-primary" to={'/bap-nuoc-kem/' + booking.phieu.maDatVe}>Tiếp tục đặt vé</Link>
        <button className="btn-action btn-ghost" onClick={() => setAsk(true)}>Hủy phiếu giữ chỗ</button>
      </BookingSummary> : <div className="surface"><p>{booking ? 'Phiếu đã hết thời gian giữ ghế.' : 'Giỏ hàng đang trống.'}</p>
        <Link className="btn-action btn-ghost" to="/">Chọn suất chiếu</Link></div>}
    {ask && booking && <Dialog title="Hủy phiếu giữ chỗ?" onClose={() => { if (!busy) setAsk(false); }}>
      <p>Ghế và bắp nước đã giữ cho phiếu này sẽ được trả lại.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="btn-action btn-ghost" disabled={busy} onClick={() => setAsk(false)}>Quay lại</button>
        <button className="btn-action btn-primary" disabled={busy} onClick={confirm}>Xác nhận hủy phiếu</button></div>
    </Dialog>}
  </section>;
}


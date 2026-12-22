import '../booking/bookingWorkflow.css';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { taoDieuPhoiDichVuKemVe } from './dichVuKemVeController';
import { taoKhoaMucDichVu } from '../../utils/datVeHelpers';
import { useBooking, useRemaining } from '../booking/BookingState';
import BookingSummary, { HoldClock } from '../booking/BookingSummary';
import ConcessionMenu from './ConcessionMenu';
import BookingDock from '../booking/BookingDock';

export default function AddConcessions({ booking, show, embedded = false, onReselect, selectionReady = true, seatBusy = false }) {
  const phieu = booking?.phieu ?? show;
  const owner = booking?.owner ?? null;
  const deadline = booking?.deadline;
  const { active, put, getSnackDraft, setSnackDraft } = useBooking();
  const navigate = useNavigate();
  const remain = useRemaining(deadline);
  const [error, setError] = useState('');
  const [state, setState] = useState({ menu: [], quantities: new Map(), loading: true });
  const source = useRef(null);
  const [coordinator] = useState(() => taoDieuPhoiDichVuKemVe(() => source.current));
  const id = phieu.maDatVe;
  const showId = phieu.maSuatChieu;
  const committed = phieu.donDichVu;
  useEffect(() => {
    source.current = {
      liveBookingId: id,
      liveShowtimeId: showId,
      isLoggedIn: owner !== null,
      onMenuChange(next) { setState(next); if (id) setSnackDraft(id, next.quantities); },
      showToast: setError,
    };
    coordinator.setDraft(id ? getSnackDraft(id) : new Map());
    coordinator.syncCommittedSnacks({ maDatVe: id, maHoaDon: phieu.maHoaDon, donDichVu: committed });
    coordinator.loadLiveBookingMenu(showId);
    return () => { coordinator.resetLiveSnacks(); source.current = null; };
  }, [committed, coordinator, getSnackDraft, id, owner, phieu.maHoaDon, setSnackDraft, showId]);

  function next() {
    if (!source.current || !active(id, owner)) return;
    setError('');
    source.current.proceedLiveToStep = () => navigate('/thanh-toan/' + id);
    source.current.completeLiveSnacksCommit = fresh => {
      if (put(fresh, owner)) navigate('/thanh-toan/' + id);
    };
    coordinator.handleLiveCommitSnacks();
  }
  const total = state.committed?.tongTien ?? state.menu.reduce((sum, item) =>
    sum + item.donGia * (state.quantities.get(taoKhoaMucDichVu(item)) ?? 0), 0);
  return <section id="flow-step-2" className={'view-panel active booking-concessions' + (embedded ? ' is-embedded' : '')}>
    <h2>Chọn bắp nước</h2>
    <p className="booking-concession-intro">Nhận tại quầy của {state.cinema || phieu.tenCumRap || 'rạp'}. Ưu đãi thẻ áp dụng cho vé.</p>
    {error && <p role="alert" className="field-error">{error} <button className="btn-action btn-ghost" onClick={() => { setError(''); coordinator.loadLiveBookingMenu(showId); }}>Tải lại danh mục</button></p>}
    {!embedded && <div className="booking-session-countdown"><HoldClock remaining={remain} /></div>}
    {id && !remain && <p role="alert" className="field-error">Phiếu đã hết thời gian giữ ghế. Vui lòng chọn lại suất chiếu.</p>}
    {!id && <p className="booking-ticket-note">Chọn ghế phía trên để thêm bắp nước vào đơn.</p>}
    <ConcessionMenu state={state} remaining={remain} onQuantity={coordinator.changeQuantity} />
      {embedded ? <BookingDock phieu={phieu} remaining={remain}
        total={(phieu.tongThanhToan ?? 0) - (phieu.donDichVu?.tongTien ?? 0) + total}
        snacks={state.committed ? state.committed.lines.map(item => item.quantity + ' ' + item.name).join(' | ')
          : state.menu.filter(item => state.quantities.get(taoKhoaMucDichVu(item))).map(item => state.quantities.get(taoKhoaMucDichVu(item)) + ' ' + item.ten).join(' | ')}
        disabled={!id || !selectionReady || seatBusy || state.loading || state.submitting || !remain}
        submitting={state.submitting} onSubmit={next} />
      : <BookingSummary phieu={phieu} remaining={remain} snackTotal={total}>
        <button id="step2-continue" className="btn-action btn-primary" disabled={state.loading || state.submitting || !remain} onClick={next}>
          {state.submitting ? 'Đang kiểm tra tồn kho…' : 'Tiếp tục'}
        </button>
        {onReselect ? <button className="btn-action btn-ghost" disabled={state.submitting} onClick={onReselect}>Chọn lại ghế</button>
          : <Link className="btn-action btn-ghost" to={'/dat-ve/' + showId}>← Quay lại chọn ghế</Link>}
      </BookingSummary>}
  </section>;
}

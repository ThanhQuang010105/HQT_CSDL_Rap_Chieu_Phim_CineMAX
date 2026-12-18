import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Dialog from '../../components/ui/Dialog';
import { dinhDangNgayGio, dinhDangTien } from '../../utils/datVeHelpers';
import { docChiTietPhieuDat } from '../../api/datVe';
import { useToast } from '../../components/ui/Toast';
import { useCatalog } from '../movies/Catalog';
import { reconcilingMessage } from '../booking/HeldTicket';
import { coTheXemLichSu } from '../refunds/huyVe';
import { taoDieuPhoiThanhToan, veDaSanSang } from './thanhToanController';
import { useSession } from '../auth/Session';
import { Detail, HoldClock } from '../booking/BookingSummary';
import { useBooking, useRemaining } from '../booking/BookingState';
import GuestContact from './GuestContact';
import CheckoutProgress from './CheckoutProgress';

const methods = { momo: 'Ví MoMo', vnpay: 'VNPAY-QR', card: 'Thẻ Visa / Mastercard', counter: 'Thanh toán tại quầy vé' };

function PaymentMethodIcon({ method }) {
  if (method === 'momo') return <span className="payment-method-momo" aria-hidden="true">mo<br />mo</span>;
  return <svg className="payment-method-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {method === 'vnpay' ? <><path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6" /><path d="M7 7h3v3H7zm7 0h3v3h-3zM7 14h3v3H7zm7 0h3v3h-3z" /></>
      : method === 'counter' ? <><path d="M3 10h18v11H3zM2 10l3-7h14l3 7M8 14h8v7" /><path d="M7 3v7m5-7v7m5-7v7" /></>
      : <><rect x="2" y="4" width="20" height="16" rx="3" /><path d="M2 9h20M6 15h4" /></>}
  </svg>;
}

function initialAttempt(id) {
  try {
    const entry = JSON.parse(sessionStorage.getItem('cinemax.payment.' + id));
    return entry && Object.hasOwn(methods, entry.method) ? entry : null;
  } catch { return null; }
}

export default function Checkout({ booking }) {
  const { phieu, owner, deadline } = booking;
  const { member } = useSession();
  const { active, clear, cancel, put, runExclusive } = useBooking();
  const { refresh, rows } = useCatalog();
  const notify = useToast();
  const reconciling = phieu.choDoiSoat === true;
  const check = useRef(null);
  const id = phieu.maDatVe;
  const navigate = useNavigate();
  const remain = useRemaining(deadline);
  const [attempt, setAttempt] = useState(() => initialAttempt(id));
  const [method, setMethod] = useState(attempt?.method ?? 'momo');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const submitting = useRef(false);
  const source = useRef(null);
  const select = useRef(null);
  const [payment] = useState(() => taoDieuPhoiThanhToan(() => source.current));
  const allowed = Boolean(remain && !reconciling && !busy && phieu.trangThaiPhieu === 'Đang giữ chỗ');
  const contactReady = Boolean(member || (!editing && phieu.maKhachHang > 0 && phieu.tenKhachHang && phieu.dienThoai));
  const ready = allowed && contactReady;
  const show = rows?.find(row => row.maSuatChieu === phieu.maSuatChieu);
  const seatTypes = [...new Set((phieu.danhSachVe ?? []).map(ticket => ticket.loaiGhe).filter(Boolean))];

  useEffect(() => () => { payment.resetLivePayment(); source.current = null; check.current?.abort(); }, [payment]);

  async function choose() {
    if (!ready || submitting.current || attempt?.method === 'counter' || !active(id, owner)) return;
    const next = attempt ?? { method, requestId: method === 'counter' ? null : crypto.randomUUID() };
    try { sessionStorage.setItem('cinemax.payment.' + id, JSON.stringify(next)); } catch { /* Retained in this checkout. */ }
    setAttempt(next);
    if (next.method === 'counter') return;
    submitting.current = true;
    try { await pay(next); }
    finally { submitting.current = false; }
  }

  function forget() {
    clear(id);
    try { sessionStorage.removeItem('cinemax.payment.' + id); } catch { /* No persisted attempt. */ }
  }

  function showTicket(confirmed) {
    forget();
    refresh();
    navigate('/ve/' + id, { replace: true, state: { back: '/' } });
    if (veDaSanSang(confirmed, id)) notify('Thanh toán thành công. Vé của bạn đã được xác nhận.', { tone: 'success' });
  }

  async function checkReceipt() {
    if (busy) return;
    const request = new AbortController();
    check.current = request;
    setBusy(true);
    setError('');
    try {
      const row = await docChiTietPhieuDat(id, request.signal, owner !== null);
      if (request.signal.aborted) return;
      if (coTheXemLichSu(row, id)) { showTicket(row); return; }
      if (row.maDatVe !== id) throw new Error('Chi tiết không khớp mã phiếu.');
      if (['Hết hạn', 'Đã hủy'].includes(row.trangThaiPhieu)) {
        forget();
        refresh();
        notify('Phiếu ' + row.trangThaiPhieu.toLowerCase() + '. Hãy kiểm tra lịch sử hoàn tiền.');
        navigate(member ? '/ve-cua-toi' : '/tra-cuu-ve', { replace: true });
        return;
      }
      setError('Chưa có vé đã xuất. Vui lòng kiểm tra lại sau.');
    } catch (failure) { if (!request.signal.aborted) setError(failure.message); }
    finally { if (!request.signal.aborted) setBusy(false); }
  }

  async function pay(nextAttempt) {
    if (!nextAttempt?.requestId || !allowed || !active(id, owner)) return;
    setError('');
    source.current = {
      liveBookingId: id,
      isLoggedIn: owner !== null,
      setLivePaymentBusy: setBusy,
      showLivePaymentError: setError,
      completeLivePaymentSuccess: showTicket,
      reconciling,
      markReconciling: () => put({ ...phieu, choDoiSoat: true }, owner),
      clearBooking: forget,
      openHome: () => navigate(member ? '/ve-cua-toi' : '/tra-cuu-ve', { replace: true }),
      refreshLiveShowtimes: refresh,
      showToast: notify,
    };
    await runExclusive(() => payment.handleLivePaymentResolve(nextAttempt.method, nextAttempt.requestId));
  }

  async function cancelOrder() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await runExclusive(async () => {
        if (!await cancel(booking)) return;
        refresh();
        try { sessionStorage.removeItem('cinemax.payment.' + id); } catch { /* No persisted attempt. */ }
        navigate('/', { replace: true });
      });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); setCancelOpen(false); }
  }

  return <section className="view-panel active checkout-page" id="flow-step-3">
    <h1>Trang thanh toán</h1>
    <CheckoutProgress step={contactReady || attempt ? 2 : 1} />
    <div className="checkout-workspace">
      <div className="checkout-contact">
        {!remain && !reconciling && <><p className="field-error" role="alert">Đã đến hạn giữ chỗ.</p>
          <Link id="checkout-reselect" className="btn-action btn-ghost" to={'/dat-ve/' + phieu.maSuatChieu}>Chọn lại ghế</Link></>}
        {member ? <div id="member-contact-box"><h2>Thông tin nhận vé</h2><p>{[member.hoTen, member.dienThoai].filter(Boolean).join(' · ')}</p></div>
          : <GuestContact booking={booking} editable={allowed && !attempt} editing={editing} setEditing={setEditing}
            onSaved={() => requestAnimationFrame(() => select.current?.focus())} />}
      <div className="checkout-payment" hidden={!ready && !attempt && !reconciling && remain > 0}>
        <h2 className="sr-only">Thanh toán</h2>
        <p id="payment-status" className={'payment-status' + (!attempt && !reconciling && remain ? ' sr-only' : '')} role="status">{reconciling ? reconcilingMessage : !remain ? 'Đã đến hạn giữ chỗ' : attempt ? (attempt.method === 'counter' ? 'Chờ thanh toán tại quầy vé' : 'Chờ xác nhận thanh toán') : 'Đang giữ chỗ · Hóa đơn Chờ thanh toán'}</p>
        <fieldset id="booking-payment" className="payment-methods" disabled={!ready || Boolean(attempt)}>
          <legend className="sr-only">Chọn phương thức thanh toán</legend>
          {Object.entries(methods).map(([key, title], index) => <label className="payment-method" key={key}>
            <input type="radio" name="payment-method" value={key} checked={method === key}
              ref={index === 0 ? select : undefined} onChange={() => setMethod(key)} />
            <PaymentMethodIcon method={key} />
            <span>{key === 'counter' ? title : 'Thanh toán qua ' + title}</span>
            <span className="payment-method-check" aria-hidden="true" />
          </label>)}
        </fieldset>
        {phieu.tongGiam > 0 && <div className="checkout-applied-offer"><span>Ưu đãi đã áp dụng</span><strong>{phieu.tenLoaiThe || 'Thẻ ưu đãi'} · Giảm {dinhDangTien(phieu.tongGiam)}</strong></div>}
        {(reconciling || attempt) && <button id="check-receipt" className="btn-action btn-ghost" disabled={busy} onClick={checkReceipt}>Kiểm tra trạng thái</button>}
        {!reconciling && attempt?.method === 'counter' && remain > 0 && <section id="payment-counter-panel" className="payment-demo-panel">
          <h3>Giữ chỗ để trả tại quầy vé</h3>
          <Detail label="Mã hóa đơn" id="payment-hold-invoice">HD-{phieu.maHoaDon}</Detail>
          <Detail label="Mã phiếu đặt vé" id="payment-hold-code">PD-{id}</Detail>
          <Detail label="Rạp">{phieu.tenCumRap}</Detail>
          <Detail label="Số tiền">{dinhDangTien(phieu.tongThanhToan)}</Detail>
        </section>}
      </div>
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="checkout-payment-actions">
        {!reconciling && !attempt && remain > 0 && <Link id="payment-back" className="btn-action cinema-cta checkout-back" to={'/bap-nuoc-kem/' + id}>{ready ? 'Quay lại' : 'Quay lại chọn bắp nước'}</Link>}
        <button id="booking-submit" className="btn-action btn-primary cinema-cta" disabled={!ready} hidden={!contactReady || !remain || reconciling || attempt?.method === 'counter'} onClick={choose}>
          {busy ? 'Đang thanh toán…' : method === 'counter' ? 'Xác nhận trả tại quầy' : attempt ? 'Thử lại thanh toán' : 'Thanh toán'}
        </button>
      </div>
      {!reconciling && remain > 0 && <button id="payment-cancel-btn" className="checkout-cancel" disabled={busy} onClick={() => setCancelOpen(true)}>Hủy phiếu đặt vé</button>}
      </div>
      <aside className="checkout-ticket" aria-label="Tóm tắt đặt vé">
        <div className="checkout-ticket-heading"><h2>{phieu.tenPhim}</h2><HoldClock id="countdown" remaining={remain} /></div>
        {show?.gioiHanTuoi > 0 && <p className="checkout-age-note">Phim dành cho khán giả từ đủ {show.gioiHanTuoi} tuổi trở lên ({show.gioiHanTuoi}+)</p>}
        <p className="checkout-cinema">{phieu.tenCumRap}</p>
        {show?.diaChiCumRap && <p className="checkout-cinema-address">{show.diaChiCumRap}</p>}
        <div className="checkout-ticket-facts">
          <div className="checkout-showtime"><span>Thời gian</span><strong>{dinhDangNgayGio(phieu.thoiGianBatDau)}</strong></div>
          <div><span>Phòng chiếu</span><strong>{phieu.tenPhong}</strong></div>
          <div><span>Số vé</span><strong>{phieu.danhSachVe?.length ?? 0}</strong></div>
          <div><span>Loại vé</span><strong>{phieu.tenLoaiThe || 'Vé tiêu chuẩn'}</strong></div>
          <div><span>Loại ghế</span><strong>{seatTypes.join(', ') || '—'}</strong></div>
          <div className="checkout-seats"><span>Số ghế</span><strong>{phieu.danhSachVe?.map(ve => ve.maGheHienThi).join(', ') || '—'}</strong></div>
          <div className="checkout-food"><span>Bắp nước</span><strong>{phieu.donDichVu?.danhSachMon?.map(mon => mon.soLuong + ' ' + mon.tenMon).join(', ') || 'Không chọn'}</strong></div>
        </div>
        <div className="checkout-ticket-prices">
          <Detail label={<span id="step3-total-label">{reconciling ? 'Cổng đã thu' : 'Số tiền cần thanh toán'}</span>} total>{dinhDangTien(phieu.tongThanhToan)}</Detail>
        </div>
        <span className="sr-only" id="step3-invoice">HD-{phieu.maHoaDon}</span>
      </aside>
    </div>
    {cancelOpen && !reconciling && <Dialog title="Hủy phiếu đang giữ?" onClose={() => { if (!busy) setCancelOpen(false); }}>
      <p>Hệ thống sẽ trả ghế và các món đang giữ.</p><div className="dialog-actions">
        <button className="btn-action btn-ghost" disabled={busy} onClick={() => setCancelOpen(false)}>Quay lại</button>
        <button className="btn-action btn-primary" disabled={busy} onClick={() => cancelOrder()}>Xác nhận hủy phiếu</button>
      </div>
    </Dialog>}
  </section>;
}

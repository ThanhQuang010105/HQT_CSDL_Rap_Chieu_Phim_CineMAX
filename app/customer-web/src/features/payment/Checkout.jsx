import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Dialog from '../../components/ui/Dialog';
import { dinhDangNgayGio, dinhDangTien } from '../../utils/datVeHelpers';
import { docChiTietPhieuDat } from '../../api/datVe';
import { useToast } from '../../components/ui/Toast';
import { useCatalog } from '../movies/Catalog';
import { reconcilingMessage } from '../booking/HeldTicket';
import { coTheXemLichSu } from '../refunds/huyVe';
import { taoDieuPhoiThanhToan } from './thanhToanController';
import { useSession } from '../auth/Session';
import { Detail, HoldClock } from '../booking/BookingSummary';
import { useBooking, useRemaining } from '../booking/BookingState';
import GuestContact from './GuestContact';

const methods = { momo: 'Ví MoMo', vnpay: 'VNPAY-QR', card: 'Thẻ Visa / Mastercard', counter: 'Thanh toán tại quầy vé' };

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
  const { refresh } = useCatalog();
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
  const [canSimulateExpiry, setCanSimulateExpiry] = useState(false);
  const source = useRef(null);
  const select = useRef(null);
  const [payment] = useState(() => taoDieuPhoiThanhToan(() => source.current));
  const allowed = Boolean(remain && !reconciling && !busy && phieu.trangThaiPhieu === 'Đang giữ chỗ');
  const ready = allowed && Boolean(member || (!editing && phieu.maKhachHang > 0 && phieu.tenKhachHang && phieu.dienThoai));
  const food = phieu.donDichVu?.tongTien ?? 0;

  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/datve/ping', { signal: abort.signal }).then(res => res.ok && res.json())
      .then(info => { if (!abort.signal.aborted) setCanSimulateExpiry(info?.moPhongHetHan === true); }).catch(() => {});
    return () => abort.abort();
  }, []);
  useEffect(() => () => { payment.resetLivePayment(); source.current = null; check.current?.abort(); }, [payment]);

  function choose() {
    if (!ready || attempt || !active(id, owner)) return;
    const next = { method, requestId: method === 'counter' ? null : crypto.randomUUID() };
    try { sessionStorage.setItem('cinemax.payment.' + id, JSON.stringify(next)); } catch { /* Retained in this checkout. */ }
    setAttempt(next);
  }

  function forget() {
    clear(id);
    try { sessionStorage.removeItem('cinemax.payment.' + id); } catch { /* No persisted attempt. */ }
  }

  function showTicket() {
    forget();
    refresh();
    navigate('/ve/' + id, { replace: true, state: { back: '/' } });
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
      if (coTheXemLichSu(row, id)) { showTicket(); return; }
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

  async function pay() {
    if (!attempt?.requestId || !allowed || !active(id, owner)) return;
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
    await runExclusive(() => payment.handleLivePaymentResolve(attempt.method, attempt.requestId));
  }

  async function cancelOrder(demo = false) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await runExclusive(async () => {
        if (!await cancel(booking, demo)) return;
        refresh();
        try { sessionStorage.removeItem('cinemax.payment.' + id); } catch { /* No persisted attempt. */ }
        navigate('/', { replace: true });
      });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); setCancelOpen(false); }
  }

  return <section className="view-panel active" id="flow-step-3">
    <h1>Thanh toán</h1><div className="split">
      <div className="surface">
        <h2>Xác nhận đơn đặt vé</h2>
        <HoldClock id="countdown" remaining={remain} />
        {!remain && !reconciling && <><p className="field-error" role="alert">Đã đến hạn giữ chỗ.</p>
          <Link id="checkout-reselect" className="btn-action btn-ghost" to={'/dat-ve/' + phieu.maSuatChieu}>Chọn lại ghế</Link></>}
        {member ? <div id="member-contact-box"><h2>Thông tin nhận vé</h2><p>{[member.hoTen, member.dienThoai].filter(Boolean).join(' · ')}</p></div>
          : <GuestContact booking={booking} editable={allowed && !attempt} editing={editing} setEditing={setEditing}
            onSaved={() => requestAnimationFrame(() => select.current?.focus())} />}
        <div className="checkout-details">
          <Detail label="Mã hóa đơn (Chờ thanh toán)" id="step3-invoice">HD-{phieu.maHoaDon}</Detail>
          <Detail label="Phiếu đặt vé">PD-{id}</Detail>
          <Detail label="Suất chiếu">{[phieu.tenPhim, dinhDangNgayGio(phieu.thoiGianBatDau), phieu.tenPhong].filter(Boolean).join(' · ')}</Detail>
          <Detail label="Ghế & giá từng vé">{phieu.danhSachVe?.map(ve => ve.maGheHienThi + ' · ' + dinhDangTien(ve.tienThucTra ?? ve.giaVeApDung)).join(', ')}</Detail>
          <Detail label="Bắp nước kèm">{phieu.donDichVu?.danhSachMon?.map(mon => mon.tenMon + ' × ' + mon.soLuong).join(', ') || 'Không chọn'}</Detail>
        </div>
      </div>
      <aside className="summary-card">
        <h2>Thanh toán</h2>
        <p id="payment-status" className="payment-status" role="status">{reconciling ? reconcilingMessage : !remain ? 'Đã đến hạn giữ chỗ' : attempt ? (attempt.method === 'counter' ? 'Chờ thanh toán tại quầy vé' : 'Chờ xác nhận thanh toán') : 'Đang giữ chỗ · Hóa đơn Chờ thanh toán'}</p>
        <Detail label="Giá gốc vé">{dinhDangTien(phieu.tongTienGoc)}</Detail>
        {phieu.tongGiam > 0 && <Detail label="Giảm thẻ ưu đãi">{dinhDangTien(phieu.tongGiam)}</Detail>}
        <Detail label="Tiền thực trả vé">{dinhDangTien(phieu.tongThanhToan - food)}</Detail>
        <Detail label="Bắp nước">{dinhDangTien(food)}</Detail>
        <Detail label={<span id="step3-total-label">{reconciling ? 'Cổng đã thu' : 'Tổng phải thu'}</span>} total>{dinhDangTien(phieu.tongThanhToan)}</Detail>
        <label className="field">Phương thức
          <select id="booking-payment" ref={select} disabled={!ready || Boolean(attempt)} value={method} onChange={e => setMethod(e.target.value)}>
            {Object.entries(methods).map(([key, title]) => <option value={key} key={key}>{title}</option>)}
          </select>
        </label>
        <button id="booking-submit" className="btn-action btn-primary" disabled={!ready} hidden={!remain || reconciling || Boolean(attempt)} onClick={choose}>
          {method === 'counter' ? 'Xác nhận giữ chỗ trả tại quầy' : 'Xác nhận thanh toán'}
        </button>
        {(reconciling || attempt?.method === 'counter') && <button id="check-receipt" className="btn-action btn-ghost" disabled={busy} onClick={checkReceipt}>Kiểm tra trạng thái</button>}
        {!reconciling && attempt && remain > 0 && <section id="payment-demo-panel" className="payment-demo-panel">
          <h3>{attempt.method === 'counter' ? 'Giữ chỗ để trả tại quầy vé' : 'Cổng thanh toán online (' + methods[attempt.method] + ')'}</h3>
          <Detail label="Mã hóa đơn" id="payment-hold-invoice">HD-{phieu.maHoaDon}</Detail>
          <Detail label="Mã phiếu đặt vé" id="payment-hold-code">PD-{id}</Detail>
          <Detail label="Rạp">{phieu.tenCumRap}</Detail>
          <Detail label="Số tiền">{dinhDangTien(phieu.tongThanhToan)}</Detail>
          {attempt.requestId && <button id="payment-demo-confirm" className="btn-action btn-primary" disabled={busy} onClick={pay}>Mô phỏng thanh toán thành công</button>}
          {canSimulateExpiry && <button className="btn-action btn-ghost" disabled={busy} onClick={() => cancelOrder(true)}>Mô phỏng phiếu hết hạn giữ chỗ</button>}
        </section>}
        {error && <p role="alert" className="field-error">{error}</p>}
        {!reconciling && !attempt && remain > 0 && <Link id="payment-back" className="btn-action btn-ghost" to={'/bap-nuoc-kem/' + id}>← Quay lại chọn bắp nước</Link>}
        {!reconciling && remain > 0 && <button id="payment-cancel-btn" className="btn-action btn-ghost" disabled={busy} onClick={() => setCancelOpen(true)}>Hủy phiếu đặt vé</button>}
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

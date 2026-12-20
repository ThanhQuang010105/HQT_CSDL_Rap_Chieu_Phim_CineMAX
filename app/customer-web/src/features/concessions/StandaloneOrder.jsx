import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { goiKhach } from '../../api/khach';
import { dinhDangTien } from '../../utils/datVeHelpers';
import { saveStandalonePaymentAttempt, standalonePaymentAttempt } from './donMonOnline';
import { useSession } from '../auth/Session';
import GuestContact from '../payment/GuestContact';
import PaymentMethods from '../payment/PaymentMethods';
import CheckoutLayout from '../payment/CheckoutLayout';
import { Detail, HoldClock } from '../booking/BookingSummary';

const steps = ['Thông tin khách hàng', 'Thanh toán', 'Thông tin bắp nước'];

const methodKeys = { QR: 'vnpay', 'Ví điện tử': 'momo', 'Thẻ': 'card' };
const apiMethods = { vnpay: 'QR', momo: 'Ví điện tử', card: 'Thẻ' };

function StandaloneOrderScreen({ id, customer }) {
  const { member } = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [editing, setEditing] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState('QR');
  const [attempt, setAttempt] = useState(() => standalonePaymentAttempt(customer, id));
  const [remaining, setRemaining] = useState(0);
  const deadline = useRef(0);
  const live = useRef(true);
  const lock = useRef(false);
  const paymentInput = useRef(null);

  const apply = useCallback(row => {
    if (!row || row.maDonHang !== Number(id)) throw new Error('Đơn nhận được không khớp yêu cầu.');
    deadline.current = Date.now() + Math.max(0, new Date(row.thoiGianHetHan) - new Date(row.thoiGianMayChu));
    setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    setOrder(row);
  }, [id]);
  useEffect(() => {
    live.current = true;
    let cancelled = false;
    goiKhach('datve/mon-rieng/' + id).then(result => { if (!cancelled) apply(result.donHang); })
      .catch(failure => { if (!cancelled) setError(failure.message); });
    const clock = setInterval(() => setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))), 1000);
    return () => { cancelled = true; live.current = false; clearInterval(clock); };
  }, [id, apply]);

  async function action(kind) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      let result;
      if (kind === 'pay') {
        const next = order.maYeuCauThanhToan && order.phuongThucThanhToan
          ? { key: order.maYeuCauThanhToan, method: order.phuongThucThanhToan }
          : attempt ?? { key: crypto.randomUUID(), method };
        setAttempt(next); saveStandalonePaymentAttempt(customer, id, next);
        result = await goiKhach(`datve/mon-rieng/${id}/thanh-toan`, { phuongThuc: next.method, maYeuCau: next.key });
      } else if (kind === 'cancel') result = await goiKhach(`datve/mon-rieng/${id}/huy`, {});
      else result = await goiKhach('datve/mon-rieng/' + id);
      if (live.current) apply(result.donHang);
    } catch (failure) {
      if (live.current) {
        setError(failure.message);
        // Đọc lại trạng thái sau mất phản hồi; chỉ báo thành công khi server xác nhận.
        try {
          const fresh = await goiKhach('datve/mon-rieng/' + id);
          if (live.current) {
            apply(fresh.donHang);
            if (['Đã thanh toán', 'Đã giao'].includes(fresh.donHang?.trangThai)) setError('');
          }
        } catch { /* Giữ lỗi ban đầu và nút kiểm tra lại. */ }
      }
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  async function saveContact(data) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError('');
    try {
      const result = await goiKhach(`datve/mon-rieng/${id}/khach-vang-lai`, {
        hoTenKhachVangLai: data.hoTen, dienThoaiKhachVangLai: data.dienThoai, emailKhachVangLai: data.email,
      }, 'PUT');
      if (!live.current) return false;
      const row = result.donHang;
      if (!(row?.maKhachHang > 0) || row.tenKhachHang !== data.hoTen || row.dienThoai !== data.dienThoai)
        throw new Error('Chưa xác nhận được thông tin nhận món. Vui lòng kiểm tra lại.');
      apply(row);
      return true;
    } finally { lock.current = false; if (live.current) setBusy(false); }
  }
  const paid = ['Đã thanh toán', 'Đã giao'].includes(order?.trangThai);
  const pending = order?.choDoiSoat;
  const payable = order?.trangThai === 'Chờ thanh toán' && remaining > 0 && !pending;
  const contactReady = Boolean(member || (!editing && order?.maKhachHang > 0 && order?.tenKhachHang && order?.dienThoai));
  const receiptView = pathname.startsWith('/bap-nuoc/don/');
  useEffect(() => {
    if (!order || paid === receiptView) return;
    navigate('/bap-nuoc/' + (paid ? 'don/' : 'thanh-toan/') + id, { replace: true });
  }, [order, paid, receiptView, id, navigate]);

  const status = paid ? (order.trangThai === 'Đã giao' ? 'Đã nhận bắp nước' : 'Thanh toán thành công')
    : pending ? 'Đang đối soát giao dịch. Không thanh toán thêm.'
      : order?.lyDoHuy === 'HET_HAN' ? 'Đơn đã hết hạn, hàng đã được trả lại kho.'
        : order?.trangThai === 'Chờ thanh toán' && !remaining ? 'Đã hết thời gian thanh toán. Hãy kiểm tra lại đơn.' : order?.trangThai;

  return <CheckoutLayout className="standalone-checkout-page" step={paid ? 3 : contactReady || attempt || pending ? 2 : 1} steps={steps}
    summary={order && <aside className="checkout-ticket" aria-label="Tóm tắt đặt bắp nước">
      <div className="checkout-ticket-heading"><h2>Đơn bắp nước</h2>
        {!paid && order.trangThai === 'Chờ thanh toán' && <HoldClock remaining={remaining} label="Hạn giữ món" />}
      </div>
      <p className="checkout-cinema">{order.tenCumRap}</p>
      <div className="checkout-ticket-facts"><div className="checkout-food"><span>Bắp nước đã chọn</span>
        <ul className="standalone-order-lines">{order.danhSachMon.map((item, index) => <li key={index}><strong>{item.soLuong} {item.ten}</strong><strong>{dinhDangTien(item.thanhTien)}</strong></li>)}</ul>
      </div></div>
      <Detail label="Mã đơn">DH-{id}</Detail>
      <Detail label="Mã hóa đơn">HD-{order.maHoaDon}</Detail>
      <div className="checkout-ticket-prices"><Detail label={paid ? 'Đã thanh toán' : 'Số tiền cần thanh toán'} total>{dinhDangTien(order.tongTien)}</Detail></div>
    </aside>}>
    {!order ? <p role="status">{error ? 'Chưa đọc được đơn.' : 'Đang tải đơn…'}</p> : <>
      <p className={'standalone-order-status' + (payable && !paid && !pending ? ' sr-only' : '')} role="status">{status}</p>
      {paid ? <section className="standalone-receipt">
        <h2>Thông tin nhận bắp nước</h2>
        <p>Xuất trình mã hóa đơn <strong>HD-{order.maHoaDon}</strong> tại quầy dịch vụ của <strong>{order.tenCumRap}</strong> để nhận món.</p>
        {order.tenKhachHang && <p>{order.tenKhachHang} · {order.dienThoai}</p>}
      </section> : <>
        {member ? <div id="member-contact-box"><h2>Thông tin nhận món</h2><p>{[member.hoTen, member.dienThoai].filter(Boolean).join(' · ')}</p></div>
          : order.trangThai === 'Chờ thanh toán' && <GuestContact contact={order} saveContact={saveContact} title="Thông tin nhận món"
            editable={payable && !busy && !attempt} editing={editing} setEditing={setEditing}
            onSaved={() => requestAnimationFrame(() => paymentInput.current?.focus())} />}
        {payable && contactReady && <div className="checkout-payment">
          <h2 className="sr-only">Thanh toán</h2>
          <PaymentMethods value={methodKeys[attempt?.method ?? method]} onChange={key => setMethod(apiMethods[key])} disabled={busy || Boolean(attempt)} inputRef={paymentInput} includeCounter={false} />
          <p className="muted standalone-gateway-note">Thanh toán qua cổng giả lập của CineMax, không thu tiền ngân hàng thật.</p>
        </div>}
      </>}
      {order.hoanTien?.map(row => <p key={row.maGiaoDich}>Khoản thu {dinhDangTien(row.soTienDaThu)} đã chuyển xử lý hoàn: <strong>{row.trangThai}</strong>. Không thanh toán lại.</p>)}
    </>}
    {error && <p role="alert" className="field-error">{error}</p>}
    <div className="checkout-payment-actions">
      {!busy && <Link className="btn-action cinema-cta checkout-back" to="/bap-nuoc">{paid ? 'Về trang bắp nước' : 'Quay lại chọn bắp nước'}</Link>}
      {payable && contactReady && <button className="btn-action btn-primary cinema-cta" disabled={busy} onClick={() => action('pay')}>{busy ? 'Đang thanh toán…' : 'Xác nhận thanh toán'}</button>}
    </div>
    {!paid && <button className="checkout-cancel" disabled={busy} onClick={() => action('refresh')}>Kiểm tra lại đơn</button>}
    {order?.trangThai === 'Chờ thanh toán' && !pending && <button className="checkout-cancel" disabled={busy} onClick={() => action('cancel')}>Hủy đơn</button>}
  </CheckoutLayout>;
}

export default function StandaloneOrder() {
  const { id } = useParams();
  const { member } = useSession();
  const customer = member?.maKhachHang ?? 'guest';
  if (member === undefined) return <CheckoutLayout step={1} steps={steps}><p role="status">Đang tải phiên đặt món…</p></CheckoutLayout>;
  return <StandaloneOrderScreen key={customer + ':' + id} id={Number(id)} customer={customer} />;
}

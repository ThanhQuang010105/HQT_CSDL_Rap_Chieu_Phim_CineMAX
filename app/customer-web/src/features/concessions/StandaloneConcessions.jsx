import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { goiKhach } from '../../api/khach';
import { dinhDangTien, taoKhoaMucDichVu } from '../../utils/datVeHelpers';
import ConcessionMenu from './ConcessionMenu';
import { coTheThem } from './gioMon';
import StandaloneCinemaPicker from './StandaloneCinemaPicker';
import './standaloneConcessions.css';
import { useSession } from '../auth/Session';
import { createStandaloneOrder, pendingOrderRequest } from './donMonOnline';

function Draft({ menu, cinema, cinemaId, onOpenOrder, onRefresh }) {
  const { member } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const version = useRef({ value: 0 });
  useEffect(() => {
    const session = version.current;
    session.value++;
    setBusy(false);
    return () => { session.value++; };
  }, [member]);
  const [quantities, setQuantities] = useState(new Map());
  const keys = menu.map(item => taoKhoaMucDichVu(item));
  const counts = keys.map(key => quantities.get(key) || 0);
  const limits = coTheThem(menu, counts);
  const canAdd = new Map(keys.map((key, i) => [key, limits[i]]));
  const total = menu.reduce((sum, item, i) => sum + item.donGia * counts[i], 0);
  function adjust(key, delta) {
    if (inFlight.current) return;
    if (delta > 0 && !canAdd.get(key)) return;
    setQuantities(new Map(quantities).set(key, Math.max(0, (quantities.get(key) || 0) + delta)));
  }
  async function checkout() {
    if (member === undefined) return;
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError('');
    const current = version.current.value;
    try {
      const items = menu.flatMap((item, index) => counts[index] > 0
        ? [{ maSanPham: item.maSanPham, maCombo: item.maCombo, soLuong: counts[index] }] : []);
      const row = await createStandaloneOrder(member?.maKhachHang ?? 'guest', cinemaId, items);
      if (current === version.current.value) onOpenOrder(row.maDonHang);
    } catch (failure) { if (current === version.current.value) setError(failure.message); }
    finally { inFlight.current = false; if (current === version.current.value) setBusy(false); }
  }
  return <>
    {menu.length ? <ConcessionMenu state={{ menu, quantities, submitting: busy }} remaining={true} onQuantity={adjust} canAdd={canAdd} showStock={false} />
      : <p>Rạp chưa có món để bán.</p>}
    {counts.some(count => count > 0) && <aside className="standalone-selection" aria-label="Thông tin bắp nước đã chọn">
      <div className="standalone-selection-inner">
        <div className="standalone-selected-items" aria-live="polite">
          <h2>{cinema}</h2>
          <ul tabIndex={0} aria-label="Món đã chọn">{menu.map((item, index) => counts[index] > 0 && <li key={keys[index]}>{counts[index]} {item.ten}</li>)}</ul>
        </div>
        <div className="standalone-checkout">
          <div className="standalone-subtotal"><span>Tạm tính</span><strong aria-live="polite">{dinhDangTien(total)}</strong></div>
          <button type="button" className="standalone-checkout-button" disabled={busy || member === undefined} onClick={checkout}>{busy ? 'Đang lập đơn…' : 'Thanh toán'}</button>
          {error && <div role="alert"><p>{error}</p><button className="btn-action btn-ghost" disabled={busy} onClick={onRefresh}>Tải lại danh mục</button></div>}
        </div>
      </div>
    </aside>}
  </>;
}

export default function StandaloneConcessions() {
  const { member } = useSession();
  const customer = member?.maKhachHang ?? 'guest';
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderId = Number(params.get('don'));
  const [resuming, setResuming] = useState(false);
  const resumeLock = useRef(false);
  const sessionVersion = useRef({ value: 0 });
  useEffect(() => {
    const session = sessionVersion.current;
    session.value++;
    return () => { session.value++; };
  }, [member?.maKhachHang]);
  const [cinemas, setCinemas] = useState(null);
  const [id, setId] = useState('');
  const [menu, setMenu] = useState(null);
  const [error, setError] = useState('');
  const [revision, retry] = useState(0);
  function openOrder(order) { navigate('/bap-nuoc/thanh-toan/' + order); }
  async function resumeRequest() {
    if (resumeLock.current || member === undefined) return;
    resumeLock.current = true; setResuming(true);
    const current = sessionVersion.current.value;
    try {
      const row = await createStandaloneOrder(customer);
      if (current === sessionVersion.current.value) openOrder(row.maDonHang);
    } catch (failure) { if (current === sessionVersion.current.value) setError(failure.message); }
    finally { resumeLock.current = false; setResuming(false); }
  }
  useEffect(() => {
    if (!id && cinemas) return;
    let active = true;
    goiKhach('datve/mon-rieng/rap' + (id ? '/' + id : '')).then(data => {
      if (!active) return;
      if (id) setMenu(data.danhSachMon);
      else setCinemas(data);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [cinemas, id, revision]);
  if (Number.isSafeInteger(orderId) && orderId > 0) return <Navigate to={'/bap-nuoc/thanh-toan/' + orderId} replace />;
  return <section className="view-panel active standalone-concessions">
    <div className="standalone-cinema-hero">
      <h1>Chọn rạp gần bạn</h1>
      <StandaloneCinemaPicker cinemas={cinemas} value={id}
        onChange={value => { if (value !== id) { setMenu(null); setError(''); setId(value); } }} />
    </div>
    {member !== undefined && pendingOrderRequest(customer) && <div className="standalone-resume"><p>Có yêu cầu lập đơn chưa xác nhận xong. Tiếp tục để kiểm tra đúng đơn đã gửi.</p><button className="btn-action btn-ghost" disabled={resuming} onClick={resumeRequest}>Tiếp tục yêu cầu</button></div>}
    <div className="mon-rieng">
      {error ? <p role="alert">{error} <button className="btn-action btn-ghost" onClick={() => { setError(''); retry(n => n+1); }}>Thử lại</button></p>
        : !cinemas || (id && !menu) ? <p role="status">Đang tải danh mục…</p>
        : !cinemas.length ? <p>Chưa có rạp.</p> : menu && <Draft key={id} menu={menu} cinemaId={id} cinema={cinemas.find(row => String(row.maCumRap) === id)?.tenCumRap} onOpenOrder={openOrder} onRefresh={() => { setMenu(null); retry(value => value + 1); }} />}
    </div>
  </section>;
}

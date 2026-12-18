import './bookingWorkflow.css';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { capNhatGheGiu, docChiTietPhieuDat, docSuatVaSoDoGhe, taoPhieuDat } from '../../api/datVe';
import Dialog from '../../components/ui/Dialog';
import { dinhDangNgayGio } from '../../utils/datVeHelpers';
import { useSession } from '../auth/Session';
import { useBooking, useRemaining } from './BookingState';
import SeatMap from './SeatMap';
import TicketSelection from './TicketSelection';
import AddConcessions from '../concessions/AddConcessions';

export default function SelectSeats({ requestedShowId, embedded = false }) {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const working = useRef(false);
  const showId = Number(requestedShowId ?? params.showId);
  const { member, cards } = useSession();
  const { booking, put, cancel, clear, runExclusive, restoring } = useBooking();
  const [map, setMap] = useState(null);
  const [error, setError] = useState('');
  const [pendingSeat, setPendingSeat] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [conflict, setConflict] = useState([]);
  const [cardId, setCardId] = useState('');
  const [busy, setBusy] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [revision, retry] = useState(0);
  const root = useRef(null);
  const held = booking?.phieu.maSuatChieu === showId && booking.phieu.trangThaiPhieu === 'Đang giữ chỗ' ? booking : null;
  const heldId = held?.phieu.maDatVe;
  const remaining = useRemaining(held?.deadline);
  const expired = Boolean(held) && remaining <= 0;
  const committed = Boolean(held?.phieu.donDichVu && held.phieu.donDichVu.trangThai !== 'Đã hủy');

  useEffect(() => {
    if (!(showId > 0)) return;
    let request;
    async function load() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const data = await docSuatVaSoDoGhe(showId, current.signal);
        if (!current.signal.aborted) {
          setMap(data);
        }
      } catch (failure) { if (!current.signal.aborted) setError(failure.message); }
    }
    load();
    const timer = setInterval(() => { if (!document.hidden && !working.current) load(); }, 15_000);
    return () => { request?.abort(); clearInterval(timer); };
  }, [showId, revision, heldId]);

  useEffect(() => {
    if (!embedded) return;
    const frame = requestAnimationFrame(() => {
      root.current?.focus({ preventScroll: true });
      root.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [showId, embedded]);
  const heldSeats = held ? (map?.danhSachGhe ?? []).filter(seat =>
    held.phieu.danhSachVe?.some(ticket => ticket.maGhe === seat.maGhe || ticket.maGheHienThi === seat.maGheHienThi)).map(seat => seat.maGhe) : [];
  const limit = Math.max(heldSeats.length, (map?.veToiDaMoiNgay ?? 6) - (map?.soVeDaDatHomNay ?? 0));
  const target = Math.max(heldSeats.length, Math.min(quantity, limit));
  const card = cards.find(row => String(row.maThe) === cardId);
  function changeQuantity(next) { setQuantity(next); setError(''); }
  async function toggle(id, replace = false) {
    if (working.current || restoring || expired || committed || !map?.dangMoBan) return;
    const removing = heldSeats.includes(id);
    if (!removing && heldSeats.length >= target) {
      setError('Bạn đã chọn đủ ' + target + ' ghế. Tăng số lượng vé để chọn thêm.'); return;
    }
    if (!held && booking?.deadline > Date.now() && !replace) {
      setPendingSeat(id); setReplaceOpen(true); return;
    }
    working.current = true;
    setBusy(true);
    setError('');
    setConflict([]);
    try {
      await runExclusive(async () => {
        let result;
        if (held) {
          result = await capNhatGheGiu(heldId, id, !removing, Boolean(member));
          if (result.maKetQua === 'DA_HUY') {
            clear(heldId);
            navigate({ pathname: location.pathname, search: location.search, hash: '#chon-ve' }, { replace: true });
            return;
          }
        } else {
          if (booking?.deadline > Date.now()) { if (!await cancel(booking)) return; }
          else if (booking) clear(booking.phieu.maDatVe);
          result = await taoPhieuDat({ maSuatChieu: showId, danhSachMaGhe: [id],
            maThe: card?.maThe ?? null, yeuCauDangNhap: Boolean(member) });
        }
        const phieu = result?.phieuDat;
        if (result.maKetQua !== 'OK' || !phieu?.maDatVe || (phieu.maSuatChieu != null && phieu.maSuatChieu !== showId))
          throw new Error('Chưa nhận được xác nhận giữ ghế từ hệ thống.');
        const seat = map.danhSachGhe.find(row => row.maGhe === id);
        put({ tenPhim: map.tenPhim, tenCumRap: map.tenCumRap, tenPhong: map.tenPhong,
          thoiGianBatDau: map.thoiGianBatDau, maSuatChieu: showId,
          danhSachVe: [{ maGhe: id, maGheHienThi: seat.maGheHienThi, giaVeApDung: seat.giaGhe }], ...phieu },
        member?.maKhachHang ?? null, { newHold: !held });
      });
    } catch (failure) {
      setError(failure.message);
      if (failure.cacGheTrung?.length) setConflict(failure.cacGheTrung);
      // Reconcile a response lost after SQL committed, without extending the original deadline.
      if (held) {
        try {
          const phieu = await docChiTietPhieuDat(heldId, undefined, Boolean(member));
          if (phieu.trangThaiPhieu === 'Đang giữ chỗ') put(phieu, held.owner);
          else clear(heldId);
        } catch { /* Keep the confirmed snapshot until the next server response. */ }
      }
    } finally {
      working.current = false; setBusy(false); setReplaceOpen(false); retry(n => n + 1);
    }
  }
  async function release() {
    if (busy || !held) return;
    setBusy(true);
    setError('');
    try {
      await runExclusive(async () => {
        if (!await cancel(held)) return;
        navigate({ pathname: location.pathname, search: location.search, hash: '#chon-ve' }, { replace: true });
        retry(n => n + 1);
      });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); setReleaseOpen(false); }
  }

  if (booking?.phieu.choDoiSoat) return <section className="surface">
    <p role="status">Cổng đã thu tiền. CineMax đang đối soát. Không thanh toán thêm.</p>
    <Link className="btn-action btn-primary" to={'/thanh-toan/' + booking.phieu.maDatVe}>Kiểm tra trạng thái</Link>
  </section>;
  return <section id="flow-step-1" ref={root} tabIndex={-1} className={'view-panel active booking-workflow' + (embedded ? ' is-embedded' : '')}>
    {!embedded && <Link className="booking-back" to={map?.maPhim ? '/phim/' + map.maPhim : '/'}>← Quay lại lịch chiếu</Link>}
    {error && <div role="alert" className="field-error">{error} {!map && <button onClick={() => { setError(''); retry(n => n + 1); }}>Thử lại</button>}</div>}
    {!map && !error && <p role={showId > 0 ? 'status' : 'alert'}>{showId > 0 ? 'Đang tải sơ đồ ghế…' : 'Mã suất chiếu không hợp lệ.'}</p>}
    {map && <>
      {!map.dangMoBan && !held && <p role="alert">Suất chiếu hiện không còn mở bán.</p>}
      <TicketSelection map={map} cards={member ? cards : []} cardId={cardId} setCardId={setCardId}
        quantity={target} setQuantity={changeQuantity} limit={limit} locked={busy || Boolean(held)}
        quantityLocked={busy || expired || committed} minimum={Math.max(1, heldSeats.length)} />
      <section className="booking-seat-section" aria-labelledby="booking-seat-heading">
        <h2 id="booking-seat-heading">Chọn ghế · {map.tenPhong}</h2>
        <p className="booking-session-info">{map.tenPhim} · {dinhDangNgayGio(map.thoiGianBatDau)}</p>
        <SeatMap seats={map.danhSachGhe ?? []} selected={heldSeats} conflict={conflict}
          unavailable={!map.dangMoBan || expired || committed} busy={busy} toggle={toggle} />
        {expired && <p role="alert">Phiếu giữ ghế đã hết hạn. Vui lòng chọn lại ghế.</p>}
        {held && <div className="booking-seat-confirmed"><p>Đã giữ ghế {held.phieu.danhSachVe?.map(ticket => ticket.maGheHienThi).join(', ')}</p>
          <button className="btn-action btn-ghost" disabled={busy} onClick={() => setReleaseOpen(true)}>Chọn lại ghế</button></div>}
        <p className="booking-ticket-note">Ghế được giữ ngay khi bấm chọn. Bấm lại để trả ghế. Thời gian giữ {map.thoiGianGiuGhePhut ?? 10} phút bắt đầu từ ghế đầu tiên và không gia hạn khi thêm ghế. Tối đa {map.veToiDaMoiNgay ?? 6} vé Online cho mỗi ngày chiếu.</p>
      </section>
      <div className="booking-concessions-anchor">
        <AddConcessions key={showId} booking={held} show={map} embedded
          selectionReady={heldSeats.length === target} seatBusy={busy || restoring}
          onReselect={() => setReleaseOpen(true)} />
      </div>
    </>}
    {replaceOpen && <Dialog title="Đổi suất chiếu?" onClose={() => { if (!busy) setReplaceOpen(false); }}>
      <p>Phiếu hiện tại sẽ được hủy trên hệ thống trước khi giữ ghế mới.</p><div className="dialog-actions">
        <button className="btn-action btn-ghost" disabled={busy} onClick={() => setReplaceOpen(false)}>Giữ phiếu hiện tại</button>
        <button className="btn-action btn-primary" disabled={busy} onClick={() => toggle(pendingSeat, true)}>Hủy phiếu và đổi suất</button>
      </div>
    </Dialog>}
    {releaseOpen && <Dialog title="Chọn lại ghế?" onClose={() => { if (!busy) setReleaseOpen(false); }}>
      <p>Phiếu giữ chỗ hiện tại sẽ được hủy, ghế và các món đã giữ sẽ được trả lại trước khi chọn mới.</p>
      <div className="dialog-actions"><button className="btn-action btn-ghost" disabled={busy} onClick={() => setReleaseOpen(false)}>Giữ phiếu hiện tại</button>
        <button className="btn-action btn-primary" disabled={busy} onClick={release}>Hủy phiếu và chọn lại</button></div>
    </Dialog>}
  </section>;
}

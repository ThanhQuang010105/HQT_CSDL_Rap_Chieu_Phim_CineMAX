import React, { useEffect, useRef, useState } from 'react';
import { guiHuyVe } from '../../api/huyVe';
import { dinhDangTien } from '../../utils/datVeHelpers';
import { validateQuote } from './huyVe';

function refundDestination(method) {
  return method === 'Tiền mặt' ? 'Mang hóa đơn đến quầy bán vé để nhận tiền mặt.'
    : 'Tiền được hoàn về nguồn thanh toán ban đầu (' + method + '). Bạn không cần nhập tài khoản nhận tiền.';
}

function RefundHistory({ tickets, method }) {
  return <><h2>Kết quả hủy vé</h2>{tickets.map(ve => {
    const refund = ve.hoanTien;
    return <article key={ve.maVe} className="payment-demo-panel lookup-refund">
      <strong>Ghế {ve.maGheHienThi} · VE-{ve.maVe} · {refund.loaiHuy}</strong>
      <p>Thực trả {dinhDangTien(ve.tienThucTra)} · Phí {dinhDangTien(refund.tienPhat)} · Hoàn {dinhDangTien(refund.tienHoan)}</p>
      <strong className="status-pill">{refund.tienHoan === 0 ? 'Không phát sinh tiền hoàn' : refund.trangThai}</strong>
      {refund.tienHoan > 0 && refund.trangThai === 'Chờ hoàn tiền' && <p>{refundDestination(method)}</p>}
      {refund.tienHoan > 0 && refund.thoiGianHoan && <p className="muted">Đã hoàn lúc {new Date(refund.thoiGianHoan).toLocaleString('vi-VN')}</p>}
    </article>;
  })}</>;
}

function showStarted(value) {
  if (!value) return false;
  const hasOffset = /(?:Z|[+-]\d\d:?\d\d)$/i.test(value);
  return Date.parse(hasOffset ? value : value + '+07:00') <= Date.now();
}

export function eligibleTickets(phieu) {
  return phieu.trangThaiPhieu === 'Đã thanh toán'
    ? phieu.danhSachVe.filter(ve => ve.trangThai === 'Đã xuất' && ve.coTheHuy && !ve.hoanTien) : [];
}

export default function TicketCancellation({ phieu, member, open, reload, onAwaitingRefresh }) {
  const [selected, setSelected] = useState([]);
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const alive = useRef(true);
  const focusRoot = useRef(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (open) focusRoot.current?.focus(); }, [open]);
  const eligible = eligibleTickets(phieu);
  const refunded = phieu.danhSachVe.filter(ve => ve.hoanTien);
  const total = quote?.danhSachVe.reduce((sum, ve) => sum + ve.tienHoan, 0);
  const method = phieu.thanhToan.phuongThuc;

  function toggle(id) {
    setSelected(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);
    setQuote(null); setError('');
  }
  async function submit(confirm) {
    if (busy || !selected.length || (confirm && !quote)) return;
    setBusy(true);
    setError('');
    try {
      const result = await guiHuyVe(phieu.maDatVe, selected, member, confirm ? quote.maBaoGia : undefined);
      if (!alive.current) return;
      if (confirm) {
        setUncertain(true);
        onAwaitingRefresh(true);
        await reload();
      } else {
        setQuote(validateQuote(result, selected, phieu));
      }
    } catch (failure) {
      if (!alive.current) return;
      setQuote(null);
      setSelected([]);
      if (confirm && failure.maKetQua !== 'BAO_GIA_DA_THAY_DOI') {
        setUncertain(true); onAwaitingRefresh(true);
      }
      setError(failure.message);
    } finally { if (alive.current) setBusy(false); }
  }
  async function refresh() {
    setBusy(true); setError('');
    try { await reload(); }
    catch (failure) { if (alive.current) setError(failure.message); }
    finally { if (alive.current) setBusy(false); }
  }

  return <section ref={focusRoot} className="surface" id="live-cancellation" tabIndex={-1}
    hidden={!open && !refunded.length && eligible.length > 0 && !uncertain} aria-label="Hủy vé và theo dõi hoàn tiền">
    {refunded.length > 0 && <RefundHistory tickets={refunded} method={method} />}
    {open && !uncertain && eligible.length > 0 && <div>
      <h2>Chọn vé cần hủy</h2>
      {phieu.donDichVu && <p>Bắp nước đã thanh toán vẫn được nhận bằng mã hóa đơn.</p>}
      {eligible.map(ve => <label className="cancel-item-row product-card" key={ve.maVe}>
        <span><input type="checkbox" className="cancel-cb" checked={selected.includes(ve.maVe)} disabled={busy} onChange={() => toggle(ve.maVe)} />
          Ghế {ve.maGheHienThi} · VE-{ve.maVe}</span><strong>{dinhDangTien(ve.tienThucTra)}</strong>
      </label>)}
      <button className="btn-action btn-ghost" disabled={busy || !selected.length} onClick={() => submit(false)}>Xem phí và tiền hoàn</button>
      {quote && <div className="payment-demo-panel">
        <h3>Kiểm tra trước khi hủy</h3>
        {quote.danhSachVe.map(row => <p key={row.maVe}>
          Ghế {phieu.danhSachVe.find(ve => ve.maVe === row.maVe)?.maGheHienThi} · {row.loaiHuy} · Thực trả {dinhDangTien(row.tienThucTra)} · Phí {row.tienThucTra > 0 ? Math.round(100 * row.tienPhat / row.tienThucTra) + '% · ' : ''}{dinhDangTien(row.tienPhat)} · Hoàn {dinhDangTien(row.tienHoan)}
        </p>)}
        <strong>Tổng tiền hoàn {dinhDangTien(total)}</strong>
        {total ? <p>{refundDestination(quote.phuongThuc)}</p> : <p role="alert">Hủy vé sẽ trả lại ghế. Bạn không được hoàn tiền.</p>}
        <button className="btn-action btn-primary" disabled={busy} onClick={() => submit(true)}>{total ? 'Xác nhận hủy vé' : 'Hủy vé, không nhận tiền hoàn'}</button>
      </div>}
    </div>}
    {!eligible.length && phieu.danhSachVe.some(ve => ve.trangThai === 'Đã xuất') && <p>{showStarted(phieu.thoiGianBatDau) ? 'Suất chiếu đã bắt đầu.' : 'Không còn vé đủ điều kiện hủy cho suất chiếu này.'}</p>}
    {error && <p role="alert" className="field-error">{error}</p>}
    {uncertain && !error && <p role="status">Đang đọc lại trạng thái vé từ hệ thống…</p>}
    <button className="btn-action btn-ghost" disabled={busy} onClick={refresh}>Cập nhật trạng thái</button>
  </section>;
}



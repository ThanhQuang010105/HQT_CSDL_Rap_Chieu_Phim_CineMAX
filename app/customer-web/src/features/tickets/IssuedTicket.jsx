import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { docChiTietPhieuDat } from '../../api/datVe';
import { dinhDangNgayGio, dinhDangTien } from '../../utils/datVeHelpers';
import { coTheXemLichSu } from '../refunds/huyVe';
import { useSession } from '../auth/Session';
import { Detail } from '../booking/BookingSummary';
import TicketCancellation, { eligibleTickets } from '../refunds/TicketCancellation';

export default function IssuedTicket() {
  const id = Number(useParams().id);
  const [query] = useSearchParams();
  const { member } = useSession();
  const location = useLocation();
  const isMember = Boolean(member) && query.get('khach') !== 'vang-lai';
  const scope = member === undefined ? undefined : isMember ? member.maKhachHang : null;
  const [resultState, setResultState] = useState(null);
  const phieu = resultState?.scope === scope ? resultState?.phieu : null;
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [version, setVersion] = useState(0);
  const back = location.state?.back ?? (isMember ? '/ve-cua-toi' : '/tra-cuu-ve');
  const load = useCallback(async signal => {
    const result = await docChiTietPhieuDat(id, signal, isMember);
    if (signal?.aborted) return;
    if (!coTheXemLichSu(result, id)) throw new Error('Phiếu chưa có vé đã xuất để xem.');
    setResultState({ scope, phieu: result });
    setVersion(n => n + 1);
    setBlocked(false);
  }, [id, isMember, scope]);
  useEffect(() => {
    if (member === undefined || !Number.isInteger(id) || id <= 0) return;
    const abort = new AbortController();
    load(abort.signal).catch(failure => { if (!abort.signal.aborted) setError(failure.message); });
    return () => abort.abort();
  }, [id, load, member]);
  if (phieu?.maDatVe !== id) return <section className="view-panel active"><Link className="btn-action btn-ghost" to={back}>← Quay lại</Link>
    {error || !(id > 0) ? <p role="alert">{error || 'Mã phiếu không hợp lệ.'}</p> : <p role="status">Đang tải vé…</p>}
  </section>;
  const valid = phieu.danhSachVe.filter(ve => ve.trangThai === 'Đã xuất');
  const cancelled = !valid.length;
  return <section id="flow-step-4" className="view-panel active">
    <Link id="ticket-view-back-top" className="btn-action btn-ghost" to={back}>← Quay lại</Link>
    <h1 id="issued-title">Vé điện tử</h1>
    <div className="split">
      <article className="surface ticket">
        <div className="ticket-top"><div><p id="issued-ticket-status">{cancelled ?
          (phieu.trangThaiPhieu === 'Chờ hoàn tiền/Đổi suất' ? 'CHỜ HOÀN TIỀN / ĐỔI SUẤT' : 'TẤT CẢ VÉ ĐÃ HỦY') : 'VÉ ĐIỆN TỬ'}</p><h2>{phieu.tenPhim}</h2></div></div>
        <Detail label="Mã vé & tiền thực trả" id="step4-ticket-codes">{valid.map(ve => 'VE-' + ve.maVe + ' · ' + dinhDangTien(ve.tienThucTra)).join(', ') || '—'}</Detail>
        <Detail label="Mã hóa đơn" id="issued-invoice">HD-{phieu.maHoaDon}</Detail>
        <Detail label="Suất chiếu">{dinhDangNgayGio(phieu.thoiGianBatDau)}</Detail>
        <Detail label="Phòng và ghế">{[phieu.tenPhong, valid.map(ve => ve.maGheHienThi).join(', ')].filter(Boolean).join(' · ')}</Detail>
        <Detail label="Rạp">{phieu.tenCumRap}</Detail>
        <Detail label="Người nhận">{[phieu.tenKhachHang, phieu.dienThoai].filter(Boolean).join(' · ') || '—'}</Detail>
        {phieu.maThe && <Detail label="Thẻ ưu đãi">{phieu.tenLoaiThe || 'Thẻ ' + phieu.maThe}</Detail>}
        <Detail label="Bắp nước">{phieu.donDichVu?.danhSachMon?.map(mon => mon.tenMon + ' × ' + mon.soLuong).join(', ') || 'Không có'}</Detail>
        <Detail label="Phương thức thanh toán">{phieu.thanhToan.phuongThuc}</Detail>
        {phieu.thanhToan.maGiaoDich && <Detail label="Mã giao dịch" id="step4-transaction">{phieu.thanhToan.maGiaoDich}</Detail>}
        <Detail label="Tổng đã thanh toán" total>{dinhDangTien(phieu.tongThanhToan)}</Detail>
        {phieu.donDichVu && <p id="ticket-pickup" className="muted">Xuất trình mã hóa đơn tại đúng rạp để nhận bắp nước. Món đã thanh toán vẫn còn hiệu lực kể cả khi hủy vé.</p>}
      </article>
      <aside className="summary-card"><h2>Thao tác</h2>
        {!cancelled && !blocked && <button id="print-issued-ticket" className="btn-action btn-primary" onClick={() => window.print()}>In hoặc lưu vé PDF</button>}
        {eligibleTickets(phieu).length > 0 && !blocked && <button id="live-cancel-open" className="btn-action btn-ghost" onClick={() => setOpen(true)}>Hủy vé</button>}
        <Link className="btn-action btn-ghost" to={back}>← Quay lại</Link>
      </aside>
    </div>
    <TicketCancellation key={version} phieu={phieu} member={isMember} open={open} reload={() => load()} onAwaitingRefresh={setBlocked} />
  </section>;
}


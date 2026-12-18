import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import { dinhDangNgayGio, dinhDangTien } from '../../utils/datVeHelpers';
import { Poster } from '../movies/MovieCard';
import { eligibleTickets } from '../refunds/TicketCancellation';

export function TicketIcon({ name, ...props }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    {name === 'check' ? <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>
      : name === 'copy' ? <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V4H4v12h4" /></>
        : name === 'print' ? <><path d="M6 9V3h12v6M6 17H3V9h18v8h-3" /><path d="M6 14h12v7H6zm11-3h1" /></>
          : name === 'home' ? <><path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8" /></>
            : name === 'back' ? <path d="m10 5-7 7 7 7M3 12h18" />
              : <><circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" /></>}
  </svg>;
}

export function CopyCode({ value, label }) {
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  async function copy() {
    if (busy) return;
    setBusy(true);
    try {
      await navigator.clipboard.writeText(value);
      notify('Đã sao chép ' + label + '.');
    } catch { notify('Không thể sao chép tự động. Bạn có thể chọn mã để sao chép thủ công.'); }
    finally { setBusy(false); }
  }
  return <button type="button" className="issued-copy" aria-label={'Sao chép ' + label} disabled={busy} onClick={copy}>
    <TicketIcon name="copy" />
  </button>;
}

export function TicketLoading() {
  return <section className="view-panel active issued-page" aria-busy="true" aria-label="Đang tải vé">
    <p role="status" className="sr-only">Đang tải vé…</p>
    <div className="issued-skeleton issued-skeleton-title" aria-hidden="true" />
    <div className="issued-workspace" aria-hidden="true">
      <div className="issued-loading-card"><div className="issued-skeleton issued-skeleton-poster" /><div className="issued-skeleton" /><div className="issued-skeleton" /><div className="issued-skeleton" /></div>
      <div className="issued-loading-card"><div className="issued-skeleton" /><div className="issued-skeleton" /><div className="issued-skeleton" /></div>
    </div>
  </section>;
}

export function ElectronicTicket({ phieu, movie, valid }) {
  const cancelled = !valid.length;
  const stamp = dinhDangNgayGio(phieu.thoiGianBatDau);
  const [date, time] = stamp.split(' ');
  return <article className="ticket issued-pass" aria-label="Thông tin vé phim">
    <div className="issued-pass-meta">
      <span id="issued-ticket-status" className={'issued-status' + (cancelled ? ' is-cancelled' : '')}>{cancelled
        ? phieu.trangThaiPhieu === 'Chờ hoàn tiền/Đổi suất' ? 'Chờ hoàn tiền / Đổi suất' : 'Tất cả vé đã hủy'
        : valid.length < phieu.danhSachVe.length ? 'Còn ' + valid.length + ' vé có hiệu lực' : 'Vé đã xác nhận'}</span>
      <span className="issued-invoice">Hóa đơn <strong id="issued-invoice">HD-{phieu.maHoaDon}</strong></span>
    </div>
    <div className="issued-film"><div className="issued-poster"><Poster movie={{ ...movie, tenPhim: phieu.tenPhim }} /></div>
      <div className="issued-film-copy"><h2 className="issued-movie-name">{phieu.tenPhim}</h2><p className="issued-cinema">{phieu.tenCumRap}</p>
        <div className="issued-film-tags">{phieu.loaiPhong && <span>{phieu.loaiPhong}</span>}
          {movie?.gioiHanTuoi != null && <span>{movie.gioiHanTuoi > 0 ? 'T' + movie.gioiHanTuoi : movie.gioiHanTuoi === 'K' ? 'K' : 'P'}</span>}</div>
      </div>
    </div>
    <dl className="issued-show-facts">
      <div><dt>Ngày chiếu</dt><dd>{date || '—'}</dd></div>
      <div><dt>Giờ chiếu</dt><dd>{time || '—'}</dd></div>
      <div><dt>Phòng chiếu</dt><dd>{phieu.tenPhong}</dd></div>
      <div><dt>Số vé có hiệu lực</dt><dd>{valid.length}</dd></div>
      <div className="issued-seat-names"><dt>Ghế của bạn</dt><dd>{valid.length ? valid.map(ve => <span className="issued-seat-chip" key={ve.maVe}>{ve.maGheHienThi}</span>) : 'Không còn vé có hiệu lực'}</dd></div>
    </dl>
    <div className="issued-seat-section"><h3>Chi tiết vé</h3>
      <div id="step4-ticket-codes" className="issued-seat-list">{phieu.danhSachVe.map(ve => <div className={'issued-seat' + (ve.trangThai !== 'Đã xuất' ? ' is-inactive' : '')} key={ve.maVe}>
        <div><strong className="issued-seat-number">{ve.maGheHienThi}</strong><span>{ve.loaiGhe || '—'}</span></div>
        <div className="issued-seat-reference"><div className="issued-code"><span>VE-{ve.maVe}</span><CopyCode value={'VE-' + ve.maVe} label={'mã vé VE-' + ve.maVe} /></div>
          <span className="issued-seat-state">{ve.trangThai}</span></div>
        <strong className="issued-seat-price">{dinhDangTien(ve.tienThucTra)}</strong>
      </div>)}</div>
    </div>
    <div className="issued-food"><h3>Bắp nước đi kèm</h3>
      <p>{phieu.donDichVu?.danhSachMon?.map(mon => mon.soLuong + ' ' + mon.tenMon).join(', ') || 'Không chọn bắp nước'}</p>
      {phieu.donDichVu && <p id="ticket-pickup">Xuất trình mã hóa đơn tại đúng rạp để nhận bắp nước. Món đã thanh toán vẫn còn hiệu lực kể cả khi hủy vé.</p>}
    </div>
  </article>;
}

export function TicketPaymentSummary({ phieu, blocked, onCancel }) {
  return <section className="issued-receipt" aria-label="Thông tin thanh toán và nhận vé">
    <h2>Thông tin nhận vé</h2>
    <dl className="issued-recipient-details"><div><dt>Họ và tên</dt><dd>{phieu.tenKhachHang || 'Chưa cập nhật'}</dd></div>
      <div><dt>Số điện thoại</dt><dd>{phieu.dienThoai || 'Chưa cập nhật'}</dd></div>
      {phieu.email && <div><dt>Email</dt><dd>{phieu.email}</dd></div>}</dl>
    <div className="issued-payment-details"><h3>Thanh toán</h3>
      <dl><div><dt>Phương thức</dt><dd>{phieu.thanhToan.phuongThuc}</dd></div>
        <div><dt>Trạng thái</dt><dd className="issued-payment-state">{phieu.trangThaiHoaDon}</dd></div>
        {phieu.maThe && <div><dt>Thẻ ưu đãi</dt><dd>{phieu.tenLoaiThe || 'Thẻ ' + phieu.maThe}</dd></div>}
        {phieu.thanhToan.maGiaoDich && <div className="issued-transaction"><dt>Mã giao dịch</dt><dd><span id="step4-transaction">{phieu.thanhToan.maGiaoDich}</span><CopyCode value={phieu.thanhToan.maGiaoDich} label="mã giao dịch" /></dd></div>}</dl>
      <div className="issued-total"><span>Tổng đã thanh toán</span><strong className="total-price">{dinhDangTien(phieu.tongThanhToan)}</strong></div>
    </div>
    <aside className="issued-actions" aria-label="Thao tác với vé">
      {phieu.danhSachVe.some(ve => ve.trangThai === 'Đã xuất') && !blocked && <button id="print-issued-ticket" className="btn-action btn-primary cinema-cta" onClick={() => window.print()}><TicketIcon name="print" />In hoặc lưu vé PDF</button>}
      <Link className="btn-action issued-home cinema-cta" to="/"><TicketIcon name="home" />Về trang chủ</Link>
      {eligibleTickets(phieu).length > 0 && !blocked && <button id="live-cancel-open" className="issued-cancel" onClick={onCancel}>Hủy vé</button>}
    </aside>
  </section>;
}

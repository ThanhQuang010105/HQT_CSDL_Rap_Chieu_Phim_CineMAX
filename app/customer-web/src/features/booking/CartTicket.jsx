import React from 'react';
import { Poster } from '../movies/MovieCard';
import { useCatalog } from '../movies/Catalog';
import { dinhDangNgayGio, dinhDangTien } from '../../utils/datVeHelpers';
import { HoldClock } from './BookingSummary';
import './cart.css';

export default function CartTicket({ row, remaining, children }) {
  const { rows, published } = useCatalog();
  const show = rows?.find(item => item.maSuatChieu === row.maSuatChieu);
  const matches = published.filter(item => item.tenPhim === row.tenPhim);
  const movie = published.find(item => show?.maPhim && item.maPhim === show.maPhim)
    ?? (matches.length === 1 ? matches[0] : null);
  const poster = { ...movie, ...show, tenPhim: row.tenPhim, objectKey: show?.objectKey ?? movie?.objectKey };
  return <article className="held-ticket cart-ticket" aria-label={'Phiếu PD-' + row.maDatVe}>
    <div className="cart-ticket-heading"><span className={'cart-status' + (row.choDoiSoat ? ' is-reconciling' : '')}>{row.choDoiSoat ? 'Đang đối soát' : 'Đang giữ chỗ'}</span>
      <span className="cart-reference">PD-{row.maDatVe} · HD-{row.maHoaDon}</span></div>
    <div className="cart-ticket-body">
      <div className="cart-poster"><Poster movie={poster} /></div>
      <div className="cart-film"><h2>{row.tenPhim}</h2><p className="cart-cinema">{row.tenCumRap}</p>
        <dl className="cart-facts"><div><dt>Suất chiếu</dt><dd>{dinhDangNgayGio(row.thoiGianBatDau)}</dd></div>
          <div><dt>Phòng chiếu</dt><dd>{row.tenPhong}</dd></div>
          <div className="cart-seat-details"><dt>Ghế</dt><dd>{row.danhSachVe?.map(ticket => <span className="cart-seat" key={ticket.maVe ?? ticket.maGheHienThi}>{ticket.maGheHienThi}</span>)}</dd></div></dl>
        <p className="cart-food"><span>Bắp nước</span>{row.donDichVu?.danhSachMon?.map(item => item.soLuong + ' × ' + item.tenMon).join(', ') || 'Không chọn'}</p>
      </div>
      <div className="cart-ticket-total"><span>Tạm tính</span><strong>{dinhDangTien(row.tongThanhToan)}</strong>
        {remaining != null ? <HoldClock id="step2-countdown" remaining={remaining} />
          : <p><span>Giữ đến</span>{dinhDangNgayGio(row.thoiGianHetHan) || '—'}</p>}</div>
    </div>
    {children}
  </article>;
}

import React from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../movies/Catalog';
import { Poster } from '../movies/MovieCard';
import { dinhDangNgayGio } from '../../utils/datVeHelpers';

export default function TicketHistoryCard({ row }) {
  const { published } = useCatalog();
  const matches = published.filter(movie => movie.tenPhim === row.tenPhim);
  const movie = published.find(movie => row.maPhim && movie.maPhim === row.maPhim)
    ?? (matches.length === 1 ? matches[0] : null);
  return <Link className="history-ticket" to={'/ve/' + row.maDatVe} state={{ back: '/ve-cua-toi' }}>
    <div className="history-poster"><Poster movie={{ ...movie, tenPhim: row.tenPhim }} /></div>
    <div className="history-ticket-info"><h2>{row.tenPhim}</h2>
      {row.tenCumRap && <p className="history-cinema">{row.tenCumRap}</p>}
      <p className="history-showtime"><span>Suất chiếu</span>{dinhDangNgayGio(row.thoiGianBatDau) || 'Chưa có thông tin suất chiếu'}</p>
      <p className="history-reference">HD-{row.maHoaDon} <span aria-hidden="true">·</span> PD-{row.maDatVe}</p>
    </div>
    <span className="history-open">Xem vé<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></span>
  </Link>;
}

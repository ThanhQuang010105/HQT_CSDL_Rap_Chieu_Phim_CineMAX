import React from 'react';
import { Link } from 'react-router-dom';
import { hour, options } from './Catalog';
import CinemaCityFilter from './CinemaCityFilter';
import { dinhDangTien } from '../../utils/datVeHelpers';

export default function CinemaShowtimes({ cinemas, showtimes, city, onCityChange, cities, selectedShowId, movieId }) {
  return <div className="cinema-list">
    <header className="cinema-list-header">
      <h2>Danh sách rạp</h2>
      <CinemaCityFilter cities={cities} value={city} onChange={onCityChange} />
    </header>
    <div id="movie-detail-runs" className="cinema-list-cards">
      {!cinemas.length && <p>Chưa có suất mở bán từ hệ thống.</p>}
      {cinemas.map(cinema => {
        const rows = showtimes.filter(row => row.maCumRap === cinema.maCumRap);
        return <details className="cinema-showtime-card" key={cinema.maCumRap} open>
          <summary><h3>{cinema.tenCumRap}</h3>
            <svg className="cinema-disclosure" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="cinema-showtime-content">
            {cinema.diaChiCumRap && <p className="cinema-address">{cinema.diaChiCumRap}</p>}
            {!rows.length ? <p className="cinema-no-shows"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2 3h20v14H2Zm6 18h8m-4-4v4" /><path d="m10 7 5 3-5 3Z" /></svg>Hiện chưa có lịch chiếu</p>
              : options(rows, row => row.loaiPhong || 'Suất chiếu', row => row.loaiPhong || 'Suất chiếu').map(([format, name]) => <section className="cinema-format-group" key={format}>
                <h4>{name}</h4>
                <div className="movie-hours">{rows.filter(row => (row.loaiPhong || 'Suất chiếu') === format).map(row =>
                  <Link className={'movie-hour' + (row.maSuatChieu === selectedShowId ? ' is-selected' : '')} key={row.maSuatChieu}
                    to={movieId ? '/phim/' + encodeURIComponent(movieId) + '?suat=' + row.maSuatChieu + '#chon-ve' : '/dat-ve/' + row.maSuatChieu}
                    aria-current={row.maSuatChieu === selectedShowId ? 'true' : undefined}
                    title={[row.tenPhong, row.giaVeCoBan != null ? dinhDangTien(row.giaVeCoBan) : '', row.soGheTrong != null ? 'Còn ' + row.soGheTrong + ' ghế' : ''].filter(Boolean).join(' · ')}
                    aria-label={hour(row.thoiGianBatDau) + ' · ' + row.tenPhong}>
                    {hour(row.thoiGianBatDau)}
                  </Link>)}
                </div>
              </section>)}
          </div>
        </details>;
      })}
    </div>
  </div>;
}

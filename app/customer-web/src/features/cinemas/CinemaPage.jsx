import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import customerFetch, { docJsonAnToan } from '../../api/customerFetch';
import { assetUrl } from '../../api/banner';
import { useCatalog, hour } from '../movies/Catalog';
import { Poster } from '../movies/MovieCard';
import { MovieFacts } from '../movies/MovieDescription';
import { dinhDangTien } from '../../utils/datVeHelpers';
import { cinemaMovies, daysOfShows } from './cinemaSchedule';
import CinemaPrices from './CinemaPrices';
import './cinemaPage.css';

const tabs = [['dang-chieu', 'Phim đang chiếu'], ['sap-chieu', 'Phim sắp chiếu'], ['dac-biet', 'Suất chiếu đặc biệt'], ['bang-gia', 'Bảng giá vé']];
const fullDate = date => new Date(date + 'T12:00:00+07:00').toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
function CinemaMovie({ movie, upcoming = false }) {
  const [expanded, setExpanded] = useState(false);
  const days = daysOfShows(movie.shows || []);
  return <article className="cinema-film">
    <div className="cinema-film-art"><Link to={'/phim/' + movie.maPhim} aria-label={'Chi tiết ' + movie.tenPhim}><Poster movie={movie} /></Link></div>
    <div className="cinema-film-info"><h3 title={movie.tenPhim}><Link to={'/phim/' + movie.maPhim}>{movie.tenPhim}</Link></h3>
      <MovieFacts movie={movie} />
      {upcoming ? <><p className="cinema-release">Khởi chiếu: {fullDate(movie.ngayKhoiChieu.slice(0, 10))}</p><Link className="btn-action btn-primary cinema-cta movie-learn-more" to={'/phim/' + movie.maPhim}>Tìm hiểu thêm</Link></>
        : <div className="cinema-film-days">{(expanded ? days : days.slice(0, 2)).map(([day, formats]) => <details open key={day}>
          <summary>{fullDate(day)}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 14 6-6 6 6" /></svg></summary>
          {[...formats].map(([format, shows]) => <div key={format} className="cinema-day-format"><h4>{format}</h4><div className="cinema-hours">{shows.map(show => show.soGheTrong === 0
            ? <span className="cinema-show-hour is-unavailable" key={show.maSuatChieu} aria-label={hour(show.thoiGianBatDau) + ' · ' + show.tenPhong + ' · Hết ghế'} aria-disabled="true">{hour(show.thoiGianBatDau)}</span>
            : <Link key={show.maSuatChieu} className="cinema-show-hour" to={'/phim/' + movie.maPhim + '?suat=' + show.maSuatChieu + '#chon-ve'}
              title={show.tenPhong + (show.giaVeCoBan != null ? ' · ' + dinhDangTien(show.giaVeCoBan) : '')} aria-label={hour(show.thoiGianBatDau) + ' · ' + show.tenPhong}>{hour(show.thoiGianBatDau)}</Link>)}</div></div>)}
        </details>)}{days.length > 2 && <button className="cinema-more-days" type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Thu gọn lịch chiếu' : 'Xem thêm lịch chiếu'}</button>}</div>}
    </div>
  </article>;
}

export default function CinemaPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = tabs.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'dang-chieu';
  const { rows, error: scheduleError, upcoming, upcomingError, refresh } = useCatalog();
  const [cinema, setCinema] = useState(null), [error, setError] = useState(''), [revision, revise] = useState(0);
  const [failedImage, failImage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setCinema(null); setError('');
      try {
        const response = await customerFetch('/api/datve/rap/' + encodeURIComponent(id), { signal: controller.signal, cache: 'no-store' });
        const data = await docJsonAnToan(response);
        if (!response.ok) throw new Error(data?.message || 'Không tải được thông tin rạp.');
        if (!data?.maCumRap || !Array.isArray(data.bangGia)) throw new Error('Thông tin rạp chưa hợp lệ.');
        if (!controller.signal.aborted) setCinema(data);
      } catch (failure) { if (!controller.signal.aborted) setError(failure.message); }
    }
    load(); return () => controller.abort();
  }, [id, revision]);
  if (error) return <section className="cinema-page"><div className="cinema-page-empty" role="alert"><h1>Thông tin rạp</h1><p>{error}</p><button className="btn-action btn-ghost" onClick={() => revise(n => n + 1)}>Thử lại</button><Link to="/">Về trang chủ</Link></div></section>;
  if (!cinema) return <section className="cinema-page"><p className="cinema-page-empty" role="status">Đang tải thông tin rạp…</p></section>;
  const image = assetUrl(cinema.objectKey);
  const movies = cinemaMovies(rows || [], id, upcoming || []);
  return <section className="cinema-page">
    <header className="cinema-hero">
      <div className="cinema-hero-image">{image && image !== failedImage ? <img src={image} alt={cinema.tenCumRap} onError={() => failImage(image)} />
        : <div className="cinema-hero-placeholder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M3 21V7h8v14m0 0V3h10v18H3Zm3-10h2m-2 4h2m6-8h4m-4 4h4m-4 4h4" /></svg><span>{cinema.thanhPho}</span></div>}</div>
      <div className="cinema-hero-info"><h1>{cinema.tenCumRap}</h1><p><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>{cinema.diaChi || cinema.thanhPho}</p></div>
    </header>
    <nav className="cinema-page-tabs" aria-label="Nội dung rạp">{tabs.map(([key, label]) => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined}
      onClick={() => setParams(key === 'dang-chieu' ? {} : { tab: key }, { preventScrollReset: true })}>{label}</button>)}</nav>
    <div className="cinema-page-content"><h2>{tabs.find(([key]) => key === tab)[1]}</h2>
      {tab === 'dang-chieu' && (scheduleError ? <div className="cinema-page-empty" role="alert"><p>{scheduleError}</p><button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></div>
        : rows === null ? <p className="cinema-page-empty" role="status">Đang tải lịch chiếu…</p>
          : movies.length ? <div className="cinema-film-list">{movies.map(movie => <CinemaMovie key={movie.maPhim} movie={movie} />)}</div> : <p className="cinema-page-empty">Hiện chưa có lịch chiếu tại rạp này.</p>)}
      {tab === 'sap-chieu' && (upcomingError ? <div className="cinema-page-empty" role="alert"><p>{upcomingError}</p><button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></div>
        : upcoming === null ? <p className="cinema-page-empty" role="status">Đang tải phim sắp chiếu…</p>
          : upcoming.length ? <div className="cinema-film-list">{upcoming.map(movie => <CinemaMovie key={movie.maPhim} movie={movie} upcoming />)}</div> : <p className="cinema-page-empty">Hiện chưa có phim sắp chiếu được công bố.</p>)}
      {tab === 'dac-biet' && <p className="cinema-page-empty">Hiện chưa có suất chiếu đặc biệt được công bố.</p>}
      {tab === 'bang-gia' && <CinemaPrices prices={cinema.bangGia} cinemaName={cinema.tenCumRap} />}
    </div>
  </section>;
}

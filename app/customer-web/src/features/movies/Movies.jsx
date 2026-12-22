import React, { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { dayLabel, movieKey, options, showDate, useCatalog } from './Catalog';
import HomeBanner from './HomeBanner';
import QuickBooking from './QuickBooking';
import MovieBadges from './MovieBadges';
import MovieCarousel from './MovieCarousel';
import CinemaShowtimes from './CinemaShowtimes';
import SelectSeats from '../booking/SelectSeats';
import { MovieFacts, MovieDescription } from './MovieDescription';
import MovieCard, { Poster } from './MovieCard';
import UpcomingMovies from './UpcomingMovies';
import Trailer from './Trailer';
import MovieSearchResults from './MovieSearchResults';

export function Home() {
  const { rows, error, refresh, upcoming, published, catalogError } = useCatalog();
  const [params] = useSearchParams();
  const location = useLocation();
  const upcomingOnly = location.pathname === '/phim-sap-chieu';
  const allMovies = location.pathname === '/phim' || upcomingOnly;
  const quickBooking = location.hash === '#dat-ve-nhanh';
  const search = (params.get('tim') ?? '').trim().toLocaleLowerCase('vi');
  if (search) return <MovieSearchResults query={params.get('tim').trim()} />;
  const bookableRows = (rows ?? []).filter(movie => !upcoming?.some(row => row.maPhim === movie.maPhim));
  const movies = new Map(published.filter(p => !upcoming?.some(u => u.maPhim === p.maPhim))
    .map(p => [movieKey(p), { ...p, noShow: true }]));
  for (const row of bookableRows) {
    const key = movieKey(row);
    movies.set(key, { ...movies.get(key), ...row, noShow: false });
  }
  const visible = [...movies.values()].filter(movie => !search || [movie.tenPhim, movie.theLoai, movie.daoDien]
    .some(text => text?.toLocaleLowerCase('vi').includes(search)));
  return <section id="view-home" className="view-panel active">
    {!allMovies && <>{!quickBooking && <HomeBanner />}<QuickBooking rows={bookableRows} /></>}
    {!upcomingOnly && <>
    <div className="movie-list-heading"><h1>Phim đang chiếu</h1></div>
    {catalogError && <p id="catalog-status" role="status">{catalogError} <button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></p>}
    {error ? <div className="surface empty" role="alert"><p>{error}</p><button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></div>
      : !rows ? <p role="status">Đang tải phim và suất chiếu…</p>
      : !visible.length ? <div className="surface empty"><h2>{search ? 'Không tìm thấy phim' : 'Chưa có suất mở bán từ hệ thống'}</h2>
        {(search) && <Link className="btn-action btn-ghost" to="/">Xem tất cả phim</Link>}</div>
      : allMovies ? <div className="movie-all-grid">{visible.map(movie => <MovieCard key={movieKey(movie)} movie={movie} />)}</div>
      : <MovieCarousel key={search}>{visible.slice(0, 12).map(movie => <MovieCard key={movieKey(movie)} movie={movie} />)}</MovieCarousel>}
    {!allMovies && !error && visible.length > 0 && <div className="movie-view-more">
      <Link className="btn-action" to={'/phim' + (search ? '?' + new URLSearchParams({ tim: params.get('tim') }) : '')}>Xem thêm</Link>
    </div>}
    </>}
    {(!allMovies || upcomingOnly) && <UpcomingMovies all={upcomingOnly} search={search} />}
    {allMovies && <div className="movie-view-more"><Link className="btn-action" to="/">Về trang chủ</Link></div>}
  </section>;
}

export function MovieDetail() {
  const [bookingParams] = useSearchParams();
  const { id } = useParams();
  const { rows, error, refresh, upcoming, upcomingError, published } = useCatalog();
  const [city, setCity] = useState('');
  const [day, setDay] = useState('');
  const all = (rows ?? []).filter(row => String(movieKey(row)) === id);
  const upcomingMovie = upcoming?.find(row => String(movieKey(row)) === id);
  const metadata = published.find(row => String(movieKey(row)) === id);
  const movie = upcomingMovie ?? (all.length ? { ...metadata, ...all[0] } : metadata);
  const requestedShow = (upcoming !== null || upcomingError) && !upcomingMovie
    && all.find(row => row.maSuatChieu === Number(bookingParams.get('suat')));
  const matching = all.filter(row => !city || row.thanhPho === city);
  const days = options(all, row => showDate(row.thoiGianBatDau), row => dayLabel(showDate(row.thoiGianBatDau)));
  const selected = days.some(([date]) => date === day) ? day
    : requestedShow ? showDate(requestedShow.thoiGianBatDau) : days[0]?.[0];
  const cinemas = [...new Map((rows ?? []).filter(row => !city || row.thanhPho === city)
    .map(row => [row.maCumRap, row])).values()];
  const showing = matching.filter(row => showDate(row.thoiGianBatDau) === selected);
  return <section className="view-panel active movie-detail" id="view-movie-detail">
    {movie && <div className="movie-detail-top">
      <div className="movie-detail-art"><Poster movie={movie} detail /><MovieBadges format={movie.loaiPhong} age={movie.gioiHanTuoi} /></div>
      <div className="movie-detail-copy">
        <h1>{movie.tenPhim}{movie.gioiHanTuoi != null && !/\((?:T\d+|P|K)\)\s*$/i.test(movie.tenPhim)
          && ' (' + (movie.gioiHanTuoi > 0 ? 'T' + movie.gioiHanTuoi : 'P') + ')'}</h1>
        <MovieFacts movie={movie} />
        <MovieDescription key={movie.maPhim} movie={movie} />
        <div className="movie-detail-actions"><Trailer movie={movie} className="trailer-link" />
        </div>
      </div>
    </div>}
    {upcomingMovie ? <div className="upcoming-detail-note" role="status">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 4h14a2 2 0 0 1 2 2v11M20 20H6a2 2 0 0 1-2-2V7M8 4v16M16 4v9m0 4v3M4 8h4m-4 8h4m8-8h4m-4 4h4M8 12h4M2 2l20 20" />
      </svg>
      <span>Hiện chưa có lịch chiếu</span>
    </div>
      : <section className="movie-schedule">
      <h2>Lịch chiếu</h2>
      {movie && <div className="movie-schedule-filters">
        <div className="movie-date-list" role="group" aria-label="Ngày chiếu">{days.map(([date, label]) =>
          <button type="button" key={date} className={'movie-date' + (selected === date ? ' active' : '')} aria-pressed={selected === date} onClick={() => setDay(date)} aria-label={label}>
            <strong>{date.slice(8, 10)}/{date.slice(5, 7)}</strong>
            <span>{new Date(date + 'T12:00:00+07:00').toLocaleDateString('vi-VN', { weekday: 'long', timeZone: 'Asia/Ho_Chi_Minh' })}</span>
          </button>)}</div>
      </div>}
      {error && <p role="alert">{error} <button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></p>}
      {!rows && !error ? <p role="status">Đang tải lịch chiếu…</p>
        : <CinemaShowtimes cinemas={cinemas} showtimes={showing} city={city} onCityChange={setCity}
          selectedShowId={requestedShow?.maSuatChieu} movieId={id} cities={options(rows ?? [], row => row.thanhPho, row => row.thanhPho)} />}
    </section>}
    {!movie && upcomingError && <p role="alert">{upcomingError} <button onClick={refresh}>Thử lại</button></p>}
    {requestedShow && <SelectSeats key={requestedShow.maSuatChieu} requestedShowId={requestedShow.maSuatChieu} embedded />}
  </section>;
}

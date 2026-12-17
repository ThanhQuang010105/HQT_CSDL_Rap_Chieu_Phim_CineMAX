import React, { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { assetUrl } from '../../api/banner';
import { dayLabel, movieKey, options, showDate, useCatalog } from './Catalog';
import HomeBanner from './HomeBanner';
import QuickBooking from './QuickBooking';
import MovieBadges from './MovieBadges';
import MovieCarousel from './MovieCarousel';
import CinemaShowtimes from './CinemaShowtimes';
import SelectSeats from '../booking/SelectSeats';
import { MovieFacts, MovieDescription } from './MovieDescription';
import { MovieInfoIcon } from './MovieIcons';
import Trailer from './Trailer';

function Poster({ movie, detail }) {
  const [failed, fail] = useState('');
  const src = assetUrl(movie.objectKey);
  return src && src !== failed ? <img className={detail ? 'movie-detail-poster' : undefined} loading="lazy"
    src={src} onError={() => fail(src)} alt={'Poster ' + movie.tenPhim} width="400" height="600" />
    : <div className={detail ? 'movie-detail-poster missing-poster' : 'missing-poster'}>Chưa có poster</div>;
}

function MovieCard({ movie }) {
  const link = '/phim/' + encodeURIComponent(movieKey(movie));
  return <article className="movie-card">
    <Link to={link} className="movie-art" aria-label={'Xem ' + movie.tenPhim}>
      <Poster movie={movie} />
      <MovieBadges format={movie.loaiPhong} age={movie.gioiHanTuoi} />
      <div className="poster-overlay" aria-hidden="true"><strong>{movie.tenPhim}</strong>
        {movie.theLoai && <span><MovieInfoIcon type="genre" />{movie.theLoai}</span>}
        {movie.thoiLuong > 0 && <span><MovieInfoIcon type="duration" />{movie.thoiLuong} phút</span>}
        {movie.quocGia && <span><MovieInfoIcon type="country" />{movie.quocGia}</span>}
        {movie.ngonNgu && <span><MovieInfoIcon type="language" />{movie.ngonNgu}</span>}</div>
    </Link>
    <div className="film-body"><h3 title={movie.tenPhim}>{movie.tenPhim}</h3><div className="film-actions">
      <Trailer movie={movie} className="trailer-link" />
      <Link className="btn-action btn-primary" to={link}>Đặt vé</Link>
    </div></div>
  </article>;
}

export function Home() {
  const { rows, error, refresh } = useCatalog();
  const [params] = useSearchParams();
  const location = useLocation();
  const allMovies = location.pathname === '/phim';
  const quickBooking = location.hash === '#dat-ve-nhanh';
  const search = (params.get('tim') ?? '').trim().toLocaleLowerCase('vi');
  const list = [...new Map((rows ?? []).map(row => [movieKey(row), row])).values()];
  const visible = list.filter(movie => !search || [movie.tenPhim, movie.theLoai, movie.daoDien]
    .some(text => text?.toLocaleLowerCase('vi').includes(search)));
  return <section id="view-home" className="view-panel active">
    {!allMovies && <>{!quickBooking && <HomeBanner />}<QuickBooking rows={rows ?? []} /></>}
    <div className="movie-list-heading"><h1>Phim đang chiếu</h1></div>
    {error ? <div className="surface empty" role="alert"><p>{error}</p><button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></div>
      : !rows ? <p role="status">Đang tải phim và suất chiếu…</p>
      : !visible.length ? <div className="surface empty"><h2>{search ? 'Không tìm thấy phim' : 'Chưa có suất mở bán từ hệ thống'}</h2>
        {(search) && <Link className="btn-action btn-ghost" to="/">Xem tất cả phim</Link>}</div>
      : allMovies ? <div className="movie-all-grid">{visible.map(movie => <MovieCard key={movieKey(movie)} movie={movie} />)}</div>
      : <MovieCarousel key={search}>{visible.slice(0, 12).map(movie => <MovieCard key={movieKey(movie)} movie={movie} />)}</MovieCarousel>}
    {!allMovies && !error && visible.length > 0 && <div className="movie-view-more">
      <Link className="btn-action" to={'/phim' + (search ? '?' + new URLSearchParams({ tim: params.get('tim') }) : '')}>Xem thêm</Link>
    </div>}
    {allMovies && <div className="movie-view-more"><Link className="btn-action" to="/">Về trang chủ</Link></div>}
  </section>;
}

export function MovieDetail() {
  const [bookingParams] = useSearchParams();
  const { id } = useParams();
  const { rows, error, refresh } = useCatalog();
  const [city, setCity] = useState('');
  const [day, setDay] = useState('');
  const all = (rows ?? []).filter(row => String(movieKey(row)) === id);
  const movie = all[0];
  const requestedShow = all.find(row => row.maSuatChieu === Number(bookingParams.get('suat')));
  const matching = all.filter(row => !city || row.thanhPho === city);
  const days = options(all, row => showDate(row.thoiGianBatDau), row => dayLabel(showDate(row.thoiGianBatDau)));
  const selected = days.some(([date]) => date === day) ? day : days[0]?.[0];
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
    <section className="movie-schedule">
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
    </section>
    {requestedShow && <SelectSeats key={requestedShow.maSuatChieu} requestedShowId={requestedShow.maSuatChieu} embedded />}
  </section>;
}



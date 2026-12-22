import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { options, showDate, useCatalog } from '../movies/Catalog';
import MovieCard, { Poster } from '../movies/MovieCard';
import MovieCarousel from '../movies/MovieCarousel';
import { MovieFacts } from '../movies/MovieDescription';
import { groupByFormat } from './cinemaSchedule';
import ShowHours from './ShowHours';
import './cinemaPage.css';
import './showtimesPage.css';

function dateLabel(date, today) {
  const weekday = date === today ? 'Hôm nay' : new Date(date + 'T12:00:00+07:00')
    .toLocaleDateString('vi-VN', { weekday: 'long', timeZone: 'Asia/Ho_Chi_Minh' });
  return weekday + ' ' + date.slice(8, 10) + '/' + date.slice(5, 7);
}

function Filter({ label, value, items, placeholder, onChange, children }) {
  return <label className="schedule-filter">
    <span>{label}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg></span>
    <select value={value} onChange={event => onChange(event.target.value)} disabled={!items.length}>
      {placeholder && <option value="">{placeholder}</option>}
      {items.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>;
}

function FilmSchedule({ movie, shows }) {
  const link = '/phim/' + movie.maPhim;
  const age = movie.gioiHanTuoi;
  const cinemas = new Map();
  for (const show of shows) {
    if (!cinemas.has(show.maCumRap)) cinemas.set(show.maCumRap, { cinema: show });
    const venue = cinemas.get(show.maCumRap);
    if (show.soGheTrong !== 0) venue.nextShowId ??= show.maSuatChieu;
  }
  const formats = groupByFormat(shows, show => show.maCumRap);
  return <article className="schedule-film">
    <div className="schedule-info">
      <Link className="schedule-poster" to={link} aria-label={'Chi tiết ' + movie.tenPhim}><Poster movie={movie} /></Link>
      <div>
        <h2><Link to={link}>{movie.tenPhim}{age != null && !/\((?:T\d+|P|K)\)\s*$/i.test(movie.tenPhim)
          && ' (' + (age === 'K' ? 'K' : age > 0 ? 'T' + age : 'P') + ')'}</Link></h2>
        <MovieFacts movie={movie} />
      </div>
    </div>
    <div className="schedule-venues">
      {!shows.length && <p className="cinema-no-shows">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2 3h20v14H2Zm6 18h8m-4-4v4" /><path d="m10 7 5 3-5 3Z" /></svg>
        Chưa có suất chiếu
      </p>}
      {[...cinemas].map(([id, { cinema, nextShowId }]) =>
        <section key={id} className="schedule-venue">
          <div>
            <h3><Link to={'/rap/' + id}>
              {/^CineMax\s/i.test(cinema.tenCumRap) && <small>CineMax </small>}
              {cinema.tenCumRap.replace(/^CineMax\s+/i, '')}
            </Link></h3>
            <p>{cinema.diaChiCumRap || cinema.thanhPho}</p>
          </div>
          <div><ShowHours formats={formats.get(id)} nextShowId={nextShowId} /></div>
        </section>)}
    </div>
  </article>;
}

export default function ShowtimesPage() {
  const { rows, published, upcoming, error, upcomingError, refresh } = useCatalog();
  const [params, setParams] = useSearchParams();
  const failure = error || upcomingError;
  if (failure) return <div className="cinema-page-empty" role="alert">
    <h1>Lịch chiếu</h1><p>{failure}</p><button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button>
  </div>;
  if (!rows || !upcoming) return <p className="cinema-page-empty" role="status">Đang tải lịch chiếu…</p>;

  const future = new Set(upcoming.map(movie => movie.maPhim));
  const shows = rows.filter(row => !future.has(row.maPhim))
    .sort((a, b) => a.thoiGianBatDau.localeCompare(b.thoiGianBatDau) || a.maSuatChieu - b.maSuatChieu);
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const dates = [...new Set(shows.map(row => showDate(row.thoiGianBatDau)))];
  const day = dates.includes(params.get('ngay')) ? params.get('ngay') : dates[0];
  const daily = shows.filter(row => showDate(row.thoiGianBatDau) === day);
  const movies = new Map(daily.map(row => [String(row.maPhim), row]));
  for (const movie of published) {
    const id = String(movie.maPhim);
    if (!future.has(movie.maPhim) && !movies.has(id)) movies.set(id, movie);
  }
  const film = movies.has(params.get('phim')) ? params.get('phim') : '';
  const matching = daily.filter(row => !film || String(row.maPhim) === film);
  const cinemas = options(matching, row => row.maCumRap, row => row.tenCumRap);
  const cinema = cinemas.some(([id]) => id === params.get('rap')) ? params.get('rap') : '';
  const filtered = matching.filter(row => !cinema || String(row.maCumRap) === cinema);
  const byFilm = new Map();
  for (const show of filtered) {
    const id = String(show.maPhim);
    if (!byFilm.has(id)) byFilm.set(id, []);
    byFilm.get(id).push(show);
  }
  const current = [...new Map(shows.map(row => [row.maPhim, row])).values()];
  const matchingMovies = [...movies].filter(([id]) => (!film || id === film) && (!cinema || byFilm.has(id)));
  const expanded = params.get('tat-ca') === '1';
  const visibleMovies = expanded ? matchingMovies : matchingMovies.slice(0, 3);

  function change(ngay, phim = '', rap = '') {
    setParams(Object.entries({ ngay, phim, rap }).filter(([, value]) => value), { replace: true });
  }
  return <section className="schedule-page">
    <h1 className="sr-only">Lịch chiếu</h1>
    <div className="schedule-filters">
      <Filter label="1. Ngày" items={dates.map(date => [date, dateLabel(date, today)])}
        placeholder={!day ? 'Chọn ngày' : undefined} value={day || ''} onChange={value => change(value)}>
        <rect x="2" y="4" width="20" height="18" rx="2" /><path d="M6 2v4m6-4v4m6-4v4M2 10h20" />
      </Filter>
      <Filter label="2. Phim" items={[...movies].map(([id, movie]) => [id, movie.tenPhim])}
        placeholder="Chọn phim" value={film} onChange={value => change(day, value)}>
        <path d="m2 6 19-4 1 5-19 4zM3 11h19v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM6 5l3 4m3-5 3 4m2-5 3 4" />
      </Filter>
      <Filter label="3. Rạp" items={cinemas} placeholder="Chọn rạp" value={cinema} onChange={value => change(day, film, value)}>
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" />
      </Filter>
    </div>
    {!shows.length && <p className="cinema-page-empty" role="status">Hiện chưa có suất chiếu mở bán.</p>}
    <div id="schedule-results">
      {visibleMovies.map(([id, movie]) => <FilmSchedule key={id} movie={movie} shows={byFilm.get(id) || []} />)}
    </div>
    {matchingMovies.length > 3 && <div className="movie-view-more schedule-view-all">
      <button type="button" className="btn-action" aria-expanded={expanded} aria-controls="schedule-results"
        onClick={() => {
          const next = new URLSearchParams(params);
          if (expanded) next.delete('tat-ca'); else next.set('tat-ca', '1');
          setParams(next, { preventScrollReset: true });
        }}>
        {expanded ? 'Thu gọn' : 'Xem tất cả lịch chiếu'}
      </button>
    </div>}
    {current.length > 0 && <MovieCarousel>
      {current.slice(0, 12).map(movie => <MovieCard key={movie.maPhim} movie={movie} />)}
    </MovieCarousel>}
  </section>;
}

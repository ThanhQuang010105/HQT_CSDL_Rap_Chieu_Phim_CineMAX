import React from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from './Catalog';
import MovieCard from './MovieCard';
import MovieCarousel from './MovieCarousel';

export default function UpcomingMovies({ all = false, search = '' }) {
  const { upcoming, upcomingError, refresh } = useCatalog();
  const movies = (upcoming ?? []).filter(movie => !search || [movie.tenPhim, movie.theLoai, movie.daoDien]
    .some(text => text?.toLocaleLowerCase('vi').includes(search)));
  const Heading = all ? 'h1' : 'h2';
  return <section className={'upcoming-movies' + (all ? ' is-all' : '')} aria-labelledby="upcoming-title">
    <div className="movie-list-heading"><Heading id="upcoming-title">Phim sắp chiếu</Heading></div>
    {upcomingError ? <div className="surface empty" role="alert"><p>{upcomingError}</p><button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></div>
      : !upcoming ? <p role="status">Đang tải phim sắp chiếu…</p>
      : !movies.length ? <p className="upcoming-empty">{search ? 'Không tìm thấy phim sắp chiếu phù hợp.' : 'Chưa có phim sắp chiếu được công bố.'}</p>
      : all ? <div className="movie-all-grid">{movies.map(movie => <MovieCard key={movie.maPhim} movie={movie} upcoming />)}</div>
      : <MovieCarousel id="upcoming-film-track" label="Phim sắp chiếu" key={search}>
        {movies.slice(0, 12).map(movie => <MovieCard key={movie.maPhim} movie={movie} upcoming />)}
      </MovieCarousel>}
    {!all && movies.length > 0 && <div className="movie-view-more"><Link className="btn-action"
      to={'/phim-sap-chieu' + (search ? '?' + new URLSearchParams({ tim: search }) : '')}>Xem thêm</Link></div>}
  </section>;
}

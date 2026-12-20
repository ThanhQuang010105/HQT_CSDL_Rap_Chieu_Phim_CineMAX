import React from 'react';
import { Link } from 'react-router-dom';
import { movieKey, useCatalog } from './Catalog';
import MovieCard from './MovieCard';
import './movieSearchResults.css';

export default function MovieSearchResults({ query }) {
  const { rows, published, upcoming, error, catalogError, upcomingError, refresh } = useCatalog();
  const movies = new Map(published.map(movie => [movieKey(movie), { ...movie, noShow: true }]));
  for (const movie of rows ?? []) {
    const key = movieKey(movie);
    movies.set(key, { ...movies.get(key), ...movie, noShow: false });
  }
  for (const movie of upcoming ?? []) {
    const key = movieKey(movie);
    movies.set(key, { ...movies.get(key), ...movie, noShow: true, upcoming: true });
  }
  const search = query.toLocaleLowerCase('vi');
  const results = [...movies.values()].filter(movie => [movie.tenPhim, movie.theLoai, movie.daoDien]
    .some(text => text?.toLocaleLowerCase('vi').includes(search)));
  const failed = Boolean(error || catalogError || upcomingError);
  const loading = (!rows && !error) || (!upcoming && !upcomingError);
  return <section id="view-home" className="view-panel active movie-search-results" aria-labelledby="movie-search-title">
    <div className="movie-list-heading"><h1 id="movie-search-title">Kết quả tìm kiếm phim</h1></div>
    {failed && <p className="movie-search-notice" role="alert">Chưa tải được đầy đủ danh sách phim. <button className="btn-action btn-ghost" onClick={refresh}>Thử lại</button></p>}
    {loading && <p className="movie-search-notice" role="status">Đang tìm phim…</p>}
    {results.length > 0 ? <div className="movie-search-grid">{results.map(movie => <MovieCard key={movieKey(movie)} movie={movie} upcoming={movie.upcoming} />)}</div>
      : !loading && !failed && <div className="movie-search-empty"><h2>Không tìm thấy phim</h2><p>Chưa có phim phù hợp với “{query}”. Bạn hãy thử tên phim khác.</p><Link className="btn-action btn-primary cinema-cta" to="/phim">Xem tất cả phim</Link></div>}
  </section>;
}

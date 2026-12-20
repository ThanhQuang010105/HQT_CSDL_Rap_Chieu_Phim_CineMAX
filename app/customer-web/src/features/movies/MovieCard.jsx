import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { assetUrl } from '../../api/banner';
import { movieKey } from './Catalog';
import MovieBadges from './MovieBadges';
import { MovieInfoIcon } from './MovieIcons';
import Trailer from './Trailer';

export function Poster({ movie, detail }) {
  const [failed, fail] = useState('');
  const src = assetUrl(movie.objectKey);
  return src && src !== failed ? <img className={detail ? 'movie-detail-poster' : undefined} loading="lazy"
    src={src} onError={() => fail(src)} alt={'Poster ' + movie.tenPhim} width="400" height="600" />
    : <div className={detail ? 'movie-detail-poster missing-poster' : 'missing-poster'}>Chưa có poster</div>;
}

export default function MovieCard({ movie, upcoming = false }) {
  const link = '/phim/' + encodeURIComponent(movieKey(movie));
  const age = movie.gioiHanTuoi;
  const ageLabel = age === 'K' ? 'K' : age > 0 ? 'T' + age : 'P';
  const title = upcoming && age != null && !/\((?:T\d+|P|K)\)\s*$/i.test(movie.tenPhim)
    ? movie.tenPhim + ' (' + ageLabel + ')' : movie.tenPhim;
  return <article className={'movie-card' + (upcoming ? ' upcoming-card' : '')}>
    <Link to={link} className="movie-art" aria-label={'Xem ' + movie.tenPhim}>
      <Poster movie={movie} />
      <MovieBadges format={movie.loaiPhong} age={movie.gioiHanTuoi} />
      <div className="poster-overlay" aria-hidden="true"><strong>{movie.tenPhim}</strong>
        {movie.theLoai && <span><MovieInfoIcon type="genre" />{movie.theLoai}</span>}
        {movie.thoiLuong > 0 && <span><MovieInfoIcon type="duration" />{movie.thoiLuong} phút</span>}
        {movie.quocGia && <span><MovieInfoIcon type="country" />{movie.quocGia}</span>}
        {movie.ngonNgu && <span><MovieInfoIcon type="language" />{movie.ngonNgu}</span>}</div>
    </Link>
    <div className="film-body">
      {upcoming && <p className="upcoming-release">{movie.ngayKhoiChieu ? 'Khởi chiếu: ' + new Date(movie.ngayKhoiChieu).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : 'Chưa công bố ngày khởi chiếu'}</p>}
      <h3 title={title}>{title}</h3><div className="film-actions">
      <Trailer movie={movie} className="trailer-link" />
      <Link className={'btn-action btn-primary' + (upcoming || movie.noShow ? ' movie-learn-more' : '')} to={link}>{upcoming || movie.noShow ? 'Tìm hiểu thêm' : 'Đặt vé'}</Link>
    </div></div>
  </article>;
}

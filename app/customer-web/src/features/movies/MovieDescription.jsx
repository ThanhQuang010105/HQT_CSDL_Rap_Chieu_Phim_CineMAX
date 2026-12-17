import React, { useState } from 'react';
import { MovieInfoIcon } from './MovieIcons';

export function MovieFacts({ movie }) {
  const age = movie.gioiHanTuoi;
  return <div className="movie-detail-facts">
    {movie.theLoai && <p><MovieInfoIcon type="genre" /><span>{movie.theLoai}</span></p>}
    {movie.thoiLuong > 0 && <p><MovieInfoIcon type="duration" /><span>{movie.thoiLuong} phút</span></p>}
    {movie.quocGia && <p><MovieInfoIcon type="country" /><span>{movie.quocGia}</span></p>}
    {movie.ngonNgu && <p><MovieInfoIcon type="language" /><span>{movie.ngonNgu}</span></p>}
    {age != null && <p className="movie-age-guidance"><MovieInfoIcon type="audience" />
      <mark>{age > 0 ? 'T' + age + ': Phim dành cho khán giả từ đủ ' + age + ' tuổi trở lên (' + age + '+)'
        : 'P: Phim dành cho mọi lứa tuổi'}</mark></p>}
  </div>;
}

export function MovieDescription({ movie }) {
  const [expanded, setExpanded] = useState(false);
  const canExpand = movie.moTa?.length > 360;
  return <>
    <section className="movie-description"><h2>Mô tả</h2>
      <dl className="movie-production">
        {movie.tenGoc && <div><dt>Tên gốc</dt><dd>{movie.tenGoc}</dd></div>}
        {movie.daoDien && <div><dt>Đạo diễn</dt><dd>{movie.daoDien}</dd></div>}
        {movie.dienVien && <div><dt>Diễn viên</dt><dd>{movie.dienVien}</dd></div>}
        {movie.ngayKhoiChieu && <div><dt>Khởi chiếu</dt><dd>{new Date(movie.ngayKhoiChieu).toLocaleDateString('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
        })}</dd></div>}
      </dl>
    </section>
    {movie.moTa && <section className="movie-synopsis"><h2>Nội dung phim</h2>
      <p id="movie-synopsis-text" className={canExpand && !expanded ? 'synopsis-collapsed' : undefined}>{movie.moTa}</p>
      {canExpand && <button type="button" className="synopsis-toggle" aria-expanded={expanded}
        aria-controls="movie-synopsis-text" onClick={() => setExpanded(value => !value)}>{expanded ? 'Thu gọn' : 'Xem thêm'}</button>}
    </section>}
  </>;
}

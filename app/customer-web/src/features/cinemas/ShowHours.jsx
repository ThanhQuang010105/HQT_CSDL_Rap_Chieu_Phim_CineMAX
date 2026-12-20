import React from 'react';
import { Link } from 'react-router-dom';
import { hour } from '../movies/Catalog';
import { dinhDangTien } from '../../utils/datVeHelpers';

export default function ShowHours({ formats, nextShowId }) {
  return [...formats].map(([format, shows]) =>
    <div key={format} className="cinema-day-format">
      <h4>{format}</h4>
      <div className="cinema-hours">{shows.map(show => {
        const time = hour(show.thoiGianBatDau);
        const label = time + ' · ' + show.tenPhong;
        return show.soGheTrong === 0
          ? <span className="cinema-show-hour is-unavailable" key={show.maSuatChieu}
            aria-label={label + ' · Hết ghế'} title="Hết ghế" aria-disabled="true">{time}</span>
          : <Link key={show.maSuatChieu} className={'cinema-show-hour' + (show.maSuatChieu === nextShowId ? ' is-next' : '')}
            to={'/phim/' + show.maPhim + '?suat=' + show.maSuatChieu + '#chon-ve'}
            title={show.tenPhong + (show.giaVeCoBan != null ? ' · ' + dinhDangTien(show.giaVeCoBan) : '')}
            aria-label={label}>{time}</Link>;
      })}</div>
    </div>);
}

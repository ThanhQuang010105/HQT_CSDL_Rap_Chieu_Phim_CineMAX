import React, { useState } from 'react';
import './cinemaPrices.css';

const number = new Intl.NumberFormat('vi-VN');
const formatLabel = format => format === '2D Standard' ? '2D' : format;
const ordered = (values, priority) => [...new Set(values)].sort((a, b) => {
  const rank = value => priority.includes(value) ? priority.indexOf(value) : priority.length;
  return rank(a) - rank(b) || a.localeCompare(b, 'vi');
});

export default function CinemaPrices({ prices, cinemaName }) {
  const formats = ordered(prices.map(price => price.loaiPhong), ['2D Standard', '3D', 'IMAX', 'ScreenX']);
  const [selected, select] = useState('');
  const active = formats.includes(selected) ? selected : formats[0];
  const rows = prices.filter(price => price.loaiPhong === active);
  const days = ordered(rows.map(price => price.loaiNgay), ['Ngày thường', 'Cuối tuần', 'Lễ']);
  const times = ordered(rows.map(price => price.khungGio), ['Suất sớm', 'Suất tối']);
  if (!formats.length) return <p className="cinema-page-empty">Chưa có bảng giá được công bố.</p>;
  return <div className="cinema-prices">
    <div className="cinema-price-formats" role="group" aria-label="Định dạng vé">{formats.map(format =>
      <button key={format} type="button" aria-pressed={active === format} onClick={() => select(format)}>{formatLabel(format)}</button>)}</div>
    <section className="cinema-price-poster" aria-labelledby="cinema-price-title">
      <header className="cinema-price-heading"><div><p>{cinemaName}</p><h3 id="cinema-price-title">Bảng giá vé {formatLabel(active)}</h3></div><span>Đơn vị: VNĐ / vé</span></header>
      <div className="cinema-price-scroll" role="region" aria-label={'Chi tiết giá vé ' + formatLabel(active)} tabIndex={0}>
        <table className="cinema-price-matrix" style={{ '--price-table-min-width': Math.max(330, (times.length + 1) * 110) + 'px' }}>
          <caption className="sr-only">Giá vé {formatLabel(active)} tại {cinemaName} theo ngày và khung giờ</caption>
          <thead><tr><th scope="col">Ngày áp dụng</th>{times.map(time => <th scope="col" key={time}>{time}</th>)}</tr></thead>
          <tbody>{days.map(day => <tr key={day}><th scope="row">{day}</th>{times.map(time => {
            const values = [...new Set(rows.filter(price => price.loaiNgay === day && price.khungGio === time).map(price => price.giaVe))].sort((a, b) => a - b);
            return <td key={time}>{values.length ? <div className="cinema-price-values">{values.map(value => <strong key={value}>{number.format(value)}</strong>)}</div>
              : <span className="cinema-price-missing">Chưa có giá</span>}</td>;
          })}</tr>)}</tbody>
        </table>
      </div>
      <footer className="cinema-price-footnote"><strong>Giá vé cơ bản</strong><p>Giá theo suất, loại ghế và ưu đãi được hiển thị khi chọn vé.</p></footer>
    </section>
  </div>;
}

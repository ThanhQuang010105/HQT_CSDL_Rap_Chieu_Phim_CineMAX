import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { dayLabel, hour, movieKey, options, showDate } from './Catalog';
import './quickBooking.css';

export default function QuickBooking({ rows }) {
  const navigate = useNavigate();
  const location = useLocation();
  const region = useRef(null);
  const cinemaSelect = useRef(null);
  const hasOptions = rows.length > 0;
  useEffect(() => {
    if (location.hash !== '#dat-ve-nhanh') return;
    const frame = requestAnimationFrame(() => {
      const target = hasOptions ? cinemaSelect.current : region.current;
      target?.focus({ preventScroll: true });
      region.current?.scrollIntoView({
        block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.key, hasOptions]);
  const [selection, setSelection] = useState([]);
  const levels = [
    ['Chọn rạp', '1. Chọn Rạp', row => row.maCumRap, row => row.tenCumRap],
    ['Chọn phim', '2. Chọn Phim', movieKey, row => row.tenPhim],
    ['Chọn ngày', '3. Chọn Ngày', row => showDate(row.thoiGianBatDau), row => dayLabel(showDate(row.thoiGianBatDau))],
    ['Chọn suất', '4. Chọn Suất', row => row.maSuatChieu, row => hour(row.thoiGianBatDau) + ' · ' + row.tenPhong],
  ];
  let available = rows;
  const controls = levels.map(([label, placeholder, key, text], index) => {
    const items = options(available, key, text);
    const chosen = items.some(([id]) => id === selection[index]) ? selection[index] : '';
    available = chosen ? available.filter(row => String(key(row)) === chosen) : [];
    return <select ref={index === 0 ? cinemaSelect : undefined} key={label} aria-label={label} disabled={!items.length} value={chosen}
      onChange={event => setSelection([...selection.slice(0, index), event.target.value])}>
      <option value="">{placeholder}</option>
      {items.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>;
  });
  return <div className="home-filter-bar quick-booking" id="home-filter-bar" ref={region} tabIndex={-1} role="region" aria-label="Đặt vé nhanh">
    <strong className="quick-booking-title">Đặt vé nhanh</strong>
    {controls}
    <button className="quick-booking-submit" type="button" disabled={!available.length}
      onClick={() => navigate('/dat-ve/' + available[0].maSuatChieu)}>Đặt ngay</button>
  </div>;
}

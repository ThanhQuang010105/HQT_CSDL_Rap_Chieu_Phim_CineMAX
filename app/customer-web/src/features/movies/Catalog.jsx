import React, { createContext, useContext, useEffect, useState } from 'react';
import { goiKhach } from '../../api/khach';
import { docPhimSapChieu } from '../../api/phim';
import { docDanhSachSuatMoBan } from '../../api/datVe';

const Catalog = createContext(null);

export function CatalogProvider({ children }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [published, setPublished] = useState([]);
  const [catalogError, setCatalogError] = useState('');
  const [upcoming, setUpcoming] = useState(null);
  const [upcomingError, setUpcomingError] = useState('');
  const [revision, revise] = useState(0);
  useEffect(() => {
    let request;
    async function load() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const data = await docDanhSachSuatMoBan(current.signal);
        if (!Array.isArray(data)) throw new Error('Danh sách suất chiếu không hợp lệ.');
        if (!current.signal.aborted) { setRows(data); setError(''); }
      } catch (failure) {
        if (!current.signal.aborted) { setRows(null); setError(failure.message); }
      }
    }
    function refreshVisible() { if (!document.hidden) load(); }
    load();
    const timer = setInterval(refreshVisible, 60_000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { request?.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refreshVisible); };
  }, [revision]);
  useEffect(() => {
    let request;
    async function load() {
      request?.abort();
      request = new AbortController();
      const current = request;
      try {
        const data = await docPhimSapChieu(current.signal);
        if (!current.signal.aborted) { setUpcoming(data); setUpcomingError(''); }
      } catch (failure) {
        if (!current.signal.aborted) { setUpcoming(null); setUpcomingError(failure.message); }
      }
    }
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 60_000);
    return () => { request?.abort(); clearInterval(timer); };
  }, [revision]);
  useEffect(() => {
    let active = true;
    goiKhach('datve/phim').then(data => {
      if (!active) return;
      setPublished(Array.isArray(data) ? data : []);
      setCatalogError('');
    }).catch(() => { if (active) { setCatalogError('Không tải được danh mục phim.'); setPublished([]); } });
    return () => { active = false; };
  }, [revision]);
  return <Catalog.Provider value={{ rows, error, published, catalogError, upcoming, upcomingError, refresh: () => revise(n => n + 1) }}>{children}</Catalog.Provider>;
}

export function useCatalog() { return useContext(Catalog); }

export function showDate(value) { return String(value ?? '').slice(0, 10); }
export function hour(value) { return String(value ?? '').slice(11, 16); }
export function dayLabel(value) {
  return new Date(value + 'T12:00:00+07:00').toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: '2-digit', month: '2-digit' });
}
export function options(rows, key, label) {
  return [...new Map(rows.map(row => [String(key(row)), label(row)]))].filter(([id]) => id && id !== 'undefined');
}
export function movieKey(movie) { return movie.maPhim || movie.tenPhim; }

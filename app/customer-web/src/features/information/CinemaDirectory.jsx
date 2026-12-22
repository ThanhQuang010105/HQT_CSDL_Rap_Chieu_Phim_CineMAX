import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import customerFetch, { docJsonAnToan } from '../../api/customerFetch';
import './information.css';

export default function CinemaDirectory() {
  const [cinemas, setCinemas] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError(''); setCinemas(null);
      try {
        const response = await customerFetch('/api/datve/mon-rieng/rap', { signal: controller.signal });
        const data = await docJsonAnToan(response);
        if (!response.ok || !Array.isArray(data) || data.some(item => !Number.isInteger(item.maCumRap) || !item.tenCumRap)) throw new Error('Không tải được danh sách rạp. Vui lòng thử lại.');
        if (!controller.signal.aborted) setCinemas([...data].sort((a, b) => a.tenCumRap.localeCompare(b.tenCumRap, 'vi')));
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message || 'Không tải được danh sách rạp.');
      }
    }
    load();
    return () => controller.abort();
  }, [attempt]);
  return <section className="information-page">
    <header className="information-heading"><p>Khám phá</p><h1>Hệ thống rạp</h1><p>Chọn rạp để xem thông tin và lịch chiếu.</p></header>
    {error ? <div role="alert"><p>{error}</p><button className="btn-action btn-primary cinema-cta information-cta" onClick={() => setAttempt(value => value + 1)}>Thử lại</button></div>
      : cinemas === null ? <p role="status">Đang tải hệ thống rạp…</p>
      : cinemas.length === 0 ? <p>Chưa có rạp để hiển thị.</p>
      : <div className="cinema-directory">{cinemas.map(cinema => <Link key={cinema.maCumRap} to={'/rap/' + cinema.maCumRap}>
        <h2>{cinema.tenCumRap}</h2>{cinema.diaChi && <p>{cinema.diaChi}</p>}
        <span>Xem rạp và lịch chiếu →</span>
      </Link>)}</div>}
  </section>;
}

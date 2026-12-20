import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import customerFetch, { docJsonAnToan } from '../api/customerFetch';

export default function CinemaPicker() {
  const [open, setOpen] = useState(false);
  const [cinemas, setCinemas] = useState(null);
  const [error, setError] = useState('');
  const root = useRef(null), trigger = useRef(null), closeTimer = useRef(null), request = useRef(null);
  const loadedAt = useRef(0), busy = useRef(false), focusFirst = useRef(false);
  const pointerKind = useRef(null);
  useEffect(() => () => { clearTimeout(closeTimer.current); request.current?.abort(); }, []);
  useEffect(() => {
    if (!open) return;
    function outside(event) { if (!root.current?.contains(event.target)) setOpen(false); }
    function escape(event) {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  useEffect(() => {
    if (open && focusFirst.current && (cinemas !== null || error)) {
      root.current?.querySelector('.header-cinema-dropdown a, .header-cinema-dropdown button')?.focus();
      focusFirst.current = false;
    }
  }, [cinemas, error, open]);
  async function load() {
    if (busy.current) return;
    busy.current = true; setCinemas(null); setError('');
    const controller = new AbortController(); request.current = controller;
    try {
      const response = await customerFetch('/api/datve/mon-rieng/rap', { signal: controller.signal, cache: 'no-store' });
      const data = await docJsonAnToan(response);
      if (!response.ok || !Array.isArray(data) || data.some(item => !Number.isInteger(item.maCumRap) || !item.tenCumRap)) throw new Error('Không tải được danh sách rạp.');
      if (!controller.signal.aborted) {
        setCinemas([...data].sort((a, b) => a.tenCumRap.localeCompare(b.tenCumRap, 'vi'))); loadedAt.current = Date.now();
      }
    } catch (failure) { if (!controller.signal.aborted) setError(failure.message || 'Không tải được danh sách rạp.'); }
    finally { busy.current = false; }
  }
  function show() {
    clearTimeout(closeTimer.current); setOpen(true);
    if (Date.now() - loadedAt.current > 60_000) load();
  }
  return <div className="header-cinema-picker" ref={root}
    onPointerEnter={event => { if (event.pointerType === 'mouse') show(); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') closeTimer.current = setTimeout(() => setOpen(false), 150); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button type="button" ref={trigger} className="header-cinema-button" aria-expanded={open} aria-controls="header-cinema-list"
      onPointerDown={event => { pointerKind.current = event.pointerType; }}
      onClick={event => { if (event.detail > 0 && pointerKind.current === 'mouse') show(); else if (open) setOpen(false); else show(); }}
      onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); focusFirst.current = true; show(); } }}>
      <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>
      Chọn rạp
    </button>
    {open && <div id="header-cinema-list" className="header-cinema-dropdown" aria-label="Danh sách rạp">
      {error ? <div className="header-cinema-feedback" role="alert"><p>{error}</p><button type="button" onClick={load}>Thử lại</button></div>
        : cinemas === null ? <p className="header-cinema-feedback" role="status">Đang tải danh sách rạp…</p>
          : !cinemas.length ? <p className="header-cinema-feedback" role="status">Hiện chưa có rạp đang hoạt động.</p>
            : <ul>{cinemas.map(cinema => <li key={cinema.maCumRap}><Link
              to={'/rap/' + cinema.maCumRap} onClick={() => setOpen(false)}>{cinema.tenCumRap}</Link></li>)}</ul>}
    </div>}
  </div>;
}

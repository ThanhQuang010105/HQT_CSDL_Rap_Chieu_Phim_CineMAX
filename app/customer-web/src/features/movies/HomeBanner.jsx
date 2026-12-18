import React, { useEffect, useMemo, useState } from 'react';
import { listBanners, safeLink } from '../../api/banner';
import './homeBanners.css';

export default function HomeBanner() {
  const [data, setData] = useState(null);
  const [broken, setBroken] = useState([]);
  const [slide, setSlide] = useState({ id: null, previous: null, direction: 1 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [background, setBackground] = useState(() => document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const banners = useMemo(() => (data ?? []).filter(row => !broken.includes(row.image)), [data, broken]);
  const selected = Math.max(0, banners.findIndex(row => row.maBanner === slide.id));
  const active = banners[selected];
  const previous = banners.find(row => row.maBanner === slide.previous);
  useEffect(() => {
    let request;
    async function load() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const rows = await listBanners(current.signal);
        if (!current.signal.aborted) setData(rows);
      } catch { if (!current.signal.aborted) setData([]); }
    }
    function whenVisible() { if (!document.hidden) load(); }
    load();
    const interval = setInterval(whenVisible, 60_000);
    document.addEventListener('visibilitychange', whenVisible);
    return () => { request?.abort(); clearInterval(interval); document.removeEventListener('visibilitychange', whenVisible); };
  }, []);

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    function visibility() { setBackground(document.hidden); }
    function preference() { setReducedMotion(media.matches); }
    document.addEventListener('visibilitychange', visibility);
    media.addEventListener('change', preference);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      media.removeEventListener('change', preference);
    };
  }, []);

  useEffect(() => {
    if (banners.length < 2 || hovered || focused || background || reducedMotion) return;
    const timer = setTimeout(() => {
      setSlide({ id: banners[(selected + 1) % banners.length].maBanner,
        previous: active.maBanner, direction: 1 });
    }, 5000);
    return () => clearTimeout(timer);
  }, [banners, selected, active, hovered, focused, background, reducedMotion]);

  function move(direction) {
    setSlide({ id: banners[(selected + direction + banners.length) % banners.length].maBanner,
      previous: active.maBanner, direction });
  }
  function arrow(direction, label) {
    return <button className={'home-banner-arrow home-banner-' + (direction < 0 ? 'prev' : 'next')}
      type="button" aria-label={label} onClick={() => move(direction)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={direction < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'} />
      </svg>
    </button>;
  }
  const link = safeLink(active?.linkLienKet);
  return <section id="home-banners" className="home-banners" role="region" aria-label="Thông tin nổi bật"
    aria-roledescription="băng chuyền" aria-busy={!data} hidden={Boolean(data) && !active}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onKeyDown={event => {
      if (banners.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }}>
    {active && <>
      <div className="home-banner-slide">
        {previous && previous !== active && <div aria-hidden="true" className="home-banner-frame banner-leaving" key={'old-' + previous.maBanner}
          style={{ '--slide-offset': -slide.direction * 100 + '%' }}><img src={previous.image} alt="" /></div>}
        <div className={'home-banner-frame' + (previous && previous !== active ? ' banner-entering' : '')} key={active.maBanner}
          style={{ '--slide-offset': slide.direction * 100 + '%' }}>
          {link ? <a href={link}><img src={active.image} alt={active.tieuDe} onError={() => setBroken(rows => [...rows, active.image])} /></a>
            : <img src={active.image} alt={active.tieuDe} onError={() => setBroken(rows => [...rows, active.image])} />}
        </div>
      </div>
      {banners.length > 1 && <>{arrow(-1, 'Banner trước')}{arrow(1, 'Banner tiếp theo')}</>}
      <span className="sr-only" aria-live={hovered || focused ? 'polite' : 'off'}>Banner {selected + 1} / {banners.length}</span>
    </>}
  </section>;
}

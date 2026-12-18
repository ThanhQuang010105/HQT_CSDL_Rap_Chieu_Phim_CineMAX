import React, { useEffect, useRef, useState } from 'react';

export default function MovieCarousel({ children, id = 'home-film-track', label = 'Phim đang chiếu' }) {
  const track = useRef(null);
  const [position, setPosition] = useState({ page: 0, size: 4 });
  const count = React.Children.count(children);
  const pages = Math.ceil(count / position.size);
  useEffect(() => {
    const element = track.current;
    function measure() {
      const card = element.firstElementChild;
      if (!card) return;
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
      const step = card.getBoundingClientRect().width + gap;
      const size = Math.max(1, Math.floor((element.clientWidth + gap + 1) / step));
      const last = Math.max(0, Math.ceil(count / size) - 1);
      const page = element.scrollLeft + element.clientWidth >= element.scrollWidth - 2
        ? last : Math.min(last, Math.round(element.scrollLeft / (size * step)));
      setPosition(previous => previous.page === page && previous.size === size ? previous : { page, size });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener('scroll', measure, { passive: true });
    return () => { observer.disconnect(); element.removeEventListener('scroll', measure); };
  }, [count]);

  function go(page) {
    const element = track.current;
    const first = element.firstElementChild;
    const card = element.children[page * position.size];
    if (!card || !first) return;
    const left = card.getBoundingClientRect().left - first.getBoundingClientRect().left;
    element.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  function arrow(direction, label) {
    return <button type="button" className={'carousel-arrow ' + (direction < 0 ? 'previous' : 'next')}
      aria-label={label} disabled={direction < 0 ? position.page === 0 : position.page === pages - 1}
      onClick={() => go(position.page + direction)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={direction < 0 ? 'm15 4-8 8 8 8' : 'm9 4 8 8-8 8'} />
      </svg>
    </button>;
  }
  return <div className="film-carousel">
    <div className="movie-carousel-content">
      <div id={id} className="film-grid" ref={track} aria-label={label} tabIndex={0}>{children}</div>
      {pages > 1 && <>{arrow(-1, 'Phim trước')}{arrow(1, 'Phim tiếp theo')}</>}
    </div>
    {pages > 1 && <div className="movie-carousel-dots" role="group" aria-label={id === 'home-film-track' ? 'Chọn lượt phim' : 'Chọn lượt phim sắp chiếu'}>
      {Array.from({ length: pages }, (_, page) => <button key={page} type="button"
        aria-label={'Lượt phim ' + (page + 1)} aria-pressed={position.page === page}
        aria-controls={id} onClick={() => go(page)}><span /></button>)}
    </div>}
  </div>;
}

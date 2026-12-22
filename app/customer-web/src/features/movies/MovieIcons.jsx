import React from 'react';

export function TrailerIcon() {
  return <svg className="trailer-play-icon" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="11" fill="#e7e9f5" />
    <path d="m13 10 9 6-9 6z" fill="#f62670" />
  </svg>;
}

export function MovieInfoIcon({ type }) {
  return <svg className="movie-info-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'genre' && <><path d="m20 13-7 7a2 2 0 0 1-3 0l-7-7V4h9l8 6a2 2 0 0 1 0 3Z" /><circle cx="7.5" cy="8.5" r="1.5" /><path d="m13 4 8 6a3 3 0 0 1 0 4l-6 6" /></>}
    {type === 'duration' && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
    {type === 'country' && <><circle cx="12" cy="12" r="9" /><path d="m5 6 4 2-1 4 4 1 1 7m2-17-2 5 4 2 3-1m-2 6-4-2-2 3" /></>}
    {type === 'audience' && <><circle cx="9" cy="7" r="4" /><path d="M2 21v-2a7 7 0 0 1 14 0v2H2Zm14-11 2 2 4-4" /></>}
    {type === 'language' && <><path d="M3 5h18v12H11l-4 4v-4H3Z" /><circle cx="7" cy="11" r=".5" /><circle cx="12" cy="11" r=".5" /><circle cx="17" cy="11" r=".5" /></>}
  </svg>;
}

import React from 'react';

export default function MovieBadges({ format, age }) {
  const label = format?.match(/\b[23]D\b/i)?.[0].toUpperCase() || format;
  const ageLabel = age === 'K' ? 'K' : age > 0 ? 'T' + age : 'P';
  const caption = { P: 'ALL', K: 'KIDS', T13: 'TEEN', T16: 'TEEN', T18: 'ADULT' }[ageLabel] || String(age) + '+';
  return <div className="poster-badges">
    {label && <span className={'film-format' + (label === '3D' ? ' film-format-3d' : '')}>
      <span className="format-label">{label}</span>
    </span>}
    {age != null && <span className="age" aria-label={'Phân loại phim ' + ageLabel}>
      <span className="age-label">{ageLabel}</span>
      <span className="age-caption" aria-hidden="true">{caption}</span>
    </span>}
  </div>;
}

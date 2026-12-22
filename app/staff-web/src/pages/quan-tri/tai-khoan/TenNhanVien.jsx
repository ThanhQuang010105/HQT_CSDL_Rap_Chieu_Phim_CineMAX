import React, { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import Tooltip from '../../../components/ui/Tooltip';

export default function TenNhanVien({ ten }) {
  const id = useId();
  const [position, setPosition] = useState(null);
  function hien(event) {
    const element = event.currentTarget;
    if (element.scrollWidth <= element.clientWidth) return;
    const rect = element.getBoundingClientRect();
    setPosition({ left: Math.min(rect.left, Math.max(12, window.innerWidth - 332)),
      top: rect.bottom + 6, width: Math.min(320, window.innerWidth - 24) });
  }
  return <>
    <span tabIndex={0} onFocus={hien} onMouseEnter={hien} onBlur={() => setPosition(null)}
      onMouseLeave={() => setPosition(null)} onKeyDown={e => { if (e.key === 'Escape') setPosition(null); }}
      aria-describedby={position ? id : undefined}
      className="block truncate rounded font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">{ten}</span>
    {position && createPortal(<Tooltip id={id} style={position} className="pointer-events-none fixed z-50">{ten}</Tooltip>, document.body)}
  </>;
}

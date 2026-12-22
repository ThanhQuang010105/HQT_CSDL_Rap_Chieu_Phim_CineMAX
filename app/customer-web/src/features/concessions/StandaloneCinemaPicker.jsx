import React, { useRef, useState } from 'react';

export default function StandaloneCinemaPicker({ cinemas, value, onChange }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const options = useRef([]);
  const rows = [{ maCumRap: '', tenCumRap: 'Chọn rạp' }, ...(cinemas || [])];
  const selected = rows.findIndex(row => String(row.maCumRap) === value);

  function focusOption(index) {
    options.current[index]?.focus();
  }
  function choose(row) {
    onChange(String(row.maCumRap));
    setOpen(false);
    trigger.current?.focus();
  }
  return <div className="standalone-cinema-picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button id="rap-nhan-mon" className="standalone-cinema-trigger" type="button" ref={trigger}
      aria-label={'Chọn rạp' + (value ? ': ' + rows[selected]?.tenCumRap : '')}
      aria-haspopup="listbox" aria-expanded={open} aria-controls="standalone-cinema-options"
      disabled={!cinemas?.length}
      onClick={() => setOpen(!open)}
      onKeyDown={event => {
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
          event.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => focusOption(Math.max(0, selected)));
        } else if (event.key === 'Escape') setOpen(false);
      }}>
      <span>{rows[selected]?.tenCumRap || 'Chọn rạp'}</span>
      <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="m3 6 5 5 5-5Z" /></svg>
    </button>
    {open && <div id="standalone-cinema-options" className="standalone-cinema-options" role="listbox" aria-label="Rạp nhận món">
      {rows.map((row, index) => <button key={row.maCumRap} type="button" role="option"
        aria-selected={String(row.maCumRap) === value} tabIndex={-1}
        ref={element => { options.current[index] = element; }}
        onClick={() => choose(row)} onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            focusOption(event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1
              : (index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
          }
        }}>{row.tenCumRap}</button>)}
    </div>}
  </div>;
}

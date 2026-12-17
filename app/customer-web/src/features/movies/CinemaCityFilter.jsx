import React, { useEffect, useId, useRef, useState } from 'react';

export default function CinemaCityFilter({ cities, value, onChange }) {
  const options = [['', 'Tất cả khu vực'], ...cities];
  const selected = Math.max(0, options.findIndex(([id]) => id === value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selected);
  const root = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  const activeIndex = Math.min(active, options.length - 1);

  useEffect(() => {
    if (!open) return;
    const closeOutside = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  function choose(index) {
    onChange(options[index][0]);
    setOpen(false);
    trigger.current?.focus();
  }
  function keyDown(event) {
    if (event.key === 'Escape') {
      if (open) event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      if (event.key === 'Home') setActive(0);
      else if (event.key === 'End') setActive(options.length - 1);
      else if (!open) setActive(selected);
      else setActive(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (open && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      choose(activeIndex);
    }
  }
  return <div className="cinema-city-dropdown" ref={root}>
    <button ref={trigger} type="button" className="cinema-city-trigger" role="combobox"
      aria-label="Khu vực" aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? id : undefined}
      aria-activedescendant={open ? id + '-' + activeIndex : undefined}
      onKeyDown={keyDown} onBlur={event => { if (!root.current?.contains(event.relatedTarget)) setOpen(false); }}
      onClick={() => { setActive(selected); setOpen(previous => !previous); }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>
      <span>{options[selected][1]}</span>
      <svg className="cinema-city-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && <div className="cinema-city-options" role="listbox" id={id} aria-label="Khu vực">
      {options.map(([value, label], index) => <button type="button" key={value} id={id + '-' + index}
        role="option" aria-selected={selected === index} tabIndex={-1}
        className={activeIndex === index ? 'is-active' : undefined}
        onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActive(index)}
        onClick={() => choose(index)}>{label}</button>)}
    </div>}
  </div>;
}

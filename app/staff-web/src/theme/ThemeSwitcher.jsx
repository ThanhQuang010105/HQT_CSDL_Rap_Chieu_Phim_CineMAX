import React, { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

const choices = [
  { mode: 'light', label: 'Sáng', Icon: Sun },
  { mode: 'dark', label: 'Tối', Icon: Moon },
  { mode: 'system', label: 'Theo hệ thống', Icon: Monitor },
];

export default function ThemeSwitcher() {
  const { mode, effectiveTheme, changeMode } = useTheme();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const firstOption = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    const onKey = event => {
      if (event.key === 'Escape') {
        setOpen(false);
        root.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    firstOption.current?.focus();
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const CurrentIcon = mode === 'system' ? Monitor : effectiveTheme === 'light' ? Moon : Sun;
  return <div ref={root} className="relative">
    <button type="button" title={`Giao diện: ${choices.find(choice => choice.mode === mode)?.label}. Chọn giao diện`}
      aria-label={`Chọn giao diện. Hiện tại: ${choices.find(choice => choice.mode === mode)?.label}`}
      aria-expanded={open} aria-controls={open ? 'staff-theme-options' : undefined} onClick={() => setOpen(value => !value)}
      className="grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
      <CurrentIcon size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
    {open && <div id="staff-theme-options" role="group" aria-label="Chế độ giao diện"
      className="absolute right-0 top-[calc(100%+8px)] z-50 w-48 rounded-xl border border-line bg-white p-1.5 text-ink shadow-panel">
      {choices.map(({ mode: choice, label, Icon }, index) => <button key={choice} ref={index === 0 ? firstOption : undefined}
        type="button" aria-pressed={mode === choice} onClick={() => {
          changeMode(choice);
          setOpen(false);
          root.current?.querySelector('button')?.focus();
        }}
        className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors duration-150 hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
        <Icon size={17} strokeWidth={1.8} aria-hidden="true" /><span className="flex-1">{label}</span>
        {mode === choice && <Check size={16} className="text-gold" aria-hidden="true" />}
      </button>)}
    </div>}
  </div>;
}

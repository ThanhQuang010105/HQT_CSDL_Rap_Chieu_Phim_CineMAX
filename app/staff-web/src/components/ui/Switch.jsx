import React from 'react';

export default function Switch({ checked, disabled, onToggle, labelledBy, describedBy }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-labelledby={labelledBy}
      aria-describedby={describedBy} aria-disabled={disabled || undefined}
      onClick={() => { if (!disabled) onToggle(); }}
      className="grid h-11 w-12 shrink-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-disabled:cursor-wait aria-disabled:opacity-65">
      <span aria-hidden="true" className={'relative h-6 w-11 rounded-full border motion-safe:transition-colors ' +
        (checked ? 'border-brand bg-brand' : 'border-slate-500 bg-slate-500')}>
        <span className={'absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-sm motion-safe:transition-transform ' +
          (checked ? 'translate-x-5' : '')} />
      </span>
    </button>
  );
}

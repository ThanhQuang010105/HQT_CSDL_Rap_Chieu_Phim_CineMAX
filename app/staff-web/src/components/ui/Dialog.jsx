import React, { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export const dialogButton = 'inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed';
export const dialogSecondary = dialogButton + ' border border-line bg-white text-ink hover:bg-canvas disabled:text-muted';
export const dialogPrimary = dialogButton + ' bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted';
export const dialogDanger = dialogButton + ' bg-danger text-white hover:bg-danger/90 disabled:bg-line disabled:text-muted';

export default function Dialog({ open, title, description, tone, onDismiss, busy = false, children, footer, className = '', returnFocusRef }) {
  const modal = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const element = modal.current;
    const returnTarget = returnFocusRef?.current;
    element.showModal();
    element.querySelector('[data-dialog-focus]')?.focus({ preventScroll: true });
    return () => {
      if (element.open) element.close();
      returnTarget?.focus({ preventScroll: true });
    };
  }, [open, returnFocusRef]);

  function trapFocus(event) {
    if (event.key !== 'Tab') return;
    const items = [...modal.current.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
      .filter(item => !item.disabled && item.tabIndex >= 0 && item.getClientRects().length);
    if (!items.length) { event.preventDefault(); modal.current.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
  }

  return createPortal(
    <dialog ref={modal} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      onKeyDown={trapFocus}
      onCancel={event => { event.preventDefault(); if (!busy) onDismiss(); }}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col overflow-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-ink/40 open:flex sm:p-6 ${className}`}>
      <button type="button" aria-label="Đóng hộp thoại" disabled={busy} onClick={onDismiss}
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-canvas hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="h-4 w-4"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
      {tone && (
        <span className={'mb-4 grid h-11 w-11 shrink-0 place-items-center rounded-xl ' +
          (tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-amber-50 text-amber-700')} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M10.3 4.8a2 2 0 0 1 3.4 0l7 12A2 2 0 0 1 19 20H5a2 2 0 0 1-1.7-3.2zM12 9v4m0 3h.01" />
          </svg>
        </span>
      )}
      <h2 id={titleId} className="shrink-0 pr-9 text-lg font-bold sm:text-xl">{title}</h2>
      {description && <p id={descriptionId} className="mt-2 shrink-0 text-sm leading-relaxed text-muted">{description}</p>}
      {children}
      {footer && <div className="mt-5 flex shrink-0 flex-wrap justify-end gap-2">{footer}</div>}
    </dialog>,
    document.body,
  );
}

import React, { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../Icon';

function bamVungNen(event) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}

export default function SideDrawer({ title, subtitle, busy, onDismiss, notification, children, wide = false, widthClass }) {
  const modal = useRef(null);
  const heading = useRef(null);
  const batDauTuNen = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const element = modal.current;
    const opener = document.activeElement;
    element.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => {
      element.close();
      // Hộp thoại xác nhận có thể đang đóng cùng drawer.
      queueMicrotask(() => {
        if (!element.open && opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, []);

  return createPortal(
    <dialog ref={modal} aria-labelledby={titleId}
      onKeyDown={event => {
        // Không can thiệp vào hộp thoại xác nhận đang mở phía trên Drawer.
        if (event.key !== 'Tab' || !event.currentTarget.contains(event.target)) return;
        const controls = [...event.currentTarget.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
          .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (!first) { event.preventDefault(); return; }
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !controls.includes(active))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault(); first.focus();
        }
      }}
      onCancel={event => { event.preventDefault(); if (!busy) onDismiss(); }}
      onPointerDown={event => { batDauTuNen.current = event.button === 0 && bamVungNen(event); }}
      onPointerCancel={() => { batDauTuNen.current = false; }}
      onClick={event => {
        const dong = batDauTuNen.current && bamVungNen(event);
        batDauTuNen.current = false;
        if (dong && !busy) onDismiss();
      }}
      className={"staff-drawer fixed inset-y-0 left-auto right-0 m-0 h-[100dvh] max-h-none w-full flex-col overflow-hidden bg-white text-ink shadow-xl backdrop:bg-ink/40 " + (widthClass ?? (wide ? "max-w-[560px]" : "max-w-[480px]"))}>
      <div className="relative z-10 flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 ref={heading} id={titleId} tabIndex={-1} className="text-lg font-semibold">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
        </div>
        <button type="button" disabled={busy} onClick={onDismiss} aria-label="Đóng form"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50">
          <Icon name="close" />
        </button>
        {notification && (
          <div className="pointer-events-none absolute inset-x-5 top-full mt-2 sm:inset-x-6">
            {notification}
          </div>
        )}
      </div>
      {children}
    </dialog>,
    document.body,
  );
}

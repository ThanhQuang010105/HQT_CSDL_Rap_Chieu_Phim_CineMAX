import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function Toast({ message, onDismiss }) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  return createPortal(
    <div role="status" className="pointer-events-none fixed bottom-4 right-4 z-40 max-w-[calc(100%-2rem)]">
      {message && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 py-2 pl-4 pr-2 text-sm text-emerald-900 shadow-sm">
          <p>{message}</p>
          <button type="button" aria-label="Đóng thông báo" onClick={onDismiss}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-lg hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">×</button>
        </div>
      )}
    </div>,
    document.body,
  );
}

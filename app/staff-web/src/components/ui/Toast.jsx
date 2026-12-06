import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function Toast({ message, onDismiss, inline = false }) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  const content = (
    <div role="status" className={inline ? '' : 'pointer-events-none fixed bottom-4 right-4 z-40 max-w-[calc(100%-2rem)]'}>
      {message && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 py-2 pl-4 pr-2 text-sm text-emerald-900 shadow-sm">
          <p className="min-w-0 flex-1">{message}</p>
          <button type="button" aria-label="Đóng thông báo" onClick={onDismiss}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-lg hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">×</button>
        </div>
      )}
    </div>
  );
  return inline ? content : createPortal(content, document.body);
}

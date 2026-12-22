import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [notice, setNotice] = useState(null);
  const sequence = useRef(0);
  const notify = useCallback((message, { tone = 'info' } = {}) => setNotice({ id: ++sequence.current, message, tone }), []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timeout);
  }, [notice]);
  return <ToastContext.Provider value={notify}>
    {children}
    {notice && createPortal(<div className="customer-toast" data-tone={notice.tone} key={notice.id}>
      <span className="customer-toast-icon" aria-hidden="true">{notice.tone === 'success'
        ? <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
        : 'i'}</span>
      <p role="status">{notice.message}</p>
      <button type="button" aria-label="Đóng thông báo" onClick={() => setNotice(null)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
    </div>, document.body)}
  </ToastContext.Provider>;
}

export function useToast() { return useContext(ToastContext); }

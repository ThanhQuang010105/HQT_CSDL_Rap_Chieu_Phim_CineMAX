import { useLayoutEffect } from 'react';

export default function useUnsavedChanges(registry, { hasDraft, busy, title, summary, description, cancelLabel }) {
  useLayoutEffect(() => {
    if (!hasDraft && !busy) return;
    const warnBeforeUnload = event => {
      event.preventDefault();
      event.returnValue = true;
    };
    registry.current = { hasDraft, busy, title, summary, description, cancelLabel };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => {
      registry.current = null;
      window.removeEventListener('beforeunload', warnBeforeUnload);
    };
  }, [registry, hasDraft, busy, title, summary, description, cancelLabel]);
}

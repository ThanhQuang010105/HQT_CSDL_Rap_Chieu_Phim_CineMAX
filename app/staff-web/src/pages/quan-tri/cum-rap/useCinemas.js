import { useCallback, useEffect, useRef, useState } from 'react';
import { docCumRap } from '../../../api/cumRap';

export default function useCinemas() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setError('');
    try { const data = await docCumRap(controller.signal); if (!controller.signal.aborted) setRows(data); }
    catch (failure) { if (!controller.signal.aborted) setError(failure.message); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => { refresh(); return () => request.current?.abort(); }, [refresh]);
  return { rows, loading, error, refresh };
}

import { useEffect, useState } from 'react';
import { goiNhanSu } from '../../../api/nhanSu';

export default function useDuLieuNhanSu(url) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    goiNhanSu(url, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult({ url, revision, data }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ url, revision, error: error.message }); });
    return () => controller.abort();
  }, [url, revision]);
  const current = result?.url === url && result?.revision === revision ? result : null;
  return { data: current?.data, error: current?.error, loading: Boolean(url && !current), reload: () => setRevision(value => value + 1) };
}

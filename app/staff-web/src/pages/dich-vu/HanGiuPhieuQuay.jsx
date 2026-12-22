import React, { useEffect, useState } from 'react';

export default function HanGiuPhieuQuay({ soGiay, onHetHan }) {
  const [conLai, setConLai] = useState(soGiay);
  useEffect(() => {
    const deadline = Date.now() + soGiay * 1000;
    const timer = setInterval(() => setConLai(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 1000);
    const timeout = setTimeout(onHetHan, Math.max(0, soGiay) * 1000);
    return () => { clearInterval(timer); clearTimeout(timeout); };
  }, [soGiay, onHetHan]);
  return <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
    Giữ hàng còn <strong className="tabular-nums">{String(Math.floor(conLai / 60)).padStart(2, '0')}:{String(conLai % 60).padStart(2, '0')}</strong>.
    {' '}Phiếu tự hủy và hoàn kho sau 10 phút nếu chưa thanh toán.
  </p>;
}

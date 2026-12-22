import React, { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { conLaiGiay, dinhDangDemNguoc } from './banVe';

// Đồng hồ cập nhật mỗi giây (chỉ chạy khi cần đếm ngược hạn thanh toán).
export function useDongHo(dangChay = true) {
  const [bayGio, setBayGio] = useState(() => new Date());
  useEffect(() => {
    if (!dangChay) return undefined;
    const hen = window.setInterval(() => setBayGio(new Date()), 1000);
    return () => window.clearInterval(hen);
  }, [dangChay]);
  return bayGio;
}

export default function DemNguoc({ hetHan, bayGio, nho = false }) {
  const giay = conLaiGiay(hetHan, bayGio);
  const gap = giay <= 120;
  return (
    <span role="timer" aria-live={gap ? 'polite' : 'off'}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold tabular-nums ${nho ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'} ${gap ? 'bg-danger-soft text-danger' : 'bg-amber-50 text-amber-800'}`}>
      {!nho && <Icon name="refresh" className="h-4 w-4" />}
      {giay > 0 ? `Còn ${dinhDangDemNguoc(giay)}` : 'Đã hết hạn'}
    </span>
  );
}

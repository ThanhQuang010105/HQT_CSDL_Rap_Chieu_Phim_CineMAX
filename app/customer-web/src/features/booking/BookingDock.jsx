import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { dinhDangDemNguoc, dinhDangNgayGio, dinhDangTien } from '../../utils/datVeHelpers';

export default function BookingDock({ phieu, remaining, total, snacks, disabled, submitting, onSubmit }) {
  const dock = useRef(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry.target.getBoundingClientRect().height));
    observer.observe(dock.current);
    return () => observer.disconnect();
  }, []);
  const tickets = phieu.danhSachVe ?? [];
  return <>
    <div aria-hidden="true" style={{ height: height + 24 }} />
    {createPortal(<aside ref={dock} className="booking-dock" aria-label="Thông tin đặt vé">
      <div className="booking-dock-inner">
        <div className="booking-dock-info">
          <h3 title={phieu.tenPhim}>{phieu.tenPhim}</h3>
          <p className="booking-dock-facts" tabIndex={0} aria-label="Thông tin suất chiếu">{phieu.tenCumRap} · {tickets.length} {phieu.tenLoaiThe || 'vé tiêu chuẩn'} · {phieu.tenPhong} · {tickets.map(ticket => ticket.maGheHienThi).join(', ') || 'Chưa chọn ghế'} · {dinhDangNgayGio(phieu.thoiGianBatDau)}</p>
          {snacks && <p className="booking-dock-snacks" tabIndex={0} aria-label="Bắp nước đã chọn">{snacks}</p>}
          {phieu.maHoaDon && <span className="sr-only" id="step2-invoice">HD-{phieu.maHoaDon}</span>}
        </div>
        <div className="booking-dock-clock"><span>Thời gian giữ vé:</span>
          <strong id="step2-countdown" role="timer" aria-label="Thời gian giữ vé còn lại">{phieu.maDatVe ? dinhDangDemNguoc(remaining) : '--:--'}</strong>
        </div>
        <div className="booking-dock-checkout"><div><span>Tạm tính</span><strong>{dinhDangTien(total)}</strong></div>
          <button id="step2-continue" className="btn-action btn-primary" disabled={disabled} onClick={onSubmit}>
            {submitting ? 'Đang kiểm tra tồn kho…' : 'Đặt vé'}
          </button>
        </div>
      </div>
    </aside>, document.body)}
  </>;
}

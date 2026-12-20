import React from 'react';
import { dinhDangDemNguoc, dinhDangTien } from '../../utils/datVeHelpers';

export function Detail({ label, id, children, total = false }) {
  return <div className="detail-item"><span className="key">{label}</span>
    <strong className={'val' + (total ? ' total-price' : '')} id={id}>{children}</strong></div>;
}

export function HoldClock({ remaining, id, label = 'Hạn giữ ghế' }) {
  return <div className="hold-note"><span>{label}</span><strong id={id}>{dinhDangDemNguoc(remaining)}</strong></div>;
}

export default function BookingSummary({ phieu, remaining, snackTotal, children }) {
  const food = snackTotal ?? phieu.donDichVu?.tongTien ?? 0;
  const tickets = (phieu.tongThanhToan ?? 0) - (phieu.donDichVu?.tongTien ?? 0);
  return <aside className="summary-card">
    <h2>Tóm tắt đơn</h2>
    <HoldClock id="step2-countdown" remaining={remaining} />
    <Detail label="Hóa đơn chờ" id="step2-invoice">HD-{phieu.maHoaDon}</Detail>
    <Detail label="Ghế">{phieu.danhSachVe?.map(ve => ve.maGheHienThi).join(', ') || '—'}</Detail>
    <Detail label="Tiền thực trả vé">{dinhDangTien(tickets)}</Detail>
    <Detail label="Bắp nước">{dinhDangTien(food)}</Detail>
    <Detail label="Tổng hóa đơn" total>{dinhDangTien(tickets + food)}</Detail>
    {children}
  </aside>;
}

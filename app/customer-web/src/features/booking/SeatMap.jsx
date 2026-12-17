import React from 'react';
import { dinhDangTien, gomGheTheoHang } from '../../utils/datVeHelpers';

const status = { 1: ['holding', 'đang giữ'], 2: ['sold', 'đã bán'], 3: ['maintenance', 'bảo trì'] };
export default function SeatMap({ seats, selected, conflict, unavailable, busy, toggle }) {
  return <div className="seat-map">
    <div className="screen-line">Màn hình</div>
    <div className="seat-matrix-scroll" role="region" aria-label="Sơ đồ ghế" tabIndex={0}><div id="seat-matrix" className="seat-matrix">
      {gomGheTheoHang(seats).map(({ hang, ghe }) => <div key={hang} className="seat-row seat-row-live">
        <span className="row-code">{hang}</span><div className="seat-row-cells">{ghe.map(seat => {
          const [type, label] = status[seat.trangThaiGhe] ?? ['', ''];
          const picked = selected.includes(seat.maGhe);
          const style = [seat.loaiGhe === 'VIP' ? 'vip' : '', seat.loaiGhe === 'Đôi' ? 'couple' : '', type,
            picked ? 'selected' : '', conflict.includes(seat.maGheHienThi) ? 'conflict' : ''].join(' ');
          return <button type="button" className={'seat ' + style} key={seat.maGhe} disabled={busy || unavailable || (Boolean(type) && !(type === 'holding' && picked))}
            aria-pressed={picked} aria-label={[seat.maGheHienThi, seat.loaiGhe, dinhDangTien(seat.giaGhe), label].filter(Boolean).join(', ')}
            onClick={() => toggle(seat.maGhe)}>{seat.maGheHienThi}</button>;
        })}</div>
      </div>)}
    </div>
    </div>
    <div className="seat-legend" aria-label="Chú thích ghế">
      {[['', 'Ghế thường'], ['vip', 'Ghế VIP'], ['couple', 'Ghế Đôi (1 vé)'], ['selected', 'Đang chọn'], ['holding', 'Đang giữ'], ['sold', 'Đã bán'], ['maintenance', 'Bảo trì']].map(([tone, label]) =>
        <span className="legend-cell" key={label}><span className={'legend-dot' + (tone ? ' legend-' + tone : '')} aria-hidden="true" /> {label}</span>)}
    </div>
  </div>;
}

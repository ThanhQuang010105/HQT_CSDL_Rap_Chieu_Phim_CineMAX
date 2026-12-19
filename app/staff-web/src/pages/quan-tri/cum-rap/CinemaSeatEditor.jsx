import React, { useRef, useState } from 'react';
import { assignSeatKind, rectangleSeats, seatKinds } from './seatLayout';

export default function CinemaSeatEditor({ rows, onChange, disabled }) {
  const [selected, setSelected] = useState(new Set());
  const drag = useRef(null);
  const anchor = useRef(null);
  const moved = useRef(false);
  const counts = { 'Thường': 0, VIP: 0, 'Đôi': 0 };
  rows.forEach(row => row.types.slice(0, Number(row.soGhe)).forEach(type => counts[type]++));
  function start(event, row, col) {
    moved.current = false;
    if (disabled || event.button !== 0 || event.pointerType === 'touch') return;
    drag.current = { row, col, base: event.ctrlKey || event.metaKey ? selected : new Set() };
  }
  function enter(event, row, col) {
    if (disabled || !drag.current || !(event.buttons & 1)) return;
    if (drag.current.row === row && drag.current.col === col) return;
    moved.current = true;
    setSelected(new Set([...drag.current.base, ...rectangleSeats(rows, drag.current, { row, col })]));
  }
  function click(event, row, col) {
    if (disabled) return;
    const key = rows[row].hang + (col + 1);
    if (moved.current && event.detail !== 0) { moved.current = false; return; }
    if (event.shiftKey && anchor.current) setSelected(new Set([...selected, ...rectangleSeats(rows, anchor.current, { row, col })]));
    else setSelected(old => { const next = new Set(old); if (next.has(key)) next.delete(key); else next.add(key); return next; });
    anchor.current = { row, col };
  }
  return <section className="cinema-room-preview cinema-seat-editor" aria-label="Xem trước sơ đồ ghế">
    <header><h3>Phân loại ghế trên sơ đồ</h3><span>Chọn từng ghế hoặc kéo chuột để chọn vùng</span></header>
    <div className="cinema-seat-tools">
      <div className="cinema-seat-selection" role="status" aria-live="polite"><span>{selected.size ? <>Đã chọn <strong>{selected.size} ghế</strong></> : 'Chọn ghế để gán loại'}</span>
        <button type="button" disabled={disabled || !selected.size} onClick={() => setSelected(new Set())}>Bỏ chọn</button>
      </div>
      <div className="cinema-seat-kind-actions" role="group" aria-label="Gán loại cho ghế đang chọn">{seatKinds.map(kind => <button type="button" key={kind}
        disabled={disabled || !selected.size} onClick={() => onChange(assignSeatKind(rows, selected, kind))}>
        <i className={'cinema-room-seat ' + (kind === 'VIP' ? 'vip' : kind === 'Đôi' ? 'couple' : '')} aria-hidden="true" />Gán {kind}
      </button>)}</div>
    </div>
    <div className="cinema-room-preview-scroll"><div className="cinema-room-stage">
      <div className="cinema-room-screen"><span>MÀN HÌNH</span></div>
      <div className="cinema-room-seat-rows" onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; moved.current = false; }}>
        {rows.map((row, rowIndex) => <div key={row.hang} className="cinema-room-preview-row"><strong>{row.hang}</strong>
          <div className="cinema-room-seat-group">{Array.from({ length: Math.min(40, Math.max(0, Number(row.soGhe) || 0)) }, (_, col) => {
            const type = row.types[col] || 'Thường', key = row.hang + (col + 1);
            return <button type="button" key={col} disabled={disabled} aria-label={key + ' · ' + type} aria-pressed={selected.has(key)}
              className={'cinema-room-seat ' + (type === 'Đôi' ? 'couple' : type === 'VIP' ? 'vip' : '')} title={key + ' · ' + type}
              onPointerDown={event => start(event, rowIndex, col)} onPointerEnter={event => enter(event, rowIndex, col)}
              onClick={event => click(event, rowIndex, col)} onDragStart={event => event.preventDefault()}>{key}</button>;
          })}</div><strong aria-hidden="true">{row.hang}</strong></div>)}
      </div>
    </div></div>
    <footer className="cinema-room-legend" aria-label="Chú thích loại ghế">{seatKinds.map(kind => <span key={kind}>
      <i className={'cinema-room-seat ' + (kind === 'VIP' ? 'vip' : kind === 'Đôi' ? 'couple' : '')} aria-hidden="true" />{kind} <strong>{counts[kind]}</strong>
    </span>)}</footer>
    <p className="cinema-seat-help">Bấm lại để bỏ chọn. Shift + bấm để chọn một vùng. Ghế đôi vẫn tính là một vị trí, một vé.</p>
  </section>;
}

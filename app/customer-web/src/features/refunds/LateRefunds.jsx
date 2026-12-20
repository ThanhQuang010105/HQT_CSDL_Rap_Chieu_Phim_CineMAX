import React, { useEffect, useRef, useState } from 'react';
import { goiKhach } from '../../api/khach';
import { dinhDangTien } from '../../utils/datVeHelpers';
import { docMaPhieu } from '../../utils/maPhieu';

function Results({ data }) {
  if (!data) return null;
  if (data.message) return <p>{data.message}</p>;
  if (!data.length) return <p>Chưa có giao dịch trễ được tiếp nhận hoàn.</p>;
  return data.map(row => <article key={row.maGiaoDich}>
    <strong>PD-{row.maDatVe} · {row.trangThai}</strong>
    <p>{dinhDangTien(row.soTienDaThu)} · {row.phuongThuc} · {row.maGiaoDich}</p>
    {Object.entries({ 'Tiếp nhận': row.thoiGianTiepNhan, 'Duyệt': row.thoiGianDuyet, 'Hoàn': row.thoiGianHoan })
      .map(([label, date]) => date && <p key={label}>{label} · {date.replace('T', ' ')}</p>)}
  </article>);
}

export default function LateRefunds({ member = false }) {
  const [data, setData] = useState(null);
  const version = useRef(0);
  useEffect(() => {
    const request = ++version.current;
    if (member) goiKhach('datve/hoan-tre').then(rows => {
      if (request === version.current) setData(rows);
    }).catch(err => { if (request === version.current) setData({ message: err.message }); });
    return () => { version.current = request + 1; };
  }, [member]);

  async function lookup(event) {
    event.preventDefault();
    const fields = event.currentTarget.elements;
    const id = docMaPhieu(fields.phieu.value);
    if (!id) { setData({ message: 'Mã phiếu không hợp lệ.' }); return; }
    const request = ++version.current;
    setData({ message: 'Đang tra cứu…' });
    try {
      const rows = await goiKhach('datve/hoan-tre/' + id, { dienThoai: fields.sdt.value });
      if (request === version.current) setData(rows);
    } catch (error) {
      if (request === version.current) setData({ message: error.status === 403
        ? 'Không tìm thấy khoản hoàn có thể xem từ phiên này. Kiểm tra mã phiếu và số điện thoại hoặc liên hệ quầy.' : error.message });
    }
  }

  if (member) return <section id="member-late-refunds" className="surface hoan-tre">
    <h2>Lịch sử hoàn tiền</h2><p>Khoản thu trễ được hoàn về giao dịch gốc, gồm cả tiền món đã thu.</p>
    <div role="status"><Results data={data} /></div>
  </section>;
  return <form className="surface hoan-tre" onSubmit={lookup} onInput={() => { version.current++; setData(null); }}>
    <h2>Tra cứu hoàn tiền giao dịch trễ</h2>
    <p>Dùng trình duyệt đã thanh toán trong vòng 30 ngày. Nếu mất cookie, hãy liên hệ quầy để xác minh.</p>
    <label className="field">Mã phiếu<input name="phieu" placeholder="PD-123" required /></label>
    <label className="field">Số điện thoại đặt vé<input type="tel" name="sdt" placeholder="Số điện thoại đã đặt vé" pattern="0[0-9]{9}" required /></label>
    <button className="btn-action btn-primary cinema-cta">Tra cứu hoàn tiền</button><div role="status"><Results data={data} /></div>
  </form>;
}

import React, { useEffect, useState } from 'react';
import { goiKhach } from '../../api/khach';
import { dinhDangTien, taoKhoaMucDichVu } from '../../utils/datVeHelpers';
import ConcessionMenu from './ConcessionMenu';
import { coTheThem } from './gioMon';

function Draft({ menu }) {
  const [quantities, setQuantities] = useState(new Map());
  const keys = menu.map(item => taoKhoaMucDichVu(item));
  const counts = keys.map(key => quantities.get(key) || 0);
  const limits = coTheThem(menu, counts);
  const canAdd = new Map(keys.map((key, i) => [key, limits[i]]));
  const total = menu.reduce((sum, item, i) => sum + item.donGia * counts[i], 0);
  function adjust(key, delta) {
    if (delta > 0 && !canAdd.get(key)) return;
    setQuantities(new Map(quantities).set(key, Math.max(0, (quantities.get(key) || 0) + delta)));
  }
  return <>
    {menu.length ? <ConcessionMenu state={{ menu, quantities }} remaining={true} onQuantity={adjust} canAdd={canAdd} />
      : <p>Rạp chưa có món để bán.</p>}
    <strong aria-live="polite">Tạm tính · {dinhDangTien(total)}</strong>
  </>;
}

export default function StandaloneConcessions() {
  const [cinemas, setCinemas] = useState(null);
  const [id, setId] = useState('');
  const [menu, setMenu] = useState(null);
  const [error, setError] = useState('');
  const [revision, retry] = useState(0);
  useEffect(() => {
    if (!id && cinemas) return;
    let active = true;
    goiKhach('datve/mon-rieng/rap' + (id ? '/' + id : '')).then(data => {
      if (!active) return;
      if (id) setMenu(data.danhSachMon);
      else setCinemas(data);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [cinemas, id, revision]);
  return <section className="view-panel active"><h1>Bắp nước &amp; combo</h1>
    <div className="surface mon-rieng">
      <p>Đặt món riêng trực tuyến tạm thời chưa mở. Bạn có thể mua tại quầy hoặc thêm món khi đặt vé. Giỏ này chưa giữ hàng.</p>
      <label className="field">Rạp nhận món<select id="rap-nhan-mon" value={id}
        onChange={e => { setMenu(null); setError(''); setId(e.target.value); }}>
        <option value="">Chọn rạp</option>
        {cinemas?.map(row => <option key={row.maCumRap} value={row.maCumRap}>{row.tenCumRap}</option>)}
      </select></label>
      {error ? <p role="alert">{error} <button className="btn-action btn-ghost" onClick={() => { setError(''); retry(n => n+1); }}>Thử lại</button></p>
        : !cinemas || (id && !menu) ? <p role="status">Đang tải danh mục…</p>
        : !cinemas.length ? <p>Chưa có rạp.</p> : menu && <Draft key={id} menu={menu} />}
      <button className="btn-action btn-primary" disabled>Đặt món riêng</button>
    </div>
  </section>;
}

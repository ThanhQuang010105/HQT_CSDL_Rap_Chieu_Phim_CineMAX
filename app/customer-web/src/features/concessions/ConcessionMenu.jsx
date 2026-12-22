import React, { useState } from 'react';
import { assetUrl } from '../../api/banner';
import { dinhDangTien, taoKhoaMucDichVu } from '../../utils/datVeHelpers';
import './concessionInteractions.css';

function ProductImage({ item }) {
  const [failed, setFailed] = useState(false);
  const src = assetUrl(item.objectKey);
  return <div className="booking-product-image">{src && !failed
    ? <img src={src} alt={item.ten} loading="lazy" onError={() => setFailed(true)} />
    : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-label="Chưa có ảnh"><path d="m12 3 9 5v8l-9 5-9-5V8Zm0 9 9-4M12 12 3 8m9 4v9" /></svg>}
  </div>;
}

export default function ConcessionMenu({ state, remaining, onQuantity, canAdd, showStock = false }) {
  const categories = [...new Set(state.menu.map(item => item.maCombo != null ? 'Combo bắp nước' : item.loaiSanPham || 'Sản phẩm khác'))];
  const groups = [...categories.filter(group => group === 'Combo bắp nước'), ...categories.filter(group => group !== 'Combo bắp nước')];
  return <div id="booking-menu" className="booking-concession-groups">
    {state.committed ? <>
      <p className="hold-note">Đã chốt đơn DH-{state.committed.maDonHang}</p>
      <div className="booking-concession-grid">{state.committed.lines.map(item =>
        <article className="booking-product" key={item.code}><h3>{item.name}</h3><p>{item.quantity} × {dinhDangTien(item.price)}</p></article>)}</div>
    </> : state.loading ? <p role="status">Đang tải danh mục bắp nước tại rạp…</p>
      : !state.menu.length ? <p className="booking-empty-menu">Rạp chưa có món bắp nước để chọn. Bạn có thể tiếp tục thanh toán vé.</p>
      : groups.map(group => <section key={group} className="booking-concession-group">
        <h3>{group}</h3>
        <div className="booking-concession-grid">{state.menu.filter(item => (item.maCombo != null ? 'Combo bắp nước' : item.loaiSanPham || 'Sản phẩm khác') === group).map(item => {
          const key = taoKhoaMucDichVu(item);
          const quantity = state.quantities.get(key) || 0;
          const available = Math.min(99, Math.max(0, Number(item.soLuongCoTheBan) || 0));
          return <article className="booking-product" key={key}>
            <ProductImage item={item} />
            <div className="booking-product-body"><h4>{item.ten}</h4>
              {item.thanhPhan?.length > 0 && <p className="booking-product-description">{item.thanhPhan.map(part => part.soLuongCan + ' ' + part.tenSanPham).join(' + ')}</p>}
              <strong className="booking-product-price">{dinhDangTien(item.donGia)}</strong>
              {showStock && <span className="booking-product-stock">{available ? 'Còn ' + available : 'Hết hàng'}</span>}
              <div className="quantity concession-quantity">
                <button type="button" aria-label={'Bớt ' + item.ten} disabled={state.submitting || !quantity || !remaining} onClick={() => onQuantity(key, -1)}>−</button>
                <output aria-label={'Số lượng ' + item.ten}>{quantity}</output>
                <button type="button" aria-label={'Thêm ' + item.ten} disabled={state.submitting || quantity >= available || !remaining || canAdd?.get(key) === false} onClick={() => onQuantity(key, 1)}>+</button>
              </div>
            </div>
          </article>;
        })}</div>
      </section>)}
  </div>;
}

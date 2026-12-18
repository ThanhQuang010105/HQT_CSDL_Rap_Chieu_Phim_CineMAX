import React from 'react';
import { dinhDangTien } from '../../utils/datVeHelpers';

export default function TicketSelection({ map, cards, cardId, setCardId, quantity, setQuantity, limit, locked, quantityLocked = locked, minimum = 1 }) {
  const types = [{ id: '', name: 'Vé tiêu chuẩn', rate: 0 }, ...cards.map(card => ({
    id: String(card.maThe), name: card.tenLoaiThe, rate: Number(card.tyLeGiam) || 0,
  }))];
  return <section className="ticket-selection" aria-labelledby="ticket-selection-title">
    <h2 id="ticket-selection-title">Chọn loại vé</h2>
    <p className="booking-session-info">{map.tenCumRap} · {map.tenPhong} · {map.loaiPhong}</p>
    <div className="ticket-type-list" role="group" aria-label="Loại vé và ưu đãi">
      {types.map(type => <label className={'ticket-type' + (cardId === type.id ? ' is-selected' : '')} key={type.id}>
        <input type="radio" name="ticket-type" value={type.id} checked={cardId === type.id}
          disabled={locked} onChange={() => setCardId(type.id)} />
        <span><strong>{type.name}</strong><small>Giá ghế thường</small>
          <span className="ticket-type-price">{dinhDangTien(Number(map.giaVeCoBan) - Math.round(Number(map.giaVeCoBan) * type.rate))}</span>
        </span>
      </label>)}
    </div>
    <div className="ticket-count-row"><span>Số lượng vé</span>
      <div className="quantity ticket-quantity">
        <button type="button" aria-label="Giảm số lượng vé" disabled={quantityLocked || quantity <= minimum} onClick={() => setQuantity(quantity - 1)}>−</button>
        <output aria-label="Số lượng vé">{quantity}</output>
        <button type="button" aria-label="Tăng số lượng vé" disabled={quantityLocked || quantity >= limit} onClick={() => setQuantity(quantity + 1)}>+</button>
      </div>
    </div>
    <p className="booking-ticket-note">Chọn đúng {quantity} ghế. Giá ghế VIP và ghế đôi được hiển thị khi chọn ghế. Ưu đãi theo thẻ áp dụng cho vé trong phiếu.</p>
  </section>;
}

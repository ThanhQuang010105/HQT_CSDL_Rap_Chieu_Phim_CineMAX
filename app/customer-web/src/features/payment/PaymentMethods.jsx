import React from 'react';
import './checkout.css';

export const paymentMethods = { momo: 'Ví MoMo', vnpay: 'VNPAY-QR', card: 'Thẻ Visa / Mastercard', counter: 'Thanh toán tại quầy vé' };

function PaymentMethodIcon({ method }) {
  if (method === 'momo') return <span className="payment-method-momo" aria-hidden="true">mo<br />mo</span>;
  return <svg className="payment-method-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {method === 'vnpay' ? <><path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6" /><path d="M7 7h3v3H7zm7 0h3v3h-3zM7 14h3v3H7zm7 0h3v3h-3z" /></>
      : method === 'counter' ? <><path d="M3 10h18v11H3zM2 10l3-7h14l3 7M8 14h8v7" /><path d="M7 3v7m5-7v7m5-7v7" /></>
        : <><rect x="2" y="4" width="20" height="16" rx="3" /><path d="M2 9h20M6 15h4" /></>}
  </svg>;
}

export default function PaymentMethods({ value, onChange, disabled, inputRef, includeCounter = true }) {
  return <fieldset id="booking-payment" className="payment-methods" disabled={disabled}>
    <legend className="sr-only">Chọn phương thức thanh toán</legend>
    {Object.entries(paymentMethods).filter(([key]) => includeCounter || key !== 'counter').map(([key, title], index) => <label className="payment-method" key={key}>
      <input type="radio" name="payment-method" value={key} checked={value === key} ref={index === 0 ? inputRef : undefined} onChange={() => onChange(key)} />
      <PaymentMethodIcon method={key} />
      <span>{key === 'counter' ? title : 'Thanh toán qua ' + title}</span>
      <span className="payment-method-check" aria-hidden="true" />
    </label>)}
  </fieldset>;
}

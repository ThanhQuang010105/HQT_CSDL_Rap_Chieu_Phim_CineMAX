import React from 'react';
import './checkout.css';

export default function CheckoutProgress({ step }) {
  return <ol className="checkout-progress" aria-label="Tiến trình thanh toán">
    {['Thông tin khách hàng', 'Thanh toán', 'Thông tin vé phim'].map((label, index) =>
      <li key={label} className={index + 1 < step ? 'is-complete' : undefined}
        aria-current={index + 1 === step ? 'step' : undefined}><span>{index + 1}</span>{label}</li>)}
  </ol>;
}

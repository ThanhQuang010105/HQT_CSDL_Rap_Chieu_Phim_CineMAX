import React from 'react';
import CheckoutProgress from './CheckoutProgress';

export default function CheckoutLayout({ step, steps, summary, children, id, className = '', title = 'Trang thanh toán' }) {
  return <section className={'view-panel active checkout-page ' + className} id={id}>
    <h1>{title}</h1>
    <CheckoutProgress step={step} steps={steps} />
    <div className="checkout-workspace">
      <div className="checkout-contact">{children}</div>
      {summary}
    </div>
  </section>;
}

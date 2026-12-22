import React from 'react';

export default function Card({ className = '', children }) {
  return <section className={'rounded-xl border border-line bg-white p-6 ' + className}>{children}</section>;
}

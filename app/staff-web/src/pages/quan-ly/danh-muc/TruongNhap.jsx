import React from 'react';

export default function TruongNhap({ name, label, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {error && <p id={name + '-loi'} className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

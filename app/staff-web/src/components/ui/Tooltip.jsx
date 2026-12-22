import React from 'react';

export default function Tooltip({ tone, className = '', children, ...props }) {
  const colors = tone === 'danger' ? 'border border-danger/20 bg-danger-soft text-xs text-danger' : 'bg-navy text-sm leading-5 text-white';
  return (
    <span role="tooltip" className={'block break-words rounded-lg px-3 py-2 font-medium shadow-sm ' + colors + ' ' + className} {...props}>
      {children}
    </span>
  );
}

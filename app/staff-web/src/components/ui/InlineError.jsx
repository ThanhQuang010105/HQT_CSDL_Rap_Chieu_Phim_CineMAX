import React from 'react';

export default function InlineError({ children, className = '' }) {
  return (
    <div role="alert" className={'rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger ' + className}>
      {children}
    </div>
  );
}

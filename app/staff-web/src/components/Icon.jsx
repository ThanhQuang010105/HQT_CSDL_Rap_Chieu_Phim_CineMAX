import React from 'react';

const ICONS = {
  shieldCheck: <><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z" /><path d="m8 12 3 3 5-6" /></>,
  loader: <path d="M20 12a8 8 0 1 1-5-7.4" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V6a4 4 0 0 1 8 0v4" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="m3 3 18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a20 20 0 0 1-3 3.9M6.3 6.3A21 21 0 0 0 2 12s3.5 7 10 7a11 11 0 0 0 5.7-1.7M10 10a3 3 0 0 0 4 4" /></>,
  doc: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 10h8M8 14h5" /></>,
  grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
  bars: <><rect x="4" y="12" width="4" height="8" rx="1" fill="currentColor" /><rect x="10" y="5" width="4" height="15" rx="1" fill="currentColor" /><rect x="16" y="9" width="4" height="11" rx="1" fill="currentColor" /></>,
  ticket: <><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 8v1.5M14 11.2v1.6M14 14.5V16" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  key: <><circle cx="7.5" cy="12" r="3" /><path d="M10.5 12H21M18 12v3" /></>,
  sliders: <><path d="M4 8h3M11 8h9M4 16h9M17 16h3" /><circle cx="9" cy="8" r="2" /><circle cx="15" cy="16" r="2" /></>,
  door: <><rect x="6" y="3" width="12" height="18" rx="1.5" /><circle cx="14.5" cy="12" r="1" fill="currentColor" /></>,
  seat: <><path d="M7 11V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4" /><path d="M5 11h14a1 1 0 0 1 1 1v5H4v-5a1 1 0 0 1 1-1z" /><path d="M7 17v2M17 17v2" /></>,
  logout: <><path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" /><path d="M16 8l4 4-4 4M20 12H9" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  imagePlus: <><path d="M12 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18 3v6m-3-3h6M3 16l4-4 4 4 4-4 6 6" /><circle cx="8" cy="8" r="1" /></>,
  edit: <><path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11z" /></>,
  sort: <path d="m8 9 4-4 4 4m-8 6 4 4 4-4" />,
  arrowUp: <path d="m6 10 6-6 6 6m-6-6v16" />,
  arrowDown: <path d="m6 14 6 6 6-6m-6 6V4" />,
  calendar: <><rect x="4" y="6" width="16" height="15" rx="2" /><path d="M8 3v5m8-5v5M4 11h16" /></>,
  download: <path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4" />,
  minus: <path d="M5 12h14" />,
  arrowRight: <path d="M5 12h14m-6-6 6 6-6 6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  warning: <><path d="M10.3 4.8a2 2 0 0 1 3.4 0l7 12A2 2 0 0 1 19 20H5a2 2 0 0 1-1.7-3.2z" /><path d="M12 9v4m0 3h.01" /></>,
  note: <path d="M20 11.5a8 8 0 0 1-8 8 8.1 8.1 0 0 1-3.3-.7L4 20l1.2-4.7A8 8 0 1 1 20 11.5Z" />,
  refresh: <path d="M20 4v5h-5M4 20v-5h5M20 9a8 8 0 0 0-14-3M4 15a8 8 0 0 0 14 3" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7" />,
  cancel: <><circle cx="12" cy="12" r="8.5" /><path d="m9 9 6 6m0-6-6 6" /></>,
  payment: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18M7 15h3" /></>,
  newReceipt: <path d="M13 20H6V4h8l4 4v6m-4-10v4h4m0 8v6m-3-3h6" />,
  printer: <path d="M7 8V4h10v4m-10 8H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 13h10v7H7zm10-2h1" />,
  save: <><path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M7 3v6h10V3M7 21v-7h10v7" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  checkCircle: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
  package: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9m-4-15.75 8 4.5" /></>,
  register: <><rect x="3" y="14" width="18" height="7" rx="2" /><path d="m5 14 2-5h10l2 5m-9-5V6m-3 0h6V3H7zm3 12h4" /></>,
  handoff: <><path d="M5 9h14l1 12H4L5 9zm4 0V6a3 3 0 0 1 6 0v3m-6 6 2 2 4-4" /></>,
  popcorn: <><path d="M5 9h14l-2 12H7L5 9zm4 0 1 12m5-12-1 12M6 9a3 3 0 0 1 3-4 3 3 0 0 1 6 0 3 3 0 0 1 3 4" /></>,
  drink: <><path d="M5 8h14m-12 0 1.5 13h7L17 8m-5 0 2-5h4M8 13h8" /></>,
  snack: <><path d="M5 11h14l-2 10H7L5 11zm2 0V5h3v6m0 0V3h3v8m0 0V6h3v5m0 0V4h2v7" /></>,
  bag: <><path d="M5 8h14l1 13H4L5 8zm4 1V6a3 3 0 0 1 6 0v3m-6 6h6" /></>,
  combo: <><path d="M3 9h10l-1.5 12h-7L3 9zm2 0a2.5 2.5 0 0 1 2.5-4 2.5 2.5 0 0 1 4.5 4m3-1h7m-6 0 1 11h3l1-11m-3 0 1.5-5H22" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  cash: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01m12 0h.01" /></>,
  qr: <path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h3v3h3m-6 3h3m3 0h.01m0-6h.01" />,
  login: <path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5m-3-12 4 4-4 4M4 12h10" />,
};

export default function Icon({ name, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
      strokeLinejoin="round" className={'shrink-0 ' + className} aria-hidden="true">
      {ICONS[name] || ICONS.doc}
    </svg>
  );
}

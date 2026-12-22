import React from 'react';
import { dangBan } from './sanPham';

export default function NhanTrangThai({ trangThai }) {
  const mau = trangThai === dangBan ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700';
  return <span className={'inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ' + mau}>{trangThai}</span>;
}

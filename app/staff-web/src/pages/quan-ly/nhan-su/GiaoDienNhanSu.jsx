import React from 'react';
import Icon from '../../../components/Icon';
import InlineError from '../../../components/ui/InlineError';
import SkeletonDanhMuc from '../danh-muc/SkeletonDanhMuc';
import { kieuNutPhu, kieuOQuanLy } from '../kho/giaoDienKho';

export const loaiNhanVien = ['Bán vé', 'Dịch vụ', 'Soát vé', 'Kỹ thuật', 'Quản lý'];
export const oNhap = kieuOQuanLy + ' w-full min-w-0';
export const cot = 'px-4 py-2.5';
export const dong = 'border-t border-line hover:bg-canvas/60';
export const maNhanVien = id => 'NV' + String(id).padStart(3, '0');
export const ngayViet = iso => iso?.slice(0, 10).split('-').reverse().join('/') ?? '—';

export function TimNhanVien({ value, onChange }) {
  return <label className="relative block min-w-0 flex-1 sm:min-w-56">
    <span className="sr-only">Tìm theo mã hoặc tên nhân viên</span>
    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" /></span>
    <input className={oNhap + ' pl-9'} type="search" value={value} maxLength={100}
      onChange={event => onChange(event.target.value)} placeholder="Tìm theo mã hoặc tên nhân viên…" />
  </label>;
}

export function NhanTrangThai({ value }) {
  const tone = ['Đang làm', 'Đã duyệt', 'Hoàn thành', 'Đã chốt'].includes(value) ? 'bg-emerald-50 text-emerald-800'
    : ['Chờ duyệt', 'Chờ xác nhận', 'Dự tính'].includes(value) ? 'bg-amber-50 text-amber-800'
      : value === 'Từ chối' ? 'bg-danger-soft text-danger' : 'bg-slate-100 text-slate-700';
  return <span className={'inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ' + tone}>{value}</span>;
}

export function BangNhanSu({ headers, data, empty, label, children }) {
  return <>
    {data.error && <div className="space-y-3 p-4">
      <InlineError>{data.error}</InlineError>
      <button type="button" className={kieuNutPhu} onClick={data.reload}>Thử lại</button>
    </div>}
    <div className="overflow-x-auto" aria-busy={data.loading}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-canvas text-xs font-semibold text-muted"><tr>
          {headers.map(([key, name]) => <th key={key} scope="col" className={cot + ' whitespace-nowrap'}>{name}</th>)}
        </tr></thead>
        <tbody>
          {data.loading ? <SkeletonDanhMuc cot={headers.map(([key]) => key)} soDong={5} />
            : children ?? (!data.error && <tr><td colSpan={headers.length} className="px-4 py-10 text-center text-muted">{empty}</td></tr>)}
        </tbody>
      </table>
    </div>
  </>;
}

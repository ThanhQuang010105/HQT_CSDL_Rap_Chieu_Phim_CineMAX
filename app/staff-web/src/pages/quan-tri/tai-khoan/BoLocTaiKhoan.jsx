import React from 'react';
import Icon from '../../../components/Icon';
import { dialogSecondary } from '../../../components/ui/Dialog';
import { kieuOQuanLy } from '../../quan-ly/kho/giaoDienKho';
import { cacTrangThai } from './giaoDienTaiKhoan';

export default function BoLocTaiKhoan({ query, onQuery, status, onStatus, filters, onFilter, data, counts, loading, onReload }) {
  const loai = [...new Set((data ?? []).map(n => n.loaiNV))].sort((a, b) => a.localeCompare(b, 'vi'));
  const rap = [...new Set((data ?? []).map(n => n.tenCumRap).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const select = (name, label, options) => <label className="min-w-0">
    <span className="sr-only">{label}</span>
    <select value={filters[name]} onChange={e => onFilter(name, e.target.value)} className={kieuOQuanLy + ' w-full pr-8'}>
      <option value="">{label}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  </label>;
  return <div className="space-y-3 border-b border-line p-4">
    <div className="grid grid-cols-2 items-center gap-2 xl:flex">
      <label className="relative col-span-2 min-w-0 xl:flex-1">
        <span className="sr-only">Tìm nhân viên</span>
        <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
        <input type="search" maxLength={100} value={query} onChange={e => onQuery(e.target.value)}
          placeholder="Tìm tên, mã nhân viên hoặc tên đăng nhập..." className={kieuOQuanLy + ' w-full pl-9'} />
      </label>
      {select('loai', 'Tất cả loại nhân viên', loai.map(v => [v, v]))}
      {select('rap', 'Tất cả cụm rạp', [...rap.map(v => [v, v]), ['chua-gan', 'Chưa gán cụm']])}
      {select('lamViec', 'Tất cả trạng thái làm việc', [['Đang làm', 'Đang làm'], ['Nghỉ việc', 'Đã nghỉ việc']])}
      <button type="button" disabled={loading} aria-label="Làm mới danh sách" title="Làm mới danh sách"
        onClick={onReload} className={dialogSecondary + ' w-11 shrink-0 !px-0'}>
        <Icon name="refresh" className={'h-4 w-4 ' + (loading ? 'motion-safe:animate-spin' : '')} />
      </button>
    </div>
    <div role="group" aria-label="Trạng thái tài khoản" className="flex flex-wrap gap-1.5">
      {cacTrangThai.map(([value, text]) => <button key={value} type="button" aria-pressed={status === value}
        onClick={() => onStatus(value)}
        className={'inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ' +
          (status === value ? 'bg-brand text-white' : 'bg-canvas text-muted hover:bg-surface hover:text-ink')}>
        {text}<span className={'rounded px-1.5 py-0.5 text-xs tabular-nums ' + (status === value ? 'bg-white/15' : 'bg-white')}>
          {data ? counts[value] : '—'}
        </span>
      </button>)}
    </div>
  </div>;
}

import React from 'react';
import Icon from '../../../components/Icon';
import { dialogSecondary } from '../../../components/ui/Dialog';
import { dangBan, ngungBan, oNhap } from './sanPham';

const so = new Intl.NumberFormat('vi-VN');
const cacTrangThai = [['', 'Tất cả'], [dangBan, dangBan], [ngungBan, ngungBan]];

export default function BoLocDanhMuc({
  tuKhoa, onTim, onReload, loading, error, items, trangThaiLoc, onTrangThaiLoc, soKetQua,
  nhanTimKiem, placeholder, donVi, children,
}) {
  const dangBanCount = items.filter(sp => sp.trangThai === dangBan).length;
  const soLuong = { '': items.length, [dangBan]: dangBanCount, [ngungBan]: items.length - dangBanCount };
  return (
    <div className="space-y-3 border-b border-line px-3 py-3 sm:px-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-center">
        <label className={'relative min-w-0 sm:w-full sm:max-w-md ' + (children ? 'col-span-2' : '')}>
          <span className="sr-only">{nhanTimKiem}</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
          <input type="search" name="tuKhoa" maxLength={100} placeholder={placeholder} value={tuKhoa}
            onChange={event => onTim(event.target.value)} className={oNhap + ' pl-9'} />
        </label>
        {children}
        <button type="button" onClick={onReload} disabled={loading} aria-label="Làm mới danh sách"
          title="Làm mới danh sách" className={dialogSecondary + ' w-11 !px-0'}>
          <Icon name="refresh" className={loading ? 'h-4 w-4 motion-safe:animate-spin' : undefined} />
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Lọc nhanh theo trạng thái bán" className="flex flex-wrap gap-1.5">
          {cacTrangThai.map(([ma, nhan]) => (
            <button key={ma} type="button" aria-pressed={trangThaiLoc === ma} onClick={() => onTrangThaiLoc(ma)}
              className={'min-h-11 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:px-3 sm:text-sm ' +
                (trangThaiLoc === ma ? 'border-brand/30 bg-brand/10 text-brand' : 'border-line bg-canvas text-muted hover:border-brand/25 hover:text-ink')}>
              {nhan} ({loading || error ? '—' : so.format(soLuong[ma])})
            </button>
          ))}
        </div>
        <p role="status" className="text-xs text-muted">
          {loading ? 'Đang tải…' : error ? 'Chưa tải được danh sách' : `${so.format(soKetQua)} ${donVi}`}
        </p>
      </div>
    </div>
  );
}

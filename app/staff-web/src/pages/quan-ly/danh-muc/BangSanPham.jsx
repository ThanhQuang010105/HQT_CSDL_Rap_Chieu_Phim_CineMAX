import React, { useState } from 'react';
import Card from '../../../components/Card';
import Icon from '../../../components/Icon';
import InlineError from '../../../components/ui/InlineError';
import { dialogSecondary } from '../../../components/ui/Dialog';
import TenRutGon from '../../../components/ui/TenRutGon';
import AnhSanPham from './AnhSanPham';
import NhanTrangThai from './NhanTrangThai';
import { dangBan, hienThiGiaBan, loaiSanPham, ngungBan, oNhap, soSanhGiaBan } from './sanPham';

const so = new Intl.NumberFormat('vi-VN');
const theoTen = new Intl.Collator('vi-VN');
const cacTrangThai = [['', 'Tất cả'], [dangBan, dangBan], [ngungBan, ngungBan]];

function BoLoc({ filters, onFilter, onReload, loading, error, items, trangThaiLoc, onTrangThaiLoc, soKetQua }) {
  const thayDoi = event => onFilter({ ...filters, [event.target.name]: event.target.value });
  const dangBanCount = items.filter(sp => sp.trangThai === dangBan).length;
  const soLuong = { '': items.length, [dangBan]: dangBanCount, [ngungBan]: items.length - dangBanCount };
  return (
    <div className="space-y-3 border-b border-line px-3 py-3 sm:px-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-center">
        <label className="relative col-span-2 min-w-0 sm:w-full sm:max-w-md">
          <span className="sr-only">Tìm theo mã hoặc tên sản phẩm</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
          <input type="search" name="tuKhoa" maxLength={100} placeholder="Tìm tên hoặc mã sản phẩm…" value={filters.tuKhoa}
            onChange={thayDoi} className={oNhap + ' pl-9'} />
        </label>
        <select aria-label="Lọc loại sản phẩm" name="loaiSanPham" value={filters.loaiSanPham} onChange={thayDoi} className={oNhap + ' sm:w-40'}>
          <option value="">Tất cả loại</option>
          {Object.entries(loaiSanPham).map(([ma, ten]) => <option key={ma} value={ma}>{ten}</option>)}
        </select>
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
          {loading ? 'Đang tải…' : error ? 'Chưa tải được danh sách' : `${so.format(soKetQua)} sản phẩm`}
        </p>
      </div>
    </div>
  );
}

function TieuDeSapXep({ label, field, sort, onSort, alignRight = false }) {
  const active = sort.field === field;
  const icon = !active ? 'sort' : sort.direction === 'ascending' ? 'arrowUp' : 'arrowDown';
  return (
    <th scope="col" aria-sort={active ? sort.direction : undefined}
      className={'whitespace-nowrap px-3 ' + (alignRight ? 'text-right' : '')}>
      <button type="button" onClick={() => onSort(field)}
        className="inline-flex min-h-11 items-center gap-1 rounded font-semibold hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
        {label}<Icon name={icon} className="h-3.5 w-3.5" />
      </button>
    </th>
  );
}

export default function BangSanPham({
  items, filters, onFilter, onReload, loading, error, selected, onSelect, busy, trangThaiLoc, onTrangThaiLoc,
}) {
  const [sort, setSort] = useState({ field: 'ten', direction: 'ascending' });
  const visible = items.filter(sp => !trangThaiLoc || sp.trangThai === trangThaiLoc);
  visible.sort((a, b) => {
    const order = sort.field === 'ten' ? theoTen.compare(a.tenSanPham, b.tenSanPham) : soSanhGiaBan(a, b);
    return (sort.direction === 'ascending' ? order : -order) || a.maSanPham - b.maSanPham;
  });
  const onSort = field => setSort(current => ({
    field, direction: current.field === field && current.direction === 'ascending' ? 'descending' : 'ascending',
  }));
  return (
    <Card className="min-w-0 self-start !p-0">
      <BoLoc {...{ filters, onFilter, onReload, loading, error, items, trangThaiLoc, onTrangThaiLoc }} soKetQua={visible.length} />
      {error && <InlineError className="m-4">{error}</InlineError>}
      <div className="overflow-x-auto" aria-busy={loading}>
        <table className="w-full min-w-[720px] table-fixed text-left text-sm">
          <caption className="sr-only">Danh sách sản phẩm</caption>
          <colgroup>
            <col className="w-20" /><col /><col className="w-[112px]" /><col className="w-20" />
            <col className="w-[164px]" /><col className="w-[116px]" /><col className="w-[88px]" />
          </colgroup>
          <thead className="bg-canvas text-xs text-muted">
            <tr>
              <th scope="col" className="px-3 font-semibold">Mã SP</th>
              <TieuDeSapXep label="Sản phẩm" field="ten" {...{ sort, onSort }} />
              <th scope="col" className="px-3 font-semibold">Loại</th>
              <th scope="col" className="px-3 font-semibold">ĐVT</th>
              <TieuDeSapXep label="Giá bán" field="gia" {...{ sort, onSort }} alignRight />
              <th scope="col" className="px-3 font-semibold">Trạng thái</th>
              <th scope="col" className="px-2 text-center font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(sp => {
              const dangChon = selected === sp.maSanPham;
              return (
                <tr key={sp.maSanPham} onClick={event => {
                    if (busy || window.getSelection()?.toString()) return;
                    event.currentTarget.querySelector('button')?.focus({ preventScroll: true });
                    onSelect(sp);
                  }}
                  className={'border-t border-line ' + (dangChon ? 'bg-brand/10' : 'cursor-pointer hover:bg-canvas')}>
                  <td className="px-3 py-0.5 text-xs tabular-nums text-muted">{sp.maHienThi}</td>
                  <th scope="row" className="px-3 py-0.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AnhSanPham objectKey={sp.objectKey} className="h-8 w-8" />
                      <TenRutGon ten={sp.tenSanPham} coTheFocus />
                    </div>
                  </th>
                  <td className="px-3 py-0.5 text-xs text-muted">{loaiSanPham[sp.loaiSanPham] ?? sp.loaiSanPham}</td>
                  <td className="break-words px-3 py-0.5 text-xs text-muted">{sp.donViTinh}</td>
                  <td className="whitespace-nowrap px-3 py-0.5 text-right text-xs font-semibold tabular-nums">
                    {hienThiGiaBan(sp.donGiaVanBan ?? sp.donGia)} đ
                  </td>
                  <td className="px-3 py-0.5"><NhanTrangThai trangThai={sp.trangThai} /></td>
                  <td className="px-2 py-0.5 text-center">
                    <button type="button" aria-label={`Sửa ${sp.tenSanPham}`} title="Chỉnh sửa" disabled={busy}
                      onClick={event => {
                        event.stopPropagation();
                        event.currentTarget.focus({ preventScroll: true });
                        onSelect(sp);
                      }}
                      className="inline-grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-brand/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                      <Icon name="edit" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!visible.length && !loading && !error && <p className="border-t border-line px-4 py-10 text-center text-sm text-muted">Không tìm thấy sản phẩm phù hợp.</p>}
    </Card>
  );
}

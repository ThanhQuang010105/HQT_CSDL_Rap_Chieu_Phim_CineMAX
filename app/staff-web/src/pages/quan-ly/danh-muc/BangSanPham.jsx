import React, { useState } from 'react';
import Card from '../../../components/Card';
import Icon from '../../../components/Icon';
import InlineError from '../../../components/ui/InlineError';
import TenRutGon from '../../../components/ui/TenRutGon';
import AnhSanPham from './AnhSanPham';
import NhanTrangThai from './NhanTrangThai';
import BoLocDanhMuc from './BoLocDanhMuc';
import TieuDeSapXep from './TieuDeSapXep';
import SkeletonDanhMuc from './SkeletonDanhMuc';
import { hienThiGiaBan, loaiSanPham, oNhap, soSanhGiaBan } from './sanPham';

const theoTen = new Intl.Collator('vi-VN');

export default function BangSanPham({
  items, filters, onFilter, onReload, loading, error, selected, onSelect, busy, trangThaiLoc, onTrangThaiLoc,
}) {
  const [sort, setSort] = useState({ field: 'ten', direction: 'ascending' });
  const visible = items.filter(sp => !trangThaiLoc || sp.trangThai === trangThaiLoc);
  visible.sort((a, b) => {
    const order = sort.field === 'ten' ? theoTen.compare(a.tenSanPham, b.tenSanPham) : soSanhGiaBan(a.donGiaVanBan ?? a.donGia, b.donGiaVanBan ?? b.donGia);
    return (sort.direction === 'ascending' ? order : -order) || a.maSanPham - b.maSanPham;
  });
  const onSort = field => setSort(current => ({
    field, direction: current.field === field && current.direction === 'ascending' ? 'descending' : 'ascending',
  }));
  return (
    <Card className="min-w-0 self-start !p-0">
      <BoLocDanhMuc {...{ onReload, loading, error, items, trangThaiLoc, onTrangThaiLoc }} soKetQua={visible.length}
        nhanTimKiem="Tìm theo mã hoặc tên sản phẩm" placeholder="Tìm tên hoặc mã sản phẩm…" donVi="sản phẩm"
        tuKhoa={filters.tuKhoa} onTim={tuKhoa => onFilter({ ...filters, tuKhoa })}>
        <select aria-label="Lọc loại sản phẩm" value={filters.loaiSanPham}
          onChange={event => onFilter({ ...filters, loaiSanPham: event.target.value })} className={oNhap + ' sm:w-40'}>
          <option value="">Tất cả loại</option>
          {Object.entries(loaiSanPham).map(([ma, ten]) => <option key={ma} value={ma}>{ten}</option>)}
        </select>
      </BoLocDanhMuc>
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
            {loading ? <SkeletonDanhMuc soDong={visible.length || 6} /> : visible.map(sp => {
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

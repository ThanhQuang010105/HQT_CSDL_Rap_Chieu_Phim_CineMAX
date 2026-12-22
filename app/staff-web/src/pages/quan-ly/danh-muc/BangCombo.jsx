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
import { hienThiGiaBan, soSanhGiaBan } from './sanPham';

const dinhDangSo = new Intl.NumberFormat('vi-VN');
const theoTen = new Intl.Collator('vi-VN');
export const maHienThiCombo = ma => 'CB' + String(ma).padStart(3, '0');

export default function BangCombo({
  items, tuKhoa, loading, error, selected, busy, onTim, onReload, onSelect, trangThaiLoc, onTrangThaiLoc,
}) {
  const [sort, setSort] = useState({ field: 'ten', direction: 'ascending' });
  const visible = items.filter(combo => !trangThaiLoc || combo.trangThai === trangThaiLoc);
  visible.sort((a, b) => {
    const order = sort.field === 'ten' ? theoTen.compare(a.tenCombo, b.tenCombo)
      : soSanhGiaBan(a.giaComboVanBan ?? a.giaCombo, b.giaComboVanBan ?? b.giaCombo);
    return (sort.direction === 'ascending' ? order : -order) || a.maCombo - b.maCombo;
  });
  const onSort = field => setSort(current => ({
    field, direction: current.field === field && current.direction === 'ascending' ? 'descending' : 'ascending',
  }));

  return (
    <Card className="min-w-0 !p-0">
      <BoLocDanhMuc {...{ items, tuKhoa, onTim, onReload, loading, error, trangThaiLoc, onTrangThaiLoc }}
        soKetQua={visible.length} nhanTimKiem="Tìm tên combo" placeholder="Tìm tên combo…" donVi="combo" />
      {error && <InlineError className="m-4">{error}</InlineError>}
      <div className="overflow-x-auto" aria-busy={loading}>
        <table className="w-full min-w-[590px] table-fixed text-left text-sm">
          <caption className="sr-only">Danh sách combo</caption>
          <colgroup>
            <col className="w-24" /><col /><col className="w-24" /><col className="w-[164px]" />
            <col className="w-[116px]" /><col className="w-[88px]" />
          </colgroup>
          <thead className="bg-canvas text-xs text-muted">
            <tr>
              <th scope="col" className="whitespace-nowrap px-3 font-semibold">Mã combo</th>
              <TieuDeSapXep label="Combo" field="ten" {...{ sort, onSort }} />
              <th scope="col" className="px-3 text-right font-semibold">Thành phần</th>
              <TieuDeSapXep label="Giá bán" field="gia" {...{ sort, onSort }} alignRight />
              <th scope="col" className="px-3 font-semibold">Trạng thái</th>
              <th scope="col" className="px-2 text-center font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <SkeletonDanhMuc combo soDong={visible.length || 6} /> : visible.map(combo => (
              <tr key={combo.maCombo} onClick={event => {
                  if (busy || window.getSelection()?.toString()) return;
                  event.currentTarget.querySelector('button')?.focus({ preventScroll: true });
                  onSelect(combo.maCombo);
                }} className={'border-t border-line ' + (selected === combo.maCombo ? 'bg-brand/10' : 'cursor-pointer hover:bg-canvas')}>
                <td className="px-3 py-0.5 text-xs tabular-nums text-muted">{maHienThiCombo(combo.maCombo)}</td>
                <th scope="row" className="px-3 py-0.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AnhSanPham objectKey={combo.objectKey} className="h-8 w-8" />
                    <TenRutGon ten={combo.tenCombo} coTheFocus />
                  </div>
                </th>
                <td className="whitespace-nowrap px-3 text-right text-xs tabular-nums text-muted">
                  {dinhDangSo.format(combo.thanhPhan.length)} món
                </td>
                <td className="whitespace-nowrap px-3 text-right text-xs font-semibold tabular-nums">
                  {hienThiGiaBan(combo.giaComboVanBan ?? combo.giaCombo)} đ
                </td>
                <td className="px-3"><NhanTrangThai trangThai={combo.trangThai} /></td>
                <td className="px-2 py-0.5 text-center">
                  <button type="button" aria-label={`Sửa ${combo.tenCombo}`} title="Chỉnh sửa" aria-disabled={busy || undefined}
                    onClick={event => {
                      event.stopPropagation();
                      if (busy) return;
                      event.currentTarget.focus({ preventScroll: true });
                      onSelect(combo.maCombo);
                    }}
                    className="inline-grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-brand/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                    <Icon name="edit" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && !loading && !error && <p className="border-t border-line px-4 py-10 text-center text-sm text-muted">Không tìm thấy combo phù hợp.</p>}
    </Card>
  );
}

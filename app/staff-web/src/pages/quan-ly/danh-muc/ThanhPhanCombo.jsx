import React, { useEffect, useId, useRef, useState } from 'react';
import { laySanPham } from '../../../api/danhMucQuanLy';
import Icon from '../../../components/Icon';
import { dialogSecondary } from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import { hopLe, soLuongToiDa } from '../soLuongNhapKho';
import AnhSanPham from './AnhSanPham';
import { docGiaBan, giaBanHopLe, hienThiGiaBan, ngungBan, oNhap } from './sanPham';

export const soLuongComboHopLe = soLuong => hopLe(soLuong) && Number(soLuong) > 0;
const nutBam = 'grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted hover:bg-brand/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-35';

function ChonSanPham({ disabled, onSelect, selected }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [ketQua, setKetQua] = useState(null);
  const [revision, setRevision] = useState(0);
  const timKiem = useRef(null);

  useEffect(() => { timKiem.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const items = await laySanPham({ tuKhoa }, controller.signal);
        if (!controller.signal.aborted) setKetQua({ tuKhoa, items });
      } catch (err) {
        if (!controller.signal.aborted) setKetQua({ tuKhoa, error: err.message });
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [tuKhoa, revision]);

  const ketQuaHienTai = ketQua?.tuKhoa === tuKhoa ? ketQua : null;
  const gioiHan = 6;

  return (
    <div className="space-y-2 p-3">
      <label className="block text-sm font-medium">
        Tìm theo tên hoặc mã sản phẩm
        <input ref={timKiem} type="search" value={tuKhoa} maxLength={100}
          onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
          onChange={event => setTuKhoa(event.target.value)} className={oNhap + ' mt-1.5'} />
      </label>
      {!ketQuaHienTai && <p role="status" className="text-xs text-muted">Đang tải sản phẩm…</p>}
      {ketQuaHienTai?.error && (
        <InlineError>
          {ketQuaHienTai.error}{' '}
          <button type="button" onClick={() => { setKetQua(null); setRevision(n => n + 1); }} className="font-semibold underline">Thử lại</button>
        </InlineError>
      )}
      {ketQuaHienTai?.items?.length === 0 && <p role="status" className="text-xs text-muted">Không tìm thấy sản phẩm.</p>}
      {!!ketQuaHienTai?.items?.length && (
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {ketQuaHienTai.items.slice(0, gioiHan).map(sp => (
            <li key={sp.maSanPham}>
              <button type="button" aria-label={`Thêm ${sp.tenSanPham}`} disabled={disabled}
                onClick={() => onSelect(sp)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-brand/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                <AnhSanPham objectKey={sp.objectKey} className="h-8 w-8" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block break-words font-medium">{sp.tenSanPham}</span>
                  <span className="block text-xs text-muted">{sp.maHienThi} · {hienThiGiaBan(sp.donGiaVanBan ?? sp.donGia)} đ{sp.trangThai === ngungBan && ' · Ngừng bán lẻ'}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs text-brand">
                  {selected.some(mon => mon.maSanPham === sp.maSanPham) && 'Đã thêm'}
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {ketQuaHienTai?.items?.length > gioiHan && <p className="text-xs text-muted">Nhập tên hoặc mã để tìm trong {ketQuaHienTai.items.length} sản phẩm.</p>}
    </div>
  );
}

export default function ThanhPhanCombo({ items, error, disabled, onChange, giaSanPham, giaCombo }) {
  const [dangChon, setDangChon] = useState(false);
  const id = useId();
  const popover = useRef(null);
  const trigger = useRef(null);
  const tinhDuoc = items.length > 0 && items.every(mon => soLuongComboHopLe(mon.soLuong) && giaSanPham?.has(mon.maSanPham));
  function tienLe(value) {
    const [nguyen, le = ''] = String(value).split('.');
    return BigInt(nguyen) * 100n + BigInt(le.padEnd(2, '0'));
  }
  const tong = tinhDuoc ? items.reduce((sum, mon) => sum + tienLe(giaSanPham.get(mon.maSanPham).donGiaVanBan ?? giaSanPham.get(mon.maSanPham).donGia) * BigInt(mon.soLuong), 0n) : null;
  const gia = docGiaBan(giaCombo);
  const chenhLech = tong !== null && giaBanHopLe(gia) ? tong - tienLe(gia) : null;
  const hienThiTien = value => hienThiGiaBan(String(value / 100n) + '.' + String(value % 100n).padStart(2, '0'));

  function moChonMon() {
    if (dangChon) { popover.current.hidePopover(); return; }
    const rect = trigger.current.getBoundingClientRect();
    const drawer = trigger.current.closest('dialog').getBoundingClientRect();
    const width = Math.min(480, window.innerWidth - 32);
    const maxHeight = Math.min(400, window.innerHeight - 32);
    const left = drawer.left >= width + 32 ? drawer.left - width - 12
      : Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16));
    const top = Math.max(16, Math.min(rect.top, window.innerHeight - maxHeight - 16));
    Object.assign(popover.current.style, {
      width: `${width}px`, left: `${left}px`, top: `${top}px`, maxHeight: `${maxHeight}px`,
    });
    popover.current.showPopover();
  }

  function doiSoLuong(ma, soLuong) {
    onChange(items.map(mon => mon.maSanPham === ma ? { ...mon, soLuong } : mon));
  }

  function themMon(sp) {
    const mon = items.find(item => item.maSanPham === sp.maSanPham);
    if (!mon) {
      const { maSanPham, tenSanPham, donViTinh } = sp;
      onChange([...items, { maSanPham, tenSanPham, donViTinh, soLuong: '1' }]);
    } else if (Number(mon.soLuong) < soLuongToiDa && soLuongComboHopLe(mon.soLuong)) {
      doiSoLuong(mon.maSanPham, String(Number(mon.soLuong) + 1));
    } else if (!soLuongComboHopLe(mon.soLuong)) {
      doiSoLuong(mon.maSanPham, '1');
    }
  }

  return (
    <section className="rounded-lg border border-line bg-canvas/50 p-3" aria-labelledby={`${id}-heading`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id={`${id}-heading`} className="text-sm font-semibold">Thành phần combo</h3>
        <button type="button" ref={trigger} className={dialogSecondary + ' gap-1.5'} aria-expanded={dangChon}
          aria-controls={dangChon ? id : undefined} onClick={moChonMon}>
          <Icon name={dangChon ? 'minus' : 'plus'} /> {dangChon ? 'Đóng chọn món' : 'Thêm món'}
        </button>
      </div>
      <div id={id} ref={popover} popover="auto" onToggle={event => setDangChon(event.newState === 'open')}
        className="fixed m-0 overflow-y-auto overscroll-contain rounded-xl border border-line bg-white text-ink shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-3 py-1">
          <h4 className="text-sm font-semibold">Chọn sản phẩm</h4>
          <button type="button" aria-label="Đóng chọn sản phẩm" onClick={() => { popover.current.hidePopover(); trigger.current.focus({ preventScroll: true }); }} className={nutBam}><Icon name="close" /></button>
        </div>
        {dangChon && <ChonSanPham disabled={disabled} onSelect={themMon} selected={items} />}
      </div>
      {items.length > 0 ? (
        <ul aria-label="Món trong combo" className="divide-y divide-line rounded-lg border border-line">
          {items.map(mon => {
            const soLuong = Number(mon.soLuong);
            const hopLe = soLuongComboHopLe(mon.soLuong);
            const loiId = `${id}-${mon.maSanPham}-loi`;
            return (
              <li key={mon.maSanPham} className="flex flex-wrap items-center justify-between gap-x-2 px-2.5 py-2">
                <AnhSanPham objectKey={giaSanPham?.get(mon.maSanPham)?.objectKey} className="h-8 w-8" />
                <div className="min-w-0 flex-[1_1_110px] self-start py-0.5">
                  <p className="break-words text-sm font-medium">{mon.tenSanPham}</p>
                  <p className="text-xs text-muted">{giaSanPham?.has(mon.maSanPham) ? hienThiGiaBan(giaSanPham.get(mon.maSanPham).donGiaVanBan ?? giaSanPham.get(mon.maSanPham).donGia) + ' đ / ' : ''}{mon.donViTinh}</p>
                </div>
                <div className="ml-auto flex items-center"><div className="flex items-center rounded-lg border border-line bg-white">
                  <button type="button" aria-label={`Giảm ${mon.tenSanPham}`} className={nutBam}
                    disabled={!hopLe || soLuong <= 1} onClick={() => doiSoLuong(mon.maSanPham, String(soLuong - 1))}>
                    <Icon name="minus" />
                  </button>
                  <input aria-label={`Số lượng ${mon.tenSanPham}`} inputMode="numeric" name={`soLuong-${mon.maSanPham}`}
                    maxLength={10} value={mon.soLuong} aria-invalid={!hopLe} aria-describedby={hopLe ? undefined : loiId}
                    onChange={event => doiSoLuong(mon.maSanPham, event.target.value)}
                    className={oNhap + ' !w-[72px] !border-0 !px-1 text-center tabular-nums aria-[invalid=true]:border-danger'} />
                  <button type="button" aria-label={`Tăng ${mon.tenSanPham}`} className={nutBam}
                    disabled={!hopLe || soLuong >= soLuongToiDa} onClick={() => doiSoLuong(mon.maSanPham, String(soLuong + 1))}>
                    <Icon name="plus" />
                  </button>
                  </div><button type="button" aria-label={`Bỏ ${mon.tenSanPham}`} title="Bỏ khỏi combo"
                    className={nutBam + ' hover:bg-danger-soft hover:text-danger'}
                    onClick={() => onChange(items.filter(item => item.maSanPham !== mon.maSanPham))}>
                    <Icon name="trash" />
                  </button>
                </div>
                {!hopLe && <p id={loiId} className="w-full pt-1 text-right text-xs text-danger">Nhập số nguyên từ 1 đến 2.147.483.647.</p>}
              </li>
            );
          })}
        </ul>
      ) : <p className={'rounded-lg border border-dashed px-3 py-3 text-sm ' + (error ? 'border-danger text-danger' : 'border-line text-muted')}>
        {error || 'Thêm ít nhất một món vào combo.'}
      </p>}
      {items.length > 0 && <div className="mt-3 space-y-2 border-t border-line pt-3 text-xs text-muted">
        <p>{items.length} loại sản phẩm · {items.every(mon => soLuongComboHopLe(mon.soLuong)) ? items.reduce((sum, mon) => sum + Number(mon.soLuong), 0).toLocaleString('vi-VN') : '—'} đơn vị</p>
        <div className="flex justify-between gap-3 text-sm"><span>Tổng giá mua lẻ</span><strong className="whitespace-nowrap text-ink">{tong === null ? 'Chưa đủ dữ liệu' : hienThiTien(tong) + ' đ'}</strong></div>
        {chenhLech !== null && <div className="flex justify-between gap-3"><span>{chenhLech >= 0n ? 'Tiết kiệm so với mua lẻ' : 'Cao hơn giá mua lẻ'}</span>
          <strong className={chenhLech >= 0n ? 'text-brand' : 'text-amber-700'}>{hienThiTien(chenhLech >= 0n ? chenhLech : -chenhLech)} đ</strong></div>}
      </div>}
    </section>
  );
}

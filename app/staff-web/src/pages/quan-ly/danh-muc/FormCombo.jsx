import React, { useEffect, useId, useState } from 'react';
import { laySanPham } from '../../../api/danhMucQuanLy';
import Icon from '../../../components/Icon';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import Switch from '../../../components/ui/Switch';
import Toast from '../../../components/ui/Toast';
import { maHienThiCombo } from './BangCombo';
import TaiAnhDanhMuc from './TaiAnhDanhMuc';
import ThanhPhanCombo from './ThanhPhanCombo';
import TruongNhap from './TruongNhap';
import { dangBan, docGiaBan, giaBanHopLe, hienThiGiaBan, oNhap } from './sanPham';

export default function FormCombo({
  combo, form, errors, error, busy, toast, dirty, onDismissToast, onChange, onSave, onClose, onStatus, onUpload, anhCho, onBoAnh,
}) {
  const [giaSanPham, setGiaSanPham] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    laySanPham({ tuKhoa: '' }, controller.signal)
      .then(items => { if (!controller.signal.aborted) setGiaSanPham(new Map(items.map(sp => [sp.maSanPham, sp]))); })
      .catch(() => { if (!controller.signal.aborted) setGiaSanPham(new Map()); });
    return () => controller.abort();
  }, []);
  const statusLabel = useId();
  const statusDescription = useId();
  const props = (name, required = true) => ({
    id: name, name, value: form[name], required, className: oNhap,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? name + '-loi' : undefined,
    onChange: event => onChange(name, event.target.value),
  });

  return (
    <SideDrawer wide title={combo ? 'Chỉnh sửa combo' : 'Thêm combo'} subtitle={combo && maHienThiCombo(combo.maCombo)}
      busy={!!busy} onDismiss={onClose} notification={<Toast inline message={toast} onDismiss={onDismissToast} />}>
      <form noValidate onSubmit={onSave} aria-busy={!!busy} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {error && <InlineError>{error}</InlineError>}
          {(
            <div className="border-b border-line pb-3">
              <h3 className="mb-2 text-sm font-medium">Ảnh đại diện</h3>
              <TaiAnhDanhMuc item={combo} file={anhCho} onRemove={onBoAnh} onRetry={() => onUpload(anhCho)} busy={!!busy} onUpload={onUpload} />
              {busy === 'anh' && <p role="status" className="mt-2 text-xs text-muted">Đang tải ảnh lên…</p>}
            </div>
          )}
          <fieldset disabled={!!busy} className="min-w-0 space-y-4">
            <TruongNhap name="tenCombo" label="Tên combo" error={errors.tenCombo}>
              <input maxLength={100} {...props('tenCombo')} />
            </TruongNhap>
            <ThanhPhanCombo items={form.thanhPhan} error={errors.thanhPhan} disabled={!!busy}
              giaSanPham={giaSanPham} giaCombo={form.giaCombo}
              onChange={items => onChange('thanhPhan', items)} />
            <TruongNhap name="giaCombo" label="Giá bán" error={errors.giaCombo}>
              <div className="relative">
                <input inputMode="decimal" maxLength={24} placeholder="159.000" {...props('giaCombo')}
                  className={oNhap + ' pr-12 tabular-nums'}
                  onBlur={event => {
                    const gia = docGiaBan(event.target.value);
                    if (giaBanHopLe(gia)) onChange('giaCombo', hienThiGiaBan(gia));
                  }} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">VND</span>
              </div>
            </TruongNhap>
            <TruongNhap name="moTa" label="Mô tả (không bắt buộc)">
              <textarea rows={2} maxLength={300} {...props('moTa', false)} className={oNhap + ' py-2.5'} />
            </TruongNhap>
          </fieldset>
          {combo ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas px-3.5 py-3">
              <div>
                <p id={statusLabel} className="text-sm font-semibold">Trạng thái bán</p>
                <p id={statusDescription} className="mt-1 text-xs leading-5 text-muted">
                  {combo.trangThai === dangBan ? 'Đang bán tại quầy.' : 'Đã ngừng bán tại quầy.'}
                </p>
              </div>
              <Switch checked={combo.trangThai === dangBan} disabled={!!busy} labelledBy={statusLabel}
                describedBy={statusDescription} onToggle={onStatus} />
            </div>
          ) : null}

        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line bg-white px-5 py-4 sm:px-6">
          <button type="button" disabled={!!busy} onClick={onClose} className={dialogSecondary + ' min-w-24'}>Hủy</button>
          <button type="submit" disabled={!!busy || !dirty} className={dialogPrimary + ' min-w-40 gap-2'}>
            <Icon name="save" /> {busy === 'luu' ? 'Đang lưu…' : combo ? 'Lưu thay đổi' : 'Lưu combo'}
          </button>
        </div>
      </form>
    </SideDrawer>
  );
}

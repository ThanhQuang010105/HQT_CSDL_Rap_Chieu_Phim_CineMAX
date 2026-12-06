import React, { useId } from 'react';
import Icon from '../../../components/Icon';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import Switch from '../../../components/ui/Switch';
import Toast from '../../../components/ui/Toast';
import TaiAnhSanPham from './TaiAnhSanPham';
import { dangBan, docGiaBan, giaBanHopLe, hienThiGiaBan, loaiSanPham, oNhap } from './sanPham';

function TruongNhap({ name, label, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {error && <p id={name + '-loi'} className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export default function FormSanPham({
  sp, form, errors, error, busy, toast, dirty, onDismissToast, onChange, onSave, onClose, onStatus, onUpload,
}) {
  const statusLabel = useId();
  const statusDescription = useId();
  const props = name => ({
    id: name, name, value: form[name], required: true, className: oNhap,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? name + '-loi' : undefined,
    onChange: event => onChange(name, event.target.value),
  });

  return (
    <SideDrawer title={sp ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'} subtitle={sp?.maHienThi}
      busy={!!busy} onDismiss={onClose}
      notification={<Toast inline message={toast} onDismiss={onDismissToast} />}>
      <form noValidate onSubmit={onSave} aria-busy={!!busy} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {error && <InlineError>{error}</InlineError>}
          {sp && (
            <div className="border-b border-line pb-3">
              <h3 className="mb-2 text-sm font-medium">Ảnh đại diện</h3>
              <TaiAnhSanPham sp={sp} busy={!!busy} onUpload={onUpload} />
              {busy === 'anh' && <p role="status" className="mt-2 text-xs text-muted">Đang tải ảnh lên…</p>}
            </div>
          )}
          <fieldset disabled={!!busy} className="space-y-4">
            <TruongNhap name="tenSanPham" label="Tên sản phẩm" error={errors.tenSanPham}>
              <input maxLength={100} {...props('tenSanPham')} />
            </TruongNhap>
            <div className="grid grid-cols-2 gap-3">
              <TruongNhap name="loaiSanPham" label="Loại sản phẩm" error={errors.loaiSanPham}>
                <select {...props('loaiSanPham')}>
                  <option value="">Chọn loại</option>
                  {Object.entries(loaiSanPham).map(([ma, ten]) => <option key={ma} value={ma}>{ten}</option>)}
                </select>
              </TruongNhap>
              <TruongNhap name="donViTinh" label="Đơn vị tính" error={errors.donViTinh}>
                <input maxLength={20} placeholder="Ví dụ: Phần" {...props('donViTinh')} />
              </TruongNhap>
            </div>
            <TruongNhap name="donGia" label="Giá bán" error={errors.donGia}>
              <div className="relative">
                <input inputMode="decimal" maxLength={24} placeholder="65.000" {...props('donGia')}
                  className={oNhap + ' pr-12 tabular-nums'}
                  onBlur={event => {
                    const gia = docGiaBan(event.target.value);
                    if (giaBanHopLe(gia) && !errors.donGia) onChange('donGia', hienThiGiaBan(gia));
                  }} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">VND</span>
              </div>
            </TruongNhap>
          </fieldset>
          {sp && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas px-3.5 py-3">
              <div className="min-w-0">
                <p id={statusLabel} className="text-sm font-semibold">Trạng thái bán</p>
                <p id={statusDescription} className="mt-1 text-xs leading-5 text-muted">
                  {sp.trangThai === dangBan ? 'Đang bán lẻ tại quầy.' : 'Đã ngừng bán lẻ tại quầy.'}
                </p>
                {sp.soComboDangBan > 0 && (
                  <p className="mt-1 text-xs leading-5 text-muted">Có trong {sp.soComboDangBan} combo đang bán.</p>
                )}
              </div>
              <Switch checked={sp.trangThai === dangBan} disabled={!!busy}
                labelledBy={statusLabel} describedBy={statusDescription} onToggle={onStatus} />
            </div>
          )}
          {!sp && <p className="text-xs text-muted">Bạn có thể thêm ảnh đại diện sau khi lưu sản phẩm.</p>}
        </div>
        <div className="shrink-0 border-t border-line bg-white px-5 py-4 sm:px-6">
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={!!busy} onClick={onClose} className={dialogSecondary + ' min-w-24'}>Hủy</button>
            <button type="submit" disabled={!!busy || !dirty} className={dialogPrimary + ' min-w-40 gap-2'}>
              <Icon name="save" />
              {busy === 'luu' ? 'Đang lưu…' : sp ? 'Lưu thay đổi' : 'Lưu sản phẩm'}
            </button>
          </div>
        </div>
      </form>
    </SideDrawer>
  );
}

import React, { useId, useState } from 'react';
import { capNhatNguongTon } from '../../../api/kho';
import Dialog, { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import Icon from '../../../components/Icon';
import AnhSanPham from '../danh-muc/AnhSanPham';
import { hopLe } from '../soLuongNhapKho';

export default function FormNguongTon({ mon, onClose, onSaved }) {
  const id = useId();
  const [giaTri, setGiaTri] = useState(String(mon.mucTonToiThieu));
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState('');
  const hopLeNguong = hopLe(giaTri);
  const thayDoi = hopLeNguong && Number(giaTri) !== mon.mucTonToiThieu;

  async function luu(event) {
    event.preventDefault();
    if (!thayDoi || dangLuu) return;
    setDangLuu(true);
    setLoi('');
    try {
      await capNhatNguongTon(mon.maSanPham, Number(giaTri));
      onSaved();
    } catch (error) {
      setLoi(error.message);
    } finally {
      setDangLuu(false);
    }
  }

  return (
    <Dialog open title="Chỉnh mức tồn tối thiểu" onDismiss={onClose} busy={dangLuu}>
      <form onSubmit={luu} noValidate className="mt-4 space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-line bg-canvas p-3">
          <AnhSanPham objectKey={mon.objectKey} className="h-12 w-12" />
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold">{mon.tenSanPham}</p>
            <p className="text-xs text-muted">SP{String(mon.maSanPham).padStart(3, '0')} · Tồn hiện tại {mon.soLuongTon.toLocaleString('vi-VN')} {mon.donViTinh.toLocaleLowerCase('vi-VN')}</p>
          </div>
        </div>
        <div>
          <label htmlFor={id} className="mb-1.5 block text-sm font-medium">Mức tồn tối thiểu ({mon.donViTinh.toLocaleLowerCase('vi-VN')})</label>
          <input id={id} data-dialog-focus inputMode="numeric" maxLength={10} value={giaTri} disabled={dangLuu}
            onChange={event => setGiaTri(event.target.value)} aria-invalid={!hopLeNguong} aria-describedby={`${id}-hint`}
            className="min-h-11 w-full rounded-lg border border-line px-3 text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand aria-[invalid=true]:border-danger" />
          <p id={`${id}-hint`} className={'mt-1.5 text-xs ' + (hopLeNguong ? 'text-muted' : 'text-danger')}>
            {hopLeNguong ? 'Cảnh báo khi tồn kho nhỏ hơn hoặc bằng mức này.' : 'Nhập số nguyên từ 0 đến 2.147.483.647.'}
          </p>
        </div>
        {loi && <InlineError>{loi}</InlineError>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} disabled={dangLuu} className={dialogSecondary}>Hủy</button>
          <button type="submit" disabled={!thayDoi || dangLuu} className={dialogPrimary + ' gap-2'}>
            <Icon name="save" />{dangLuu ? 'Đang lưu…' : 'Lưu ngưỡng'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

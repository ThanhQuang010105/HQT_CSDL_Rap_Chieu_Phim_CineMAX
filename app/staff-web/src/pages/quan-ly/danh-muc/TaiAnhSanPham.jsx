import React, { useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import { dialogSecondary } from '../../../components/ui/Dialog';
import AnhSanPham from './AnhSanPham';

const huongDanTep = 'JPG, PNG, WebP · Tối đa 5 MiB';

export default function TaiAnhSanPham({ sp, busy, onUpload }) {
  const input = useRef(null);
  const [dangKeo, setDangKeo] = useState(false);
  const [loi, setLoi] = useState('');
  const coAnh = !!sp.maAnhDaiDien;

  function nhanTep(files) {
    if (busy || !files.length) return;
    if (files.length > 1) {
      setLoi('Chỉ chọn một ảnh đại diện mỗi lần.');
      return;
    }
    setLoi('');
    onUpload(files[0]);
  }

  const chonAnh = () => input.current?.click();

  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} hidden
        onChange={event => {
          nhanTep(event.currentTarget.files);
          event.currentTarget.value = '';
        }} />
      {coAnh ? (
        <div className="flex items-center gap-3">
          <AnhSanPham objectKey={sp.objectKey} className="h-16 w-16" />
          <div>
            <button type="button" disabled={busy} onClick={chonAnh} className={dialogSecondary}>
              Thay ảnh
            </button>
            <p className="mt-1 text-xs leading-5 text-muted">{huongDanTep}</p>
          </div>
        </div>
      ) : (
        <div
          onDragOver={event => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
            if (!busy) setDangKeo(true);
          }}
          onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setDangKeo(false);
          }}
          onDrop={event => {
            event.preventDefault();
            setDangKeo(false);
            nhanTep(event.dataTransfer.files);
          }}
          className={'flex items-center gap-3 rounded-lg motion-safe:transition-colors ' +
            (dangKeo && !busy ? 'bg-brand/10 ring-1 ring-brand' : '')}>
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg border border-dashed border-muted/50 bg-canvas text-muted sm:h-[72px] sm:w-[72px]">
            <Icon name="imagePlus" className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Chưa có ảnh</p>
            <button type="button" disabled={busy} onClick={chonAnh}
              className={dialogSecondary + ' mt-1 w-full gap-2 !min-h-10'}>
              <Icon name="imagePlus" /> Tải ảnh lên
            </button>
            <p className="mt-1 text-xs leading-4 text-muted">{huongDanTep}</p>
          </div>
        </div>
      )}
      {loi && <p role="alert" className="mt-2 text-xs text-danger">{loi}</p>}
    </>
  );
}

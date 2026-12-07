import React, { useId, useState } from 'react';
import Icon from '../../../components/Icon';
import Tooltip from '../../../components/ui/Tooltip';
import { hopLe, laSoNguyenKhongAm, soLuongToiDa } from '../soLuongNhapKho';
import { dinhDangSo, kieuOQuanLy } from './giaoDienKho';

export default function OSoLuongKho({
  value, onChange, onFocus, onKeyDown, placeholder = 'Nhập SL',
  canhBao = false, thaoTac, 'aria-describedby': moTa, ...props
}) {
  const idLoi = useId();
  const [anLoi, setAnLoi] = useState(false);
  const daNhap = hopLe(value);
  const sai = value !== '' && !daNhap;
  const loi = laSoNguyenKhongAm(value)
    ? `Số lượng tối đa là ${dinhDangSo.format(soLuongToiDa)}.`
    : 'Nhập số nguyên từ 0 trở lên.';

  return (
    <div className="group/so-luong relative flex items-center gap-2" onMouseEnter={() => setAnLoi(false)}>
      <input {...props} value={value} placeholder={placeholder} inputMode="numeric"
        aria-invalid={sai || undefined} aria-describedby={[moTa, sai && idLoi].filter(Boolean).join(' ') || undefined}
        onFocus={event => { setAnLoi(false); event.currentTarget.select(); onFocus?.(event); }}
        onChange={event => { setAnLoi(false); onChange(event); }}
        onKeyDown={event => { if (event.key === 'Escape') setAnLoi(true); onKeyDown?.(event); }}
        className={kieuOQuanLy + ' w-full min-w-0 !px-2 text-right font-semibold tabular-nums placeholder:font-normal placeholder:text-muted disabled:bg-canvas ' +
          (sai ? '!border-danger !bg-danger-soft text-danger focus:ring-danger'
            : canhBao ? '!border-amber-500' : daNhap ? '!border-emerald-600 !bg-emerald-50/50' : '')} />
      {thaoTac ?? <span className="grid h-4 w-4 shrink-0 place-items-center" aria-hidden="true">
        {sai ? <Icon name="cancel" className="h-4 w-4 text-danger" />
          : daNhap && <Icon name="check" className="h-4 w-4 text-emerald-700" />}
      </span>}
      {sai && (
        <>
          <span id={idLoi} className="sr-only">{loi}</span>
          <div aria-hidden="true" className={'invisible absolute right-full top-1/2 z-[1] w-36 -translate-y-1/2 pr-2 sm:w-56 ' +
            (anLoi ? '' : 'group-hover/so-luong:visible group-focus-within/so-luong:visible')}>
            <Tooltip tone="danger">{loi}</Tooltip>
          </div>
        </>
      )}
    </div>
  );
}

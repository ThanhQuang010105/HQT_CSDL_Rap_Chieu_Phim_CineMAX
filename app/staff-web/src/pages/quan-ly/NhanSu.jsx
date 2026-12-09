import React, { useState } from 'react';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import HoSo from './nhan-su/HoSo';
import PhanCa from './nhan-su/PhanCa';
import NghiPhep from './nhan-su/NghiPhep';

const tabs = [['Hồ sơ', HoSo], ['Phân ca', PhanCa], ['Nghỉ phép', NghiPhep]];

export default function NhanSu({ docBanNhap }) {
  const [index, setIndex] = useState(0);
  const [dich, setDich] = useState(null);
  const Tab = tabs[index][1];

  function doiTab(next) {
    if (next === index || docBanNhap.current?.busy) return;
    if (docBanNhap.current?.hasDraft) setDich(next);
    else setIndex(next);
  }

  return <>
    <div role="group" aria-label="Chức năng nhân sự" className="sticky top-14 z-[9] -mt-2 mb-4 flex gap-5 border-b border-line bg-canvas pt-2">
      {tabs.map(([label], i) => <button key={label} type="button" aria-pressed={i === index}
        onClick={() => doiTab(i)}
        className={'-mb-px min-h-11 border-b-[3px] px-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ' +
          (i === index ? 'border-brand font-bold text-brand' : 'border-transparent font-medium text-muted hover:text-brand')}>
        {label}
      </button>)}
    </div>
    <Tab docBanNhap={docBanNhap} />
    <ConfirmDialog open={dich !== null} title="Bạn có thay đổi chưa lưu" tone="warning"
      description="Thay đổi sẽ bị bỏ khi chuyển tab." cancelLabel="Tiếp tục chỉnh sửa" confirmLabel="Bỏ thay đổi"
      onDismiss={() => setDich(null)} onConfirm={() => { setIndex(dich); setDich(null); }} />
  </>;
}

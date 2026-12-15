import React, { useState } from 'react';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import HoSo from './nhan-su/HoSo';
import PhanCa from './nhan-su/PhanCa';
import ChamCong from './nhan-su/ChamCong';
import HoaHong from './nhan-su/HoaHong';
import BangLuong from './nhan-su/BangLuong';
import NghiPhep from './nhan-su/NghiPhep';
import { ngayVN } from './nhan-su/ngayPhanCa';

const tabs = [['Hồ sơ', HoSo], ['Phân ca', PhanCa], ['Chấm công', ChamCong], ['Nghỉ phép', NghiPhep],
  ['Hoa hồng', HoaHong], ['Bảng lương', BangLuong]];

export default function NhanSu({ docBanNhap }) {
  const [{ index, batDau }, setTab] = useState({ index: 0, batDau: null });
  const [dich, setDich] = useState(null);
  const [kyLuong, setKyLuong] = useState(() => ngayVN().slice(0, 7));
  const Tab = tabs[index][1];

  function doiTab(next, duLieu = null) {
    if (next === index || docBanNhap.current?.busy) return;
    const den = { index: next, batDau: duLieu };
    if (docBanNhap.current?.hasDraft) setDich(den);
    else setTab(den);
  }

  return <>
    <div role="group" data-staff-hr-tabs aria-label="Chức năng nhân sự" className="sticky top-14 z-[9] -mt-2 mb-4 flex gap-3 overflow-x-auto whitespace-nowrap border-b border-line bg-canvas pt-2 sm:gap-5">
      {tabs.map(([label], i) => <button key={label} type="button" aria-pressed={i === index}
        onClick={() => doiTab(i)}
        className={'-mb-px min-h-11 border-b-[3px] px-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ' +
          (i === index ? 'border-brand font-bold text-brand' : 'border-transparent font-medium text-muted hover:text-brand')}>
        {label}
      </button>)}
    </div>
    <Tab docBanNhap={docBanNhap} batDau={batDau} ky={kyLuong} onDoiKy={setKyLuong}
      onMoTab={(label, duLieu) => doiTab(tabs.findIndex(([ten]) => ten === label), duLieu)} />
    <ConfirmDialog open={dich !== null} title="Bạn có thay đổi chưa lưu" tone="warning"
      description="Thay đổi sẽ bị bỏ khi chuyển tab." cancelLabel="Tiếp tục chỉnh sửa" confirmLabel="Bỏ thay đổi"
      onDismiss={() => setDich(null)} onConfirm={() => { setTab(dich); setDich(null); }} />
  </>;
}

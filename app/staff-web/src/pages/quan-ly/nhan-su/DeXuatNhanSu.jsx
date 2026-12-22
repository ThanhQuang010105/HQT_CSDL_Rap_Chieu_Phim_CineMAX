import React from 'react';
import InlineError from '../../../components/ui/InlineError';
import { kieuNutPhu } from '../kho/giaoDienKho';

export default function DeXuatNhanSu({ deXuat, phanCong, maViTri, onChonViTri, ungVienId }) {
  const data = deXuat.data;
  const thongKe = data?.viTri.map(v => {
    const daXep = phanCong.filter(nv => nv.maViTri === v.maViTri).length;
    return { ...v, daXep, conThieu: Math.max(0, v.soNguoiDeXuat - daXep) };
  });
  const tongThieu = thongKe?.reduce((tong, v) => tong + v.conThieu, 0);
  const chuaCoViTri = phanCong.filter(nv => !nv.maViTri).length;

  return <section className="rounded-xl border border-line bg-canvas p-4" aria-label="Đề xuất nhân sự">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Đề xuất nhân sự</h3>
      {data && <span aria-live="polite" className={'rounded-md px-2 py-1 text-xs font-semibold ' +
        (tongThieu ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800')}>
        {tongThieu ? 'Thiếu ' + tongThieu + ' người' : 'Đủ theo đề xuất'}
      </span>}
    </div>
    {deXuat.loading && <p role="status" className="mt-2 text-sm text-muted">Đang tính đề xuất…</p>}
    {deXuat.error && <div className="mt-3 flex flex-wrap items-center gap-2">
      <InlineError>{deXuat.error}</InlineError><button className={kieuNutPhu} type="button" onClick={deXuat.reload}>Thử lại</button>
    </div>}
    {data && <>
      <p className="mt-1 text-xs text-muted">
        {data.caoDiem ? 'Khung cao điểm cuối tuần' : 'Định mức thường'}
        {data.phongKetThucSatNhau >= 3 && ' · ' + data.phongKetThucSatNhau + ' phòng có phim kết thúc trong 15 phút'}
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {thongKe.map(v => <li key={v.maViTri}>
          <button type="button" aria-pressed={maViTri === v.maViTri} aria-controls={ungVienId}
            aria-label={'Lọc ứng viên ' + v.tenViTri + ', đã xếp ' + v.daXep + ', đề xuất ' + v.soNguoiDeXuat}
            onClick={() => onChonViTri(maViTri === v.maViTri ? '' : v.maViTri)}
            className={'w-full rounded-lg border px-3 py-2 text-left text-xs hover:border-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ' +
              (maViTri === v.maViTri ? 'border-brand bg-white' : 'border-line bg-white')}>
            <span className="block font-semibold text-ink">{v.tenViTri}</span>
            <span className="mt-1 block text-muted">{v.daXep}/{v.soNguoiDeXuat} người</span>
            {v.conThieu > 0 && <span className="mt-1 block font-medium text-amber-800">Thiếu {v.conThieu}</span>}
          </button>
        </li>)}
      </ul>
      {chuaCoViTri > 0 && <p className="mt-2 text-xs text-muted">{chuaCoViTri} người chưa gán vị trí.</p>}
    </>}
  </section>;
}

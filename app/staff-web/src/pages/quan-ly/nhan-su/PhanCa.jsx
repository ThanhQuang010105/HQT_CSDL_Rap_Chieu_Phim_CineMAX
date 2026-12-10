import React, { useCallback, useState } from 'react';
import { duongDanNhanSu } from '../../../api/nhanSu';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import { kieuNutPhu } from '../kho/giaoDienKho';
import { ngayViet, oNhap } from './GiaoDienNhanSu';
import PhanCaDrawer from './PhanCaDrawer';
import useDuLieuNhanSu from './useDuLieuNhanSu';
import { congNgay, dauTuan, ngayVN } from './ngayPhanCa';

const thu = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export default function PhanCa({ docBanNhap }) {
  const [tuan, setTuan] = useState(() => dauTuan(ngayVN()));
  const [selected, setSelected] = useState(null);
  const [oDangChon, setODangChon] = useState(null);
  const [toast, setToast] = useState('');
  const dismiss = useCallback(() => setToast(''), []);
  const ds = useDuLieuNhanSu(duongDanNhanSu('phan-ca', { tuNgay: tuan }));
  const cacNgay = thu.map((_, i) => congNgay(tuan, i));
  const homNay = ngayVN();
  const cacCa = ds.data?.cacCa ?? [];
  const coCaTuDong = ds.data?.phanCong.some(p => p.nguoiPhanCa === null);
  const phanCongTheoO = new Map();
  for (const p of ds.data?.phanCong ?? []) {
    const key = p.maCa + '/' + p.ngayLam;
    const roster = phanCongTheoO.get(key) ?? [];
    roster.push(p);
    phanCongTheoO.set(key, roster);
  }

  function dongCa(ca) {
    const caoDiem = ca.tenCa === 'Ca cao điểm tối';
    const tenCa = caoDiem ? 'Cao điểm' : ca.tenCa;
    return <tr key={ca.maCa}>
      <th scope="row" className="pb-1 pr-3 text-left font-semibold text-ink">{tenCa}
        <span className="mt-0.5 block whitespace-nowrap text-xs font-normal tabular-nums text-muted">{ca.gioBatDau.slice(0, 5)}–{ca.gioKetThuc.slice(0, 5)}</span>
      </th>
      {cacNgay.map(ngay => {
        const key = ca.maCa + '/' + ngay;
        const roster = phanCongTheoO.get(key) ?? [];
        const dangChon = oDangChon === key;
        const tone = dangChon ? 'bg-blue-700 text-white hover:bg-blue-800'
          : !roster.length ? 'bg-canvas text-muted hover:bg-line'
            : caoDiem ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
              : 'bg-blue-100 text-blue-900 hover:bg-blue-200';
        return <td key={ngay} className="pb-1 pr-1 last:pr-0">
          <button type="button" onClick={() => { setODangChon(key); setSelected({ ca, ngay, roster }); }}
            aria-pressed={dangChon}
            aria-label={(tenCa) + ', ' + ngayViet(ngay) + ', ' + roster.length + ' nhân viên'}
            className={'flex min-h-[72px] w-full cursor-pointer flex-col items-center justify-center rounded-xl py-2 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 motion-safe:transition-colors ' + tone}>
            <span className="text-xl font-semibold tabular-nums">{roster.length || '—'}</span>
            {roster.length > 0 && <span className="text-xs">người</span>}
          </button>
        </td>;
      })}
    </tr>;
  }

  return <section className="overflow-hidden rounded-xl border border-line bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-5">
      <div><div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">Quản lý lịch làm việc</h2>
        {ds.data?.daLapTuDong && <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800">
          {coCaTuDong ? 'Có ca được xếp tự động' : 'Đã kiểm tra lịch tuần'}
        </span>}
      </div>
        <p className="mt-1 text-sm tabular-nums text-muted">{ngayViet(tuan).slice(0, 5)} – {ngayViet(cacNgay[6])}</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={kieuNutPhu} onClick={() => setTuan(congNgay(tuan, -7))}>Tuần trước</button>
        <input type="date" aria-label="Chọn ngày trong tuần" className={oNhap + ' !w-auto'} value={tuan} min="1900-01-08" max="9999-12-22"
          onChange={e => { if (e.target.value && e.target.validity.valid) setTuan(dauTuan(e.target.value)); }} />
        <button type="button" className={kieuNutPhu} onClick={() => setTuan(congNgay(tuan, 7))}>Tuần sau</button>
      </div>
    </div>
    {ds.loading && <p role="status" className="px-4 pb-5 text-sm text-muted">Đang tải lịch phân ca…</p>}
    {ds.error && <div className="space-y-3 px-4 pb-4"><InlineError>{ds.error}</InlineError>
      <button type="button" className={kieuNutPhu} onClick={ds.reload}>Thử lại</button></div>}
    {ds.data && <div className="overflow-x-auto px-4 pb-4 sm:px-5">
      <table className="w-full min-w-[650px] table-fixed text-sm">
        <caption className="sr-only">Lịch phân ca theo tuần</caption>
        <thead className="text-xs font-semibold text-ink">
          <tr><th scope="col" className="w-28 text-left"><span className="sr-only">Ca làm</span></th>
            {cacNgay.map((ngay, i) => <th scope="col" key={ngay} className="pb-3 text-center">
              <span aria-current={ngay === homNay ? 'date' : undefined}
                className={ngay === homNay ? 'rounded-md bg-blue-50 px-2 py-1 text-blue-800' : ''}>{thu[i]} · {ngay.slice(8)}</span>
            </th>)}
          </tr>
        </thead>
        <tbody>{cacCa.map(dongCa)}</tbody>
      </table>
      {!cacCa.length && <p className="p-4 text-sm text-muted">Chưa có ca làm trong hệ thống.</p>}
    </div>}
    {selected && <PhanCaDrawer selected={selected} docBanNhap={docBanNhap} close={() => setSelected(null)}
      reload={() => { setSelected(null); ds.reload(); }}
      saved={() => { setSelected(null); ds.reload(); setToast('Đã lưu phân công ca.'); }} />}
    <Toast message={toast} onDismiss={dismiss} />
  </section>;
}

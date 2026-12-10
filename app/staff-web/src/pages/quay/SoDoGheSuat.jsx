import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import InlineError from '../../components/ui/InlineError';
import { laySoDoGhe, laySuatChieu } from '../../api/quay';
import SoDoGhe, { ChuThichGhe } from './SoDoGhe';
import { NutQuayLai } from './PhieuVe';
import { khung, nutPhu } from './kieu';
import { cacNgayBan, gioPhut } from './banVe';

// Xem nhanh tình trạng ghế của một suất (chỉ xem, không giữ ghế).
export default function SoDoGheSuat() {
  const ngayBan = useMemo(() => cacNgayBan(), []);
  const [ngay, setNgay] = useState(ngayBan[0].giaTri);
  const [dsSuat, setDsSuat] = useState([]);
  const [maSuat, setMaSuat] = useState('');
  const [soDo, setSoDo] = useState(null);
  const [loi, setLoi] = useState(null);
  const [tai, setTai] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    laySuatChieu(ngay, ctrl.signal).then(setDsSuat).catch(error => { if (!ctrl.signal.aborted) setLoi(error.message); });
    return () => ctrl.abort();
  }, [ngay]);

  useEffect(() => {
    if (!maSuat) return undefined;
    const ctrl = new AbortController();
    laySoDoGhe(maSuat, ctrl.signal).then(kq => { setSoDo(kq); setLoi(null); })
      .catch(error => { if (!ctrl.signal.aborted) setLoi(error.message); });
    return () => ctrl.abort();
  }, [maSuat, tai]);

  const dem = soDo ? soDo.ghe.reduce((d, g) => ({ ...d, [g.tenTrangThai]: (d[g.tenTrangThai] ?? 0) + 1 }), {}) : {};
  return (
    <div className="quay-vung pt-3">
      <NutQuayLai />
      <h2 className="mb-4 text-2xl font-semibold tracking-tight">Sơ đồ ghế</h2>
      <section className={`${khung} p-4`}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold">Ngày
            <select value={ngay} onChange={event => { setNgay(event.target.value); setMaSuat(''); setSoDo(null); }}
              className="mt-1 block min-h-11 rounded-lg border border-line px-3">
              {ngayBan.map(n => <option key={n.giaTri} value={n.giaTri}>{n.nhan}</option>)}
            </select>
          </label>
          <label className="min-w-[16rem] flex-1 text-sm font-semibold">Suất chiếu
            <select value={maSuat} onChange={event => { setMaSuat(event.target.value); setSoDo(null); }}
              className="mt-1 block min-h-11 w-full rounded-lg border border-line px-3">
              <option value="">— Chọn suất —</option>
              {dsSuat.map(s => <option key={s.maSuatChieu} value={s.maSuatChieu}>{gioPhut(s.thoiGianBatDau)} · {s.tenPhim} · {s.tenPhong} ({s.soGheTrong}/{s.tongSoGhe} trống)</option>)}
            </select>
          </label>
          <button type="button" className={nutPhu} disabled={!maSuat} onClick={() => setTai(n => n + 1)}><Icon name="refresh" />Làm mới</button>
        </div>
        {loi && <InlineError className="mt-3">{loi}</InlineError>}
        {soDo && (
          <div className="mt-5 space-y-3">
            <SoDoGhe dsGhe={soDo.ghe} chiXem />
            <ChuThichGhe phuThuVip={soDo.suat.phuThuGheVIP} heSoDoi={soDo.suat.heSoGheDoi} />
            <p className="text-sm text-muted">{Object.entries(dem).map(([ten, so]) => `${ten}: ${so}`).join(' · ')}</p>
          </div>
        )}
      </section>
    </div>
  );
}

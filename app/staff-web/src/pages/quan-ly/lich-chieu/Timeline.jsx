import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { gioCua, phutTuNgay, sangGio } from './tinhLich';

const donVi = 0.93;
const mauPhim = ['var(--cm-brand)', 'var(--cm-success)', 'var(--cm-warning)', 'var(--cm-muted)'];

export default function Timeline({ ngay, phong, suat, toanBoSuat, thamSo, onCreate, onDetail, moi, homNay, bayGio }) {
  const [lucNay, setLucNay] = useState(bayGio);
  const scheduler = useRef(null);
  const suatMoi = useRef(null);
  const thaySuatMoi = suat.some(item => item.maSuatChieu === moi);
  useEffect(() => {
    if (!thaySuatMoi || !scheduler.current || !suatMoi.current) return;
    const viewport = scheduler.current;
    const vung = viewport.getBoundingClientRect();
    const event = suatMoi.current.getBoundingClientRect();
    if (event.left < vung.left + 144 || event.right > vung.right) {
      viewport.scrollLeft += event.left - vung.left - 156;
    }
  }, [moi, thaySuatMoi]);
  useEffect(() => {
    const timer = setInterval(() => setLucNay(bayGio()), 30000);
    return () => clearInterval(timer);
  }, [bayGio]);
  const dau = Math.max(0, Math.floor(Math.min(thamSo.gioMoCua,
    ...toanBoSuat.map(item => phutTuNgay(item.thoiGianBatDau, ngay))) / 60) * 60);
  const cuoi = Math.ceil(Math.max(thamSo.gioDongCua, dau + 60,
    ...toanBoSuat.map(item => phutTuNgay(item.thoiGianKetThuc, ngay))) / 60) * 60;
  const moc = Array.from({ length: (cuoi - dau) / 60 }, (_, i) => dau + i * 60);
  const trai = phut => (phut - dau) * donVi;
  const phutHienTai = phutTuNgay(lucNay, ngay);

  return <div ref={scheduler} className="relative max-h-[calc(100dvh-17rem)] min-h-44 overflow-auto rounded-xl border border-line bg-white">
    <div style={{ minWidth: 144 + trai(cuoi) }}>
      <div className="sticky top-0 z-30 flex border-b border-line bg-canvas text-xs font-semibold text-muted">
        <div className="sticky left-0 z-10 w-36 shrink-0 border-r border-line bg-canvas px-3 py-3">Phòng chiếu</div>
        {moc.map(phut => <div key={phut} className="min-w-0 flex-1 border-r border-line px-2 py-3">
          {sangGio(phut)}{phut >= 1440 ? ' +1' : ''}
        </div>)}
      </div>
      {phong.map(room => {
        const lyDoKhoa = ngay < homNay ? 'Không thể tạo suất cho ngày đã qua.' : room.trangThai === 'Bảo trì'
          ? 'Phòng đang bảo trì. Kỹ thuật cần kiểm tra và chuyển sang Sẵn sàng trước khi xếp lịch.' : '';
        const cuaPhong = toanBoSuat.filter(item => item.maPhong === room.maPhong && item.trangThai !== 'Đã hủy');
        function moKhoang(phut) {
          if (phut < thamSo.gioMoCua || phut >= thamSo.gioDongCua) return;
          if (cuaPhong.some(item => phut >= phutTuNgay(item.thoiGianBatDau, ngay) && phut < phutTuNgay(item.thoiGianKetThuc, ngay))) return;
          onCreate(room.maPhong, sangGio(phut));
        }
        return <div key={room.maPhong} className="flex border-b border-line last:border-0">
          <div className="sticky left-0 z-20 flex w-36 shrink-0 items-center justify-between gap-1 border-r border-line bg-canvas p-2">
            <div className="min-w-0"><p className="truncate text-sm font-semibold" title={room.tenPhong}>{room.tenPhong}</p><p className="text-xs text-muted">{room.loaiPhong}</p>
              {room.trangThai === 'Bảo trì' && <span className="mt-1 inline-flex rounded bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-warning">Bảo trì</span>}</div>
            <button type="button" className="rounded p-2 text-muted hover:bg-white disabled:opacity-40" aria-label={`Tạo suất tại ${room.tenPhong}`}
              title={lyDoKhoa || `Tạo suất tại ${room.tenPhong}`}
              disabled={ngay < homNay || room.trangThai === 'Bảo trì'} onClick={() => onCreate(room.maPhong)}><Plus size={15} /></button>
          </div>
          <div className="relative flex min-h-20 flex-1">
            {moc.map(phut => <button key={phut} type="button" tabIndex={-1}
              aria-label={`${room.tenPhong} lúc ${sangGio(phut)}`} title={lyDoKhoa || undefined} className="min-w-0 flex-1 border-r border-line enabled:hover:bg-canvas" disabled={ngay < homNay || phut >= thamSo.gioDongCua || room.trangThai === 'Bảo trì'}
              onClick={event => {
                const bounds = event.currentTarget.getBoundingClientRect();
                const offset = Math.min(59, Math.max(0, 60 * (event.clientX - bounds.left) / bounds.width));
                moKhoang(phut + Math.floor(offset / 5) * 5);
              }} />)}
            {suat.filter(item => item.maPhong === room.maPhong).map(item => {
              const start = Math.max(dau, phutTuNgay(item.thoiGianBatDau, ngay));
              const end = phutTuNgay(item.thoiGianKetThuc, ngay);
              const mau = mauPhim[(item.maPhim || 0) % mauPhim.length];
              const gio = `${gioCua(item.thoiGianBatDau)}–${gioCua(item.thoiGianKetThuc)}`;
              return <button key={item.maSuatChieu} ref={item.maSuatChieu === moi ? suatMoi : null} type="button" onClick={() => onDetail(item)}
                title={`${item.tenPhim} · ${gio} · ${item.trangThai}`}
                className={`absolute inset-y-2 z-10 overflow-hidden rounded-lg border px-2 text-left text-xs hover:brightness-95 ${item.maSuatChieu === moi ? 'ring-2 ring-brand' : ''}`}
                style={{ left: `${100 * (start - dau) / (cuoi - dau)}%`, width: `${100 * (end - start) / (cuoi - dau)}%`, borderColor: `rgb(${mau} / .5)`, backgroundColor: `rgb(${mau} / .19)` }}>
                <strong className="block truncate text-ink">{item.tenPhim}</strong>
                <span className="block truncate tabular-nums text-ink">{gio}</span>
                <span className="block truncate text-muted">{item.trangThai}</span>
              </button>;
            })}
            {ngay === homNay && phutHienTai >= dau && phutHienTai < cuoi &&
              <span aria-label="Giờ hiện tại" className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-danger" style={{ left: `${100 * (phutHienTai - dau) / (cuoi - dau)}%` }} />}
          </div>
        </div>;
      })}
      {!phong.length && <p className="p-4 text-sm text-muted">Không có phòng chiếu phù hợp.</p>}
    </div>
  </div>;
}

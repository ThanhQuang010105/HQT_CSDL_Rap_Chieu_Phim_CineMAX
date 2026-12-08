import React from 'react';
import { dinhDangTien, nhomGheTheoHang } from './banVe';

// Trạng thái ghế theo rap.vw_SoDoGhe: 0 Trống, 1 Đang giữ chỗ, 2 Đã bán, 3 Bảo trì.
const KIEU_LOAI = {
  'Thường': 'border-slate-300 bg-white text-ink hover:border-brand hover:bg-brand/5',
  VIP: 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100',
  'Đôi': 'border-pink-400 bg-pink-50 text-pink-900 hover:bg-pink-100',
};
const KIEU_TRANG_THAI = {
  1: 'border-orange-300 bg-orange-100 text-orange-800 cursor-not-allowed',
  2: 'border-slate-300 bg-slate-300 text-slate-600 cursor-not-allowed',
  3: 'border-slate-200 bg-[repeating-linear-gradient(45deg,#e2e8f0_0_4px,#f8fafc_4px_8px)] text-slate-400 cursor-not-allowed',
};
const DANG_CHON = 'border-brand bg-brand text-white hover:bg-brand-dark';

function O({ ghe, dangChon, khoa, chiXem, onChon }) {
  const trong = ghe.trangThaiGhe === 0;
  const kieu = dangChon ? DANG_CHON : trong ? KIEU_LOAI[ghe.loaiGhe] ?? KIEU_LOAI['Thường'] : KIEU_TRANG_THAI[ghe.trangThaiGhe];
  const rong = ghe.loaiGhe === 'Đôi' ? 'w-[4.75rem]' : 'w-9';
  const nhan = `Ghế ${ghe.tenGhe}, ${ghe.loaiGhe}, ${trong ? dinhDangTien(ghe.giaGhe) : ghe.tenTrangThai}`;
  return (
    <button type="button" aria-pressed={dangChon} aria-label={nhan} title={nhan}
      disabled={chiXem || !trong || (khoa && !dangChon)} onClick={() => onChon(ghe)}
      className={`grid h-9 ${rong} shrink-0 place-items-center rounded-md border text-[11px] font-semibold tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-100 ${kieu} ${khoa && !dangChon && trong ? 'opacity-50' : ''}`}>
      {ghe.tenGhe}
    </button>
  );
}

export function ChuThichGhe({ phuThuVip, heSoDoi }) {
  const muc = [
    ['border-slate-300 bg-white', 'Thường'],
    ['border-amber-400 bg-amber-50', `VIP${phuThuVip ? ` (+${dinhDangTien(phuThuVip)})` : ''}`],
    ['border-pink-400 bg-pink-50 w-6', `Đôi${heSoDoi ? ` (×${Number(heSoDoi)})` : ''}`],
    ['border-brand bg-brand', 'Đang chọn'],
    ['border-orange-300 bg-orange-100', 'Đang giữ'],
    ['border-slate-300 bg-slate-300', 'Đã bán'],
    [KIEU_TRANG_THAI[3], 'Bảo trì'],
  ];
  return (
    <ul aria-label="Chú thích ghế" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
      {muc.map(([kieu, nhan]) => (
        <li key={nhan} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`inline-block h-4 w-4 rounded border ${kieu}`} />{nhan}
        </li>
      ))}
    </ul>
  );
}

export default function SoDoGhe({ dsGhe, chon = new Set(), onChon = () => {}, khoaThem = false, chiXem = false }) {
  const hang = nhomGheTheoHang(dsGhe);
  return (
    <div className="overflow-x-auto pb-2">
      <div className="mx-auto w-max min-w-full">
        <div aria-hidden="true" className="mx-auto mb-6 w-4/5 max-w-xl">
          <div className="h-1.5 rounded-full bg-gradient-to-r from-brand/20 via-brand to-brand/20" />
          <p className="mt-1 text-center text-[11px] font-semibold uppercase tracking-[0.3em] text-muted">Màn hình</p>
        </div>
        <div role="group" aria-label="Sơ đồ ghế" className="space-y-2">
          {hang.map(({ hang: tenHang, ghe }) => (
            <div key={tenHang} className="flex items-center justify-center gap-2">
              <span aria-hidden="true" className="w-5 shrink-0 text-center text-xs font-bold text-muted">{tenHang}</span>
              <div className="flex gap-1.5">
                {ghe.map(g => (
                  <O key={g.maGhe} ghe={g} dangChon={chon.has(g.maGhe)} khoa={khoaThem} chiXem={chiXem} onChon={onChon} />
                ))}
              </div>
              <span aria-hidden="true" className="w-5 shrink-0 text-center text-xs font-bold text-muted">{tenHang}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

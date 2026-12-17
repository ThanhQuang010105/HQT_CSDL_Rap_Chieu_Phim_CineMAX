import React, { useId, useState } from 'react';
import { Poster } from '../../quan-tri/phim/PhimMedia';
import { goiYPhim, nhanTuoi } from './tinhLich';

const moTaPhim = phim => `${phim.tenPhim} · ${phim.thoiLuong} phút · ${nhanTuoi(phim.gioiHanTuoi)}`;

// Ô gõ tìm phim có gợi ý (combobox). Chỉ chọn được phim có trong danh mục.
export default function ChonPhim({ cacPhim, cacSuat, maPhim, onChon, kieuNhan, kieuO }) {
  const id = useId();
  const phimChon = cacPhim.find(phim => String(phim.maPhim) === maPhim);
  const [chu, setChu] = useState(null); // null: đang hiện tên phim đã chọn
  const [mo, setMo] = useState(false);
  const [viTri, setViTri] = useState(0);

  const tuKhoa = chu ?? '';
  const goiY = goiYPhim(cacPhim, tuKhoa, cacSuat);
  const dangHien = chu ?? (phimChon ? moTaPhim(phimChon) : '');
  const viTriHopLe = Math.min(viTri, Math.max(goiY.length - 1, 0));

  function chon(phim) {
    onChon(String(phim.maPhim));
    setChu(null);
    setMo(false);
  }

  function xuLyPhim(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!mo) { setMo(true); return; }
      const buoc = event.key === 'ArrowDown' ? 1 : -1;
      setViTri((viTriHopLe + buoc + goiY.length) % Math.max(goiY.length, 1));
    } else if (event.key === 'Enter' && mo) {
      event.preventDefault();
      if (goiY[viTriHopLe]) chon(goiY[viTriHopLe]);
    } else if (event.key === 'Escape') {
      setMo(false);
      setChu(null);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={`${id}-o`} className={kieuNhan}>Phim</label>
      <input id={`${id}-o`} role="combobox" aria-expanded={mo} aria-controls={`${id}-ds`} aria-autocomplete="list"
        aria-activedescendant={mo && goiY.length ? `${id}-${goiY[viTriHopLe].maPhim}` : undefined}
        autoComplete="off" required={!phimChon} placeholder="Gõ tên hoặc mã phim"
        className={kieuO} value={dangHien}
        onFocus={event => { setMo(true); setViTri(0); event.target.select(); }}
        onBlur={() => { setMo(false); setChu(null); }}
        onChange={event => {
          setChu(event.target.value);
          setMo(true);
          setViTri(0);
          if (maPhim) onChon('');
        }}
        onKeyDown={xuLyPhim} />
      {mo && (
        <ul id={`${id}-ds`} role="listbox" aria-label="Gợi ý phim"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-line bg-white py-1 text-sm shadow-lg">
          {goiY.map((item, i) => (
            <li key={item.maPhim} id={`${id}-${item.maPhim}`} role="option" aria-selected={i === viTriHopLe}
              onMouseDown={event => { event.preventDefault(); chon(item); }}
              onMouseEnter={() => setViTri(i)}
              className={'flex cursor-pointer items-center justify-between gap-3 px-3 py-2 ' + (i === viTriHopLe ? 'bg-blue-50' : '')}>
              <Poster objectKey={item.objectKey} className="movie-table-poster shrink-0" />
              <span className="min-w-0 flex-1 font-medium">{item.tenPhim}
                {(item.tinhTrang || item.batDau) && <span className="block text-xs text-muted">{[
                  item.tinhTrang, item.batDau && 'Từ ' + item.batDau.split('-').reverse().join('/'),
                ].filter(Boolean).join(' · ')}</span>}
              </span>
              <span className="shrink-0 text-xs text-muted">{item.thoiLuong} phút · {nhanTuoi(item.gioiHanTuoi)}</span>
            </li>
          ))}
          {!goiY.length && <li role="status" className="px-3 py-2 text-muted">Không có phim nào khớp “{tuKhoa.trim()}”.</li>}
        </ul>
      )}
    </div>
  );
}

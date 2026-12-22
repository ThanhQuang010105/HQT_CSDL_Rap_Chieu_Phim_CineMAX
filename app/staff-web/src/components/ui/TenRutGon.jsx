import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Tooltip from './Tooltip';

function viTriTenDayDu(phanTu) {
  if (phanTu.scrollWidth <= phanTu.clientWidth) return null;
  const khung = phanTu.getBoundingClientRect();
  if (khung.bottom <= 0 || khung.top >= window.innerHeight) return null;
  const width = Math.min(352, window.innerWidth - 24);
  const left = Math.max(12, Math.min(khung.left, window.innerWidth - width - 12));
  return window.innerHeight - khung.bottom >= 96
    ? { left, width, top: khung.bottom + 6 }
    : { left, width, bottom: window.innerHeight - khung.top + 6 };
}

export default function TenRutGon({ ten, coTheFocus }) {
  const [viTri, setViTri] = useState(null);
  const mocTen = useRef(null);
  const dangHien = viTri !== null;

  useEffect(() => {
    if (!dangHien) return;
    const capNhatKhiCuon = () => {
      const phanTu = mocTen.current;
      setViTri(document.activeElement === phanTu ? viTriTenDayDu(phanTu) : null);
    };
    function dongKhiEscape(event) {
      if (event.key === 'Escape') setViTri(null);
    }
    window.addEventListener('scroll', capNhatKhiCuon, true);
    window.addEventListener('resize', capNhatKhiCuon);
    window.addEventListener('keydown', dongKhiEscape);
    return () => {
      window.removeEventListener('scroll', capNhatKhiCuon, true);
      window.removeEventListener('resize', capNhatKhiCuon);
      window.removeEventListener('keydown', dongKhiEscape);
    };
  }, [dangHien]);

  function hienTen(event) {
    setViTri(viTriTenDayDu(event.currentTarget));
  }

  return (
    <>
      <span ref={mocTen} tabIndex={coTheFocus ? 0 : undefined} onMouseEnter={hienTen} onFocus={hienTen}
        onMouseLeave={event => { if (document.activeElement !== event.currentTarget) setViTri(null); }}
        onBlur={() => setViTri(null)}
        className="block truncate rounded-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand">
        {ten}
      </span>
      {viTri && createPortal(
        <Tooltip aria-hidden="true" style={viTri} className="pointer-events-none fixed z-40">
          {ten}
        </Tooltip>,
        document.body,
      )}
    </>
  );
}

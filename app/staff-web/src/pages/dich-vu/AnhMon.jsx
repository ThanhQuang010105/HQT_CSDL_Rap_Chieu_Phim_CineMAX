import React, { useState } from 'react';

// Thay ảnh theo mã số trong CSDL, ví dụ: 1: 'https://.../bap-caramel.jpg'.
const anhTheoMaSanPham = {};
const anhTheoMaCombo = {};

const thuMucAnh = `${import.meta.env.BASE_URL}anh-mon-tam/`;
const anhTam = {
  'Bắp': ['bap.png'],
  'Nước': ['nuoc.png'],
  'Khác': ['do-an.png'],
  Souvenir: ['luu-niem.png'],
  Combo: ['bap.png', 'nuoc.png'],
};

export default function AnhMon({ maSanPham, maCombo, loaiSanPham, className = '', nho = false }) {
  const [anhLoi, setAnhLoi] = useState(null);
  const url = maCombo ? anhTheoMaCombo[maCombo] : anhTheoMaSanPham[maSanPham];
  const anh = anhTam[loaiSanPham] ?? anhTam[maCombo ? 'Combo' : 'Khác'];

  return (
    <div className={`grid min-w-0 place-items-center overflow-hidden rounded-md bg-canvas ${className}`}>
      {url && anhLoi !== url ? (
        <img src={url} alt="" loading="lazy" onError={() => setAnhLoi(url)} className="h-full w-full object-cover" />
      ) : (
        <div className={`flex h-[70%] w-full items-center justify-center gap-0.5 ${nho ? 'max-w-9 px-1' : 'max-w-32 px-2'}`}>
          {anh.map(tenTep => (
            <img key={tenTep} src={thuMucAnh + tenTep} alt="" loading="lazy"
              className={`h-full min-w-0 object-contain ${anh.length === 1 ? 'max-w-full' : 'max-w-[48%]'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

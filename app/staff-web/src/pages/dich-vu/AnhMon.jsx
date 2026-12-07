import React, { useState } from 'react';
import Icon from '../../components/Icon';
import urlAnhR2 from '../../components/urlAnhR2';

const iconTheoLoai = { 'Bắp': 'popcorn', 'Nước': 'drink', 'Khác': 'snack', Souvenir: 'bag', Combo: 'combo' };

export default function AnhMon({ objectKey, maCombo, loaiSanPham, className = '', nho = false }) {
  const [anhLoi, setAnhLoi] = useState(null);
  const [anhDaTai, setAnhDaTai] = useState(null);
  const url = urlAnhR2(objectKey);
  const dangTaiAnh = url && anhLoi !== url && anhDaTai !== url;

  return (
    <div className={`pos-photo grid min-w-0 place-items-center overflow-hidden ${nho ? 'pos-thumb' : ''} ${className}`}>
      {dangTaiAnh && <span className="pos-media-skeleton" aria-hidden="true" />}
      {url && anhLoi !== url ? (
        <img key={url} src={url} alt="" loading="lazy" decoding="async" onError={() => setAnhLoi(url)} onLoad={() => setAnhDaTai(url)}
          className={`h-full w-full object-contain p-1 ${dangTaiAnh ? 'opacity-0' : ''}`} />
      ) : (
        <span className="pos-photo-placeholder" aria-hidden="true">
          <Icon name={iconTheoLoai[maCombo == null ? loaiSanPham : 'Combo'] ?? 'package'} className={nho ? 'h-5 w-5' : 'h-10 w-10'} />
        </span>
      )}
    </div>
  );
}

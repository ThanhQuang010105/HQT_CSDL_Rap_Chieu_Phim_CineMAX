import React, { useState } from 'react';
import Icon from '../../../components/Icon';

const gocAnh = (import.meta.env.R2__PublicUrl ?? '').trim().replace(/\/+$/, '');

export default function AnhSanPham({ objectKey, className = '' }) {
  const [urlLoi, setUrlLoi] = useState(null);
  const url = gocAnh && objectKey
    ? `${gocAnh}/${objectKey.split('/').map(encodeURIComponent).join('/')}`
    : null;

  return (
    <div className={'grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-canvas text-muted ' + className}>
      {url && url !== urlLoi
        ? <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setUrlLoi(url)} />
        : <Icon name="package" />}
    </div>
  );
}

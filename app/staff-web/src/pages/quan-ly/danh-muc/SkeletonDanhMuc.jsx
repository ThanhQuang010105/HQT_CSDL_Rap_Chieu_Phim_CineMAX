import React from 'react';

const thanh = 'block h-3 rounded bg-slate-200 motion-safe:animate-pulse';

export default function SkeletonDanhMuc({ combo = false, soDong = 6, cot: cacCot }) {
  const cot = cacCot ?? (combo ? ['ma', 'ten', 'so', 'gia', 'trangThai', 'thaoTac']
    : ['ma', 'ten', 'loai', 'donVi', 'gia', 'trangThai', 'thaoTac']);

  return Array.from({ length: Math.min(Math.max(soDong, 1), 10) }, (_, index) => (
    <tr key={index} aria-hidden="true" className="h-[49px] border-t border-line">
      {cot.map(cot => (
        <td key={cot} className="px-3 py-0.5">
          {cot === 'ten' ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="h-8 w-8 shrink-0 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
              <span className={thanh + (index % 2 ? ' w-2/3' : ' w-4/5')} />
            </div>
          ) : <span className={thanh + (
            cot === 'gia' ? ' ml-auto w-20 max-w-full'
              : cot === 'so' ? ' ml-auto w-10'
              : cot === 'trangThai' ? ' h-5 w-20 max-w-full'
              : cot === 'thaoTac' ? ' mx-auto h-4 w-4'
              : ' w-3/4'
          )} />}
        </td>
      ))}
    </tr>
  ));
}

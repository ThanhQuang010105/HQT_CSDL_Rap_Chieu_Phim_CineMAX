import React, { useId, useState } from 'react';
import AnhMon from './AnhMon';
import { maDanhMuc } from './danhMuc';

const dinhDangSoTien = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function dinhDangTien(soTien) {
  return `${dinhDangSoTien.format(soTien)}\u00a0đ`;
}

export const thoiGian = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
export const nut = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed';
export const nutPhu = `${nut} border border-line bg-white text-ink hover:bg-canvas disabled:text-muted`;
export const nutChinh = `${nut} bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted`;

const SO_THANH_PHAN_HIEN_TRUOC = 3;

export function MonCanSoan({ thanhPhan, compact = false }) {
  const idDanhSach = useId();
  const [moRong, setMoRong] = useState(false);

  if (!thanhPhan.length) {
    return <p className="mt-2 text-sm text-amber-900">Phiếu thiếu chi tiết thành phần combo. Kiểm tra trước khi soạn.</p>;
  }

  const soThanhPhanAn = thanhPhan.length - SO_THANH_PHAN_HIEN_TRUOC;
  const coTheThuGon = compact && soThanhPhanAn > 0;
  const cacThanhPhanHienThi = coTheThuGon && !moRong ? thanhPhan.slice(0, SO_THANH_PHAN_HIEN_TRUOC) : thanhPhan;

  return (
    <div className={compact ? 'mt-1' : 'mt-2 rounded-lg bg-canvas px-3 py-2'}>
      {!compact && <p className="text-xs font-semibold text-muted">Cần soạn</p>}
      <ul id={idDanhSach} aria-label="Thành phần cần soạn"
        className={compact ? 'space-y-0.5 text-xs leading-5 text-muted' : 'mt-1 space-y-1 text-sm'}>
        {cacThanhPhanHienThi.map(({ maSanPham, tenSanPham, donViTinh, soLuong }) => (
          <li key={maSanPham} className={compact ? 'flex items-start gap-1.5' : 'flex items-start gap-2'}>
            <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums">
              {soLuong} {compact ? '×' : donViTinh.toLocaleLowerCase('vi-VN')}
            </span>
            <span className="min-w-0 break-words">{tenSanPham}</span>
          </li>
        ))}
      </ul>
      {coTheThuGon && (
        <button type="button" aria-expanded={moRong} aria-controls={idDanhSach}
          className="min-h-8 rounded text-xs font-semibold text-brand hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          onClick={() => setMoRong(hienTai => !hienTai)}>
          {moRong ? 'Thu gọn' : `Xem thêm ${soThanhPhanAn} thành phần`}
        </button>
      )}
    </div>
  );
}

export default function ChiTietPhieu({ cacDong, mucTheoMa, hienGia = true, hienThanhPhan = true, compact = false, hienAnh = compact }) {
  return (
    <ul aria-label="Món trong phiếu" className="divide-y divide-line">
      {cacDong.map(({ maChiTiet, tenMon, soLuong, donGia, laCombo, thanhPhan, maSanPham, maCombo, loaiSanPham }) => (
        <li key={maChiTiet} className={hienAnh ? 'pos-order-line flex items-start gap-3 py-3 text-sm' : 'py-3 text-sm'}>
          {hienAnh && <AnhMon objectKey={mucTheoMa?.[maDanhMuc({ maSanPham, maCombo })]?.objectKey}
            maCombo={maCombo} loaiSanPham={loaiSanPham} className="shrink-0" nho />}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words font-semibold text-ink">{tenMon}</p>
              {hienGia && <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums">{dinhDangTien(donGia * soLuong)}</span>}
            </div>
            <p className="mt-1 text-[13px] text-muted">
              {compact && hienGia ? <>{dinhDangTien(donGia)} × {soLuong}{laCombo && ' combo'}</>
                : <>Số lượng {soLuong}{laCombo && ' combo'}</>}
            </p>
            {hienThanhPhan && laCombo && <MonCanSoan thanhPhan={thanhPhan} compact={compact} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

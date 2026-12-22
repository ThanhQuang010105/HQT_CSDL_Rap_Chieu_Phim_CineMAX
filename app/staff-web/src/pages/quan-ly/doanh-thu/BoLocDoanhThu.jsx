import React, { useEffect, useRef, useState } from 'react';
import Icon from '../../../components/Icon';
import { dinhDangNgay, kyNhanh } from './duLieuDoanhThu';

const tuyChon = [
  ['hom-nay', 'Hôm nay'], ['7-ngay', '7 ngày'], ['30-ngay', '30 ngày'], ['thang', 'Tháng này'],
];

export default function BoLocDoanhThu({ yeuCau, loaiDangHien, onApply }) {
  const [banNhap, setBanNhap] = useState(null);
  const [loi, setLoi] = useState('');
  const nhomLoc = useRef(null);
  const dangMo = Boolean(banNhap);
  const nutTuyChinh = useRef(null);
  const tuNgayRef = useRef(null);
  const denNgayRef = useRef(null);

  useEffect(() => {
    if (!dangMo) return;
    function bamBenNgoai(event) {
      if (!nhomLoc.current?.contains(event.target)) setBanNhap(null);
    }
    document.addEventListener('pointerdown', bamBenNgoai);
    return () => document.removeEventListener('pointerdown', bamBenNgoai);
  }, [dangMo]);

  function dong() {
    setBanNhap(null);
    nutTuyChinh.current?.focus();
  }

  function apDung(event) {
    event.preventDefault();
    if (!banNhap.tuNgay) {
      setLoi('tu-ngay');
      tuNgayRef.current?.focus();
      return;
    }
    if (!banNhap.denNgay || banNhap.denNgay < banNhap.tuNgay) {
      setLoi('den-ngay');
      denNgayRef.current?.focus();
      return;
    }
    onApply('tuy-chinh', banNhap);
    dong();
  }

  return (
    <div ref={nhomLoc} className="ql9-ky-nhanh" role="group" aria-label="Kỳ báo cáo"
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setBanNhap(null);
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && banNhap) dong();
      }}>
      {tuyChon.map(([ma, nhan]) => (
        <button type="button" key={ma} aria-pressed={loaiDangHien === ma} onClick={() => {
          setBanNhap(null);
          onApply(ma, kyNhanh(ma));
        }}>{nhan}</button>
      ))}
      <button ref={nutTuyChinh} type="button" aria-expanded={Boolean(banNhap)} aria-controls={banNhap ? 'ql9-khoang-ngay' : undefined}
        aria-pressed={loaiDangHien === 'tuy-chinh'} onClick={() => {
          setLoi('');
          setBanNhap(banNhap ? null : { ...yeuCau.ky });
        }}>
        <Icon name="calendar" />Tùy chỉnh<Icon name="chevronDown" className="h-3 w-3" />
      </button>
      {banNhap && (
        <form id="ql9-khoang-ngay" className="ql9-khoang-ngay" onSubmit={apDung} noValidate aria-label="Chọn khoảng ngày">
          <div className="ql9-ngay-truong">
            <label htmlFor="ql9-tu-ngay">Từ ngày</label>
            <div data-co-ngay={Boolean(banNhap.tuNgay)}>
              <input id="ql9-tu-ngay" ref={tuNgayRef} type="date" required value={banNhap.tuNgay}
                aria-invalid={loi === 'tu-ngay' || undefined} aria-describedby={loi === 'tu-ngay' ? 'ql9-loi-ngay' : undefined}
                onChange={event => { setLoi(''); setBanNhap({ ...banNhap, tuNgay: event.target.value }); }} />
              <span aria-hidden="true">{banNhap.tuNgay ? dinhDangNgay(banNhap.tuNgay) : 'dd/mm/yyyy'}</span>
            </div>
          </div>
          <div className="ql9-ngay-truong">
            <label htmlFor="ql9-den-ngay">Đến ngày</label>
            <div data-co-ngay={Boolean(banNhap.denNgay)}>
              <input id="ql9-den-ngay" ref={denNgayRef} type="date" required value={banNhap.denNgay}
                aria-invalid={loi === 'den-ngay' || undefined} aria-describedby={loi === 'den-ngay' ? 'ql9-loi-ngay' : undefined}
                onChange={event => { setLoi(''); setBanNhap({ ...banNhap, denNgay: event.target.value }); }} />
              <span aria-hidden="true">{banNhap.denNgay ? dinhDangNgay(banNhap.denNgay) : 'dd/mm/yyyy'}</span>
            </div>
          </div>
          {loi && <p id="ql9-loi-ngay" role="alert">{loi === 'tu-ngay' ? 'Chọn ngày bắt đầu.' : banNhap.denNgay
            ? 'Ngày kết thúc phải từ ngày bắt đầu trở đi.' : 'Chọn ngày kết thúc.'}</p>}
          <footer>
            <button type="button" className="ql9-nut" onClick={dong}>Hủy</button>
            <button type="submit" className="ql9-nut ql9-nut-chinh">Xem báo cáo</button>
          </footer>
        </form>
      )}
    </div>
  );
}

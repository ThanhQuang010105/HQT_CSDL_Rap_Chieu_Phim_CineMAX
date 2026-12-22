import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import Icon from '../../components/Icon';
import ChiTietPhieu, { dinhDangTien, nutChinh, nutPhu, thoiGian } from './ChiTietPhieu';

function MaQrGiaLap({ phieu }) {
  const [maQr, setMaQr] = useState(null);
  const [loi, setLoi] = useState(false);
  const noiDung = `CINEMAX-DEMO:DV-${phieu.maDonHang}:${phieu.tongTien}:VND`;

  useEffect(() => {
    let conHieuLuc = true;
    QRCode.toDataURL(noiDung, { width: 180, margin: 4 })
      .then(anh => { if (conHieuLuc) setMaQr(anh); })
      .catch(() => { if (conHieuLuc) setLoi(true); });
    return () => { conHieuLuc = false; };
  }, [noiDung]);

  return (
    <figure className="mt-3 rounded-lg border border-line p-3 text-center">
      <div className="mx-auto grid min-h-[180px] w-full place-items-center">
        {maQr && <img src={maQr} width="180" height="180" alt="Mã QR chuyển khoản thử nghiệm CineMax" />}
        {loi && <p className="text-sm text-danger" role="alert">Chưa tạo được mã QR thử.</p>}
        {!maQr && !loi && <p className="text-sm text-muted" role="status">Đang tạo mã QR…</p>}
      </div>
      <figcaption className="text-sm font-semibold text-muted">QR giả lập · Không chuyển tiền thật</figcaption>
    </figure>
  );
}

export function HoaDonDichVu({ phieu, mucTheoMa }) {
  function noiDungHoaDon(dangIn = false) {
    return (
      <>
        <p className="text-sm font-semibold text-brand">{phieu.tenCumRap}</p>
        <h3 className="mt-1 text-lg font-bold text-ink">Hóa đơn HD-{phieu.maHoaDon}</h3>
        <p className="mt-1 text-sm text-muted">
          {phieu.ngayXuat && thoiGian.format(new Date(phieu.ngayXuat))}
          {' · '}{phieu.phuongThuc === 'QR' ? 'Chuyển khoản QR giả lập' : phieu.phuongThuc}
        </p>
        <div className={dangIn ? 'mt-4 border-y border-line' : 'mt-3'}>
          <ChiTietPhieu cacDong={phieu.cacDong} mucTheoMa={mucTheoMa} hienThanhPhan={!dangIn} compact={!dangIn} />
        </div>
        {dangIn && (
          <p className="mt-3 flex justify-between gap-3 text-base font-bold">
            <span>Đã thanh toán</span><span className="whitespace-nowrap tabular-nums">{dinhDangTien(phieu.tongTien)}</span>
          </p>
        )}
      </>
    );
  }

  return (
    <>
      <section>
        {noiDungHoaDon()}
        {phieu.phuongThuc === 'QR' && <MaQrGiaLap phieu={phieu} />}
      </section>
      {createPortal(
        <section id="hoa-don-dich-vu-in">
          {noiDungHoaDon(true)}
          {phieu.phuongThuc === 'QR' && <MaQrGiaLap phieu={phieu} />}
        </section>,
        document.body
      )}
    </>
  );
}

export default function ThanhToanTaiQuay({ dialogRef, phieu, choPhepQrGiaLap, dangXuLy, loi, onXacNhan }) {
  const [phuongThuc, setPhuongThuc] = useState('Tiền mặt');
  const [tienNhan, setTienNhan] = useState('');
  const tienNhanHopLe = /^\d+$/.test(tienNhan) && Number(tienNhan) >= phieu.tongTien;
  const duTien = phuongThuc === 'QR' || tienNhanHopLe;

  return (
    <dialog ref={dialogRef} aria-labelledby="thu-tien-tieu-de" onCancel={event => { if (dangXuLy) event.preventDefault(); }}
      className="pos-premium-dialog max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-line bg-white p-6 text-ink shadow-lg backdrop:bg-ink/40">
      <form onSubmit={event => { event.preventDefault(); if (duTien) onXacNhan(phuongThuc); }}>
        <h2 id="thu-tien-tieu-de" className="text-xl font-bold">Thanh toán phiếu #{phieu.maDonHang}</h2>
        <p className="pos-pay-total mt-3 flex justify-between gap-3 rounded-lg bg-brand/5 px-3 py-3 font-semibold">
          <span>Tổng phải thu</span><span className="whitespace-nowrap tabular-nums text-brand">{dinhDangTien(phieu.tongTien)}</span>
        </p>
        <fieldset disabled={dangXuLy} className="mt-4">
          <legend className="text-sm font-semibold">Phương thức thanh toán</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[['Tiền mặt', 'Tiền mặt'], ['QR', 'Chuyển khoản QR']].map(([ma, nhan]) => (
              <label key={ma} className="pos-pay-method flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/5">
                <input type="radio" name="phuong-thuc-dv" value={ma} checked={ma === phuongThuc}
                  disabled={ma === 'QR' && !choPhepQrGiaLap} onChange={() => setPhuongThuc(ma)} />
                <Icon name={ma === 'QR' ? 'qr' : 'cash'} />
                {nhan}
              </label>
            ))}
          </div>
          {!choPhepQrGiaLap && <p className="mt-2 text-sm text-muted">Chuyển khoản QR đang chờ tích hợp cổng thanh toán.</p>}
          {phuongThuc === 'Tiền mặt' ? (
            <div className="mt-4">
              <label className="block text-sm font-semibold" htmlFor="tien-nhan-dv">Tiền khách đưa (VND)</label>
              <input id="tien-nhan-dv" inputMode="numeric" maxLength={16} value={tienNhan}
                onChange={event => setTienNhan(event.target.value)} aria-describedby="tien-thua-dv"
                className="mt-2 min-h-11 w-full rounded-lg border border-line px-3 focus:outline focus:outline-2 focus:outline-brand" />
              <p id="tien-thua-dv" className={tienNhan && !tienNhanHopLe ? 'mt-2 text-sm text-danger' : 'mt-2 text-sm text-muted'}>
                {tienNhan && !tienNhanHopLe ? 'Nhập số tiền bằng hoặc lớn hơn tổng phải thu.' : `Tiền thừa: ${dinhDangTien(tienNhanHopLe ? Number(tienNhan) - phieu.tongTien : 0)}`}
              </p>
            </div>
          ) : <MaQrGiaLap phieu={phieu} />}
        </fieldset>
        {loi && <p role="alert" className="mt-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">{loi}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className={nutPhu} disabled={dangXuLy} onClick={() => dialogRef.current.close()}>
            <Icon name="close" />Đóng
          </button>
          <button type="submit" className={nutChinh} disabled={!duTien || dangXuLy}>
            <Icon name={dangXuLy ? 'refresh' : 'check'} className={`h-4 w-4 ${dangXuLy ? 'motion-safe:animate-spin' : ''}`} />
            {dangXuLy ? 'Đang xác nhận…' : phuongThuc === 'QR' ? 'Mô phỏng thu tiền và giao món' : 'Xác nhận thu tiền và giao món'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

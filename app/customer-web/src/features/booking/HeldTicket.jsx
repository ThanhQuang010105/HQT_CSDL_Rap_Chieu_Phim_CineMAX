import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { docChiTietPhieuDat } from '../../api/datVe';
import { dinhDangTien, dinhDangNgayGio } from '../../utils/datVeHelpers';
import { useBooking } from './BookingState';
import Dialog from '../../components/ui/Dialog';
import { cancelCurrentBooking } from './cancelBooking';
import { useCatalog } from '../movies/Catalog';
import CartTicket from './CartTicket';

export function isHeld(row) {
  return row?.trangThaiPhieu === 'Đang giữ chỗ' && row.trangThaiHoaDon === 'Chờ thanh toán'
    && row.soGiayConLai > 0 && row.danhSachVe?.length > 0;
}

export const reconcilingMessage = 'Cổng đã thu tiền. CineMax đang đối soát. Không thanh toán thêm.';

export default function HeldTicket({ row, owner, reload, presentation }) {
  const { clear, put, runExclusive } = useBooking();
  const { refresh } = useCatalog();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const id = row.maDatVe;
  const resumeRequest = useRef(null);
  useEffect(() => {
    const timer = setTimeout(reload, row.soGiayConLai * 1000 + 250);
    return () => {
      clearTimeout(timer);
      resumeRequest.current?.abort();
    };
  }, [row, reload]);

  async function resume() {
    if (busy || owner === null || row.choDoiSoat) return;
    const request = new AbortController();
    resumeRequest.current = request;
    setBusy(true);
    setError('');
    try {
      await runExclusive(async () => {
        // Số giây trên thẻ được tính khi tải giỏ, có thể đã cũ khi khách chọn phiếu.
        const fresh = await docChiTietPhieuDat(id, request.signal, true);
        if (request.signal.aborted) return;
        if (fresh?.maDatVe !== id || fresh.maKhachHang !== owner) {
          throw new Error('Chi tiết không khớp phiếu của bạn. Vui lòng kiểm tra lại.');
        }
        if (!isHeld(fresh) || fresh.choDoiSoat) {
          reload();
          return;
        }
        if (put(fresh, owner, { newHold: true })) navigate('/thanh-toan/' + id);
      });
    } catch (failure) {
      if (!request.signal.aborted) setError(failure.message);
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }

  async function cancel() {
    if (busy || row.choDoiSoat) return;
    setBusy(true);
    try {
      await runExclusive(async () => {
        await cancelCurrentBooking({ id, member: owner !== null, isCurrent: () => true, onCancelled: () => clear(id) });
        refresh();
        reload();
      });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); setAsk(false); }
  }

  const cart = presentation === 'cart';
  const notice = row.choDoiSoat ? <strong className={cart ? 'cart-notice' : undefined}>{reconcilingMessage}</strong>
    : owner === null && <p className={cart ? 'cart-notice' : undefined}>Nếu trả tại quầy, hãy đưa mã phiếu cho nhân viên trước hạn.</p>;
  const feedback = error && <p role="alert" className="field-error">{error}</p>;
  const actions = <div className={cart ? 'cart-actions' : 'dialog-actions'}>
    {owner !== null && !row.choDoiSoat && <button type="button" className={'btn-action btn-primary' + (cart ? ' cinema-cta' : '')} disabled={busy}
      onClick={resume}>Tiếp tục thanh toán</button>}
    <button className={'btn-action ' + (cart ? 'cinema-cta cart-secondary' : 'btn-ghost')} type="button" disabled={busy} onClick={reload}>Kiểm tra trạng thái</button>
    {!row.choDoiSoat && <button type="button" disabled={busy} className={'btn-action ' + (cart ? 'cart-cancel' : 'btn-ghost')} onClick={() => setAsk(true)}>Hủy giữ chỗ</button>}
  </div>;
  return <>
    {cart ? <CartTicket row={row}>{notice}{feedback}{actions}</CartTicket> : <article className="held-ticket surface">
      <h3>PD-{id} · HD-{row.maHoaDon}</h3>
      <p>{[row.tenPhim, row.tenCumRap, row.tenPhong, dinhDangNgayGio(row.thoiGianBatDau)].filter(Boolean).join(' · ')}</p>
      <p>Ghế {row.danhSachVe.map(v => v.maGheHienThi).join(', ')}</p>
      {row.donDichVu && <p>{row.donDichVu.danhSachMon?.map(item => item.soLuong + ' × ' + item.tenMon).join(', ')}</p>}
      <p>{dinhDangTien(row.tongThanhToan)} · Giữ đến {row.thoiGianHetHan?.replace('T',' ')}</p>
      {notice}{feedback}{actions}
    </article>}
    {ask && !row.choDoiSoat && <Dialog title={'Hủy phiếu PD-' + id + '?'} onClose={() => { if (!busy) setAsk(false); }}>
      <p>Ghế và các món đang giữ sẽ được trả lại.</p>
      <div className="dialog-actions"><button className="btn-action btn-ghost" type="button" disabled={busy} onClick={() => setAsk(false)}>Quay lại</button>
        <button className="btn-action btn-primary" type="button" disabled={busy} onClick={cancel}>Xác nhận hủy phiếu</button></div>
    </Dialog>}
  </>;
}

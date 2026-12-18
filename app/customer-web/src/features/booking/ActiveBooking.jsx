import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { docChiTietPhieuDat } from '../../api/datVe';
import { useSession } from '../auth/Session';
import { useBooking } from './BookingState';

export default function ActiveBooking({ page: Page }) {
  const id = Number(useParams().id);
  const { pathname } = useLocation();
  const { member } = useSession();
  const { booking, restoring, restoreError, restore } = useBooking();
  const [lookupError, setLookupError] = useState('');
  const validId = Number.isSafeInteger(id) && id > 0;
  useEffect(() => {
    if (restoring || booking || restoreError || !validId) return;
    const abort = new AbortController();
    const owner = member?.maKhachHang ?? null;
    docChiTietPhieuDat(id, abort.signal, owner !== null).then(phieu => {
      if (abort.signal.aborted) return;
      if (phieu?.maDatVe !== id || phieu.trangThaiPhieu !== 'Đang giữ chỗ') {
        setLookupError('Phiếu không còn ở trạng thái giữ chỗ.');
        return;
      }
      restore(phieu, owner);
    }).catch(failure => { if (!abort.signal.aborted) setLookupError(failure.message); });
    return () => abort.abort();
  }, [booking, id, member, restore, restoreError, restoring, validId]);
  if (restoring || (!booking && !restoreError && validId && !lookupError)) {
    return <section className="view-panel active"><p role="status">Đang đọc phiếu đặt vé…</p></section>;
  }
  if (booking?.phieu.maDatVe !== id) return <section className="view-panel active"><div className="surface">
    <h1>Phiếu đặt vé</h1>
    <p role="alert">{restoreError || lookupError || 'Không tìm thấy phiếu đang giữ trong phiên này.'}</p>
    <Link className="btn-action btn-ghost" to="/">Chọn suất chiếu</Link>
  </div></section>;
  if (booking.phieu.choDoiSoat && !pathname.startsWith('/thanh-toan/')) return <Navigate to={'/thanh-toan/' + id} replace />;
  return <Page key={id} booking={booking} />;
}

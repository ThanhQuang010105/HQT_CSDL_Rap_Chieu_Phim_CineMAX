import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { docChiTietPhieuDat } from '../../api/datVe';
import { coTheXemLichSu } from '../refunds/huyVe';
import { useSession } from '../auth/Session';
import TicketCancellation from '../refunds/TicketCancellation';
import { useCatalog } from '../movies/Catalog';
import { ElectronicTicket, TicketIcon, TicketLoading, TicketPaymentSummary } from './TicketPresentation';
import CheckoutProgress from '../payment/CheckoutProgress';
import './issuedTicket.css';

export default function IssuedTicket() {
  const id = Number(useParams().id);
  const [query] = useSearchParams();
  const { member } = useSession();
  const { rows, published } = useCatalog();
  const location = useLocation();
  const isMember = Boolean(member) && query.get('khach') !== 'vang-lai';
  const scope = member === undefined ? undefined : isMember ? member.maKhachHang : null;
  const [resultState, setResultState] = useState(null);
  const phieu = resultState?.scope === scope ? resultState?.phieu : null;
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [version, setVersion] = useState(0);
  const back = ['/', '/ve-cua-toi', '/tra-cuu-ve'].includes(location.state?.back)
    ? location.state.back : isMember ? '/ve-cua-toi' : '/tra-cuu-ve';
  const load = useCallback(async signal => {
    const result = await docChiTietPhieuDat(id, signal, isMember);
    if (signal?.aborted) return;
    if (!coTheXemLichSu(result, id)) throw new Error('Phiếu chưa có vé đã xuất để xem.');
    setResultState({ scope, phieu: result });
    setVersion(n => n + 1);
    setBlocked(false);
  }, [id, isMember, scope]);
  useEffect(() => {
    if (member === undefined || !Number.isInteger(id) || id <= 0) return;
    const abort = new AbortController();
    load(abort.signal).catch(failure => { if (!abort.signal.aborted) setError(failure.message); });
    return () => abort.abort();
  }, [id, load, member]);
  if (phieu?.maDatVe !== id) {
    if (!error && Number.isInteger(id) && id > 0) return <TicketLoading />;
    return <section className="view-panel active issued-page issued-load-error">
      <TicketIcon name="info" /><h1>Không thể tải vé</h1>
      <p role="alert">{error || 'Mã phiếu không hợp lệ.'}</p>
      <Link className="btn-action btn-ghost" to={back}>Quay lại danh sách vé</Link>
    </section>;
  }
  const valid = phieu.danhSachVe.filter(ve => ve.trangThai === 'Đã xuất');
  const show = rows?.find(row => row.maSuatChieu === phieu.maSuatChieu);
  const matches = published.filter(row => row.tenPhim === phieu.tenPhim);
  const metadata = published.find(row => show?.maPhim && row.maPhim === show.maPhim)
    ?? (matches.length === 1 ? matches[0] : null);
  const movie = { ...metadata, ...show, objectKey: show?.objectKey ?? metadata?.objectKey };
  return <section id="flow-step-4" className="view-panel active issued-page">
    <div className="issued-page-header"><h1 id="issued-title">Vé điện tử</h1></div>
    <CheckoutProgress step={3} />
    <div className="issued-workspace">
      <ElectronicTicket phieu={phieu} movie={movie} valid={valid} />
      <TicketPaymentSummary phieu={phieu} blocked={blocked} onCancel={() => setOpen(true)} />
    </div>
    <TicketCancellation key={version} phieu={phieu} member={isMember} open={open} reload={() => load()} onAwaitingRefresh={setBlocked} />
  </section>;
}

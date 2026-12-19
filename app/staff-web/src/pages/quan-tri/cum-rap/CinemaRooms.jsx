import React, { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import { docChiTietCumRap, xoaPhongCumRap } from '../../../api/cumRap';
import CinemaRoomDrawer from './CinemaRoomDrawer';

export default function CinemaRooms({ item, docBanNhap, onUpdated }) {
  const rooms = Array.isArray(item.phongChieu) ? item.phongChieu : [];
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  async function reload() { const fresh = await docChiTietCumRap(item.maCumRap); onUpdated(fresh); }
  async function remove() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await xoaPhongCumRap(item, deleting);
      setDeleting(null); setMessage('Đã xóa phòng và sơ đồ ghế chưa sử dụng.');
      await reload();
    } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setBusy(false); }
  }
  async function refreshAfterError() {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await reload(); setDeleting(null); setError(''); } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="cinema-panel">
    <div className="cinema-room-heading"><h2>Phòng chiếu và sơ đồ ghế</h2><button className={dialogPrimary + ' gap-2'} onClick={() => { setCreating(true); setMessage(''); }}><Plus size={16} />Khởi tạo phòng</button></div>
    <p className="text-muted text-sm">Mỗi phòng có sơ đồ ghế riêng. Tổng ghế của cụm rạp là tổng số ghế của tất cả phòng.</p>
    {message && <p role="status" className="text-sm text-success my-3">{message}</p>}
    {error && !deleting && <InlineError>{error}<button className={dialogSecondary} disabled={busy} onClick={refreshAfterError}>Tải lại dữ liệu</button></InlineError>}
    {rooms.length ? <div className="cinema-table-wrap"><table><thead><tr><th>Phòng</th><th>Định dạng</th><th className="number">Số ghế</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
      <tbody>{rooms.map(room => <tr key={room.maPhong}><td>{room.tenPhong}</td><td>{room.loaiPhong}</td><td className="number">{room.soGhe}</td><td>{room.trangThai}</td>
        <td><button className="cinema-icon-button cinema-danger" aria-label={'Xóa ' + room.tenPhong} onClick={() => { setDeleting(room); setError(''); }}><Trash2 size={16} /></button></td></tr>)}</tbody></table></div>
      : <p className="cinema-empty">Chưa có phòng chiếu. Khởi tạo phòng và sơ đồ ghế để bắt đầu thiết lập rạp.</p>}
    <p className="text-xs text-muted mt-3">Chỉ xóa phòng chưa phát sinh lịch chiếu hoặc dữ liệu nghiệp vụ. Phòng đã sử dụng được quản lý qua chức năng bảo trì.</p>
    {creating && <CinemaRoomDrawer item={item} docBanNhap={docBanNhap} onDismiss={() => setCreating(false)} onReload={reload}
      onSaved={async () => { await reload(); setCreating(false); setMessage('Đã khởi tạo phòng và sơ đồ ghế. Phòng chờ kỹ thuật kiểm tra trước khi vận hành.'); }} />}
    <ConfirmDialog open={!!deleting} title="Xóa phòng chưa sử dụng?" description={deleting?.tenPhong} confirmLabel="Xóa phòng" tone="danger" busy={busy}
      onDismiss={() => { if (!busy) { setDeleting(null); setError(''); } }} onConfirm={remove}>
      <p>Phòng và toàn bộ {deleting?.soGhe} vị trí ghế sẽ bị xóa. Hệ thống kiểm tra lại lịch chiếu, bảo trì và dữ liệu liên quan trước khi thực hiện.</p>
      {error && <InlineError>{error}<button className={dialogSecondary} disabled={busy} onClick={refreshAfterError}>Tải lại dữ liệu</button></InlineError>}
    </ConfirmDialog>
  </section>;
}

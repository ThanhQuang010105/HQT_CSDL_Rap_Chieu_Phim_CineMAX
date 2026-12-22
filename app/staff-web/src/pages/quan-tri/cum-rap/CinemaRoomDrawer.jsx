import React, { useRef, useState } from 'react';
import { Plus, Trash2, Wrench } from 'lucide-react';
import SideDrawer from '../../../components/ui/SideDrawer';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { taoPhongCumRap } from '../../../api/cumRap';
import CinemaSeatEditor from './CinemaSeatEditor';
import { initialSeatRows, resizeSeatRow, roomSeatPayload } from './seatLayout';

const initialRows = initialSeatRows;
export default function CinemaRoomDrawer({ item, docBanNhap, onDismiss, onSaved, onReload }) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState('2D Standard');
  const [rows, setRows] = useState(initialRows);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalidName, setInvalidName] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [created, setCreated] = useState(false);
  const [creationKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const dirty = !!name || format !== '2D Standard' || JSON.stringify(rows) !== JSON.stringify(initialRows());
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Phòng chiếu chưa lưu', description: 'Thông tin khởi tạo phòng chưa lưu sẽ bị bỏ.' });
  const dismiss = () => { if (!busy) { if (dirty && !created) setDiscard(true); else onDismiss(); } };
  const validRows = rows.every(row => Number.isInteger(Number(row.soGhe)) && Number(row.soGhe) >= 1 && Number(row.soGhe) <= 40);
  const total = rows.reduce((sum, row) => sum + (Number(row.soGhe) || 0), 0);
  const update = (index, value) => setRows(old => old.map((row, i) => i === index ? resizeSeatRow(row, value) : row));
  async function save(event) {
    event.preventDefault();
    if (lock.current) return;
    setInvalidName(!name.trim());
    if (!name.trim() || !validRows) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await taoPhongCumRap(item, { tenPhong: name.trim(), loaiPhong: format, khoaTao: creationKey,
        ...roomSeatPayload(rows) });
      setCreated(true);
      await onSaved();
    } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setBusy(false); }
  }
  async function reload() {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await onReload(); setError(''); } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setBusy(false); }
  }
  return <SideDrawer title="Khởi tạo phòng chiếu" subtitle={item.tenCumRap} widthClass="max-w-[720px]" busy={busy} onDismiss={dismiss}>
    <form className="cinema-form cinema-room-form" noValidate onSubmit={save}>
      <div className="cinema-form-body space-y-4">
        {error && <InlineError>{error}<button type="button" className={dialogSecondary} disabled={busy} onClick={reload}>Tải lại dữ liệu</button></InlineError>}
        <fieldset disabled={busy || created}>
          <div className="cinema-form-columns">
            <div className="cinema-field"><label htmlFor="cinema-room-name">Tên phòng *</label><input id="cinema-room-name" maxLength={50} value={name} aria-invalid={invalidName} aria-describedby={invalidName ? 'room-name-error' : undefined}
              onChange={event => { setName(event.target.value); setInvalidName(false); }} />{invalidName && <span id="room-name-error" role="alert">Vui lòng nhập tên phòng.</span>}</div>
            <div className="cinema-field"><label htmlFor="cinema-room-format">Định dạng</label><select id="cinema-room-format" value={format} onChange={event => setFormat(event.target.value)}>{['2D Standard', '3D', 'IMAX', 'ScreenX'].map(value => <option key={value}>{value}</option>)}</select></div>
          </div>
          <div className="cinema-room-heading"><h3>Sơ đồ ghế ban đầu</h3><span>{rows.length} hàng · {total} ghế</span></div>
          <p className="text-xs text-muted">Nhập số ghế mỗi hàng, sau đó chọn các vị trí trên sơ đồ để phân loại. Mặc định tất cả là ghế Thường.</p>
          <div className="cinema-room-rows">{rows.map((row, index) => <div className="cinema-room-row" key={row.hang}>
            <strong>Hàng {row.hang}</strong>
            <label className="cinema-field">Số ghế hàng {row.hang}<input type="number" min={1} max={40} step={1} value={row.soGhe}
              aria-invalid={!Number.isInteger(Number(row.soGhe)) || Number(row.soGhe) < 1 || Number(row.soGhe) > 40}
              onChange={event => update(index, event.target.value)} /></label>
            <button type="button" className="cinema-icon-button cinema-danger" aria-label={'Xóa hàng ' + row.hang} disabled={rows.length === 1}
              onClick={() => setRows(old => old.filter((_, i) => i !== index).map((value, i) => ({ ...value, hang: String.fromCharCode(65 + i) })))}><Trash2 size={16} /></button>
          </div>)}</div>
          {!validRows && <p role="alert" className="text-sm text-danger">Mỗi hàng cần từ 1 đến 40 ghế, nhập số nguyên.</p>}
          <button type="button" className={dialogSecondary + ' gap-2'} disabled={rows.length >= 26}
            onClick={() => setRows(old => [...old, { hang: String.fromCharCode(65 + old.length), soGhe: 8, types: Array(8).fill('Thường') }])}><Plus size={16} />Thêm hàng ghế</button>
          <CinemaSeatEditor key={rows.map(row => row.hang + ':' + row.soGhe).join(',')} rows={rows} onChange={setRows} disabled={busy || created} />
        </fieldset>
        <div className="cinema-room-notice"><Wrench size={18} aria-hidden="true" /><div><strong>Chờ kỹ thuật kiểm tra</strong>
          <p>Phòng mới ở trạng thái Bảo trì. Chuyển sang Sẵn sàng sau khi kiểm tra để bắt đầu xếp lịch.</p></div></div>
      </div>
      <footer className="cinema-form-footer"><button type="button" className={dialogSecondary} disabled={busy} onClick={dismiss}>Hủy</button>
        <button className={dialogPrimary} disabled={busy || !validRows}>{busy ? 'Đang xử lý…' : created ? 'Tải phòng đã tạo' : 'Khởi tạo phòng'}</button></footer>
    </form>
    <ConfirmDialog open={discard} title="Bỏ thiết lập phòng?" confirmLabel="Bỏ thay đổi" onDismiss={() => setDiscard(false)} onConfirm={onDismiss} />
  </SideDrawer>;
}

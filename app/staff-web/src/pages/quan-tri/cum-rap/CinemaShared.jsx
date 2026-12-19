import React, { useState } from 'react';
import { Building2, Check, ChevronRight, Circle, Ellipsis, TriangleAlert } from 'lucide-react';
import { dialogPrimary } from '../../../components/ui/Dialog';
import urlAnhR2 from '../../../components/urlAnhR2';
import MoviePopover from '../../../components/ui/MoviePopover';
import { dieuKienConThieu, tienDoRap, trangThaiRap } from './cinemaModel';

export function CinemaImage({ item, className = '' }) {
  const [failed, setFailed] = useState(null);
  const url = urlAnhR2(item.objectKey);
  return <div className={'cinema-image ' + (!(url && url !== failed) ? 'is-missing ' : '') + className}>{url && url !== failed
    ? <img src={url} alt={'Cụm rạp ' + item.tenCumRap} loading="lazy" onError={() => setFailed(url)} />
    : <span><Building2 aria-hidden="true" /><span>Chưa có ảnh đại diện</span></span>}</div>;
}
export function CinemaStatusBadge({ status }) {
  return <span className={'cinema-status status-' + trangThaiRap.indexOf(status)}><span aria-hidden="true">●</span>{status}</span>;
}
export function CinemaAttention({ item, onResolve }) {
  const missing = dieuKienConThieu(item);
  const steps = tienDoRap(item);
  if (!missing.length) return <div className="cinema-card-readiness">
    <div><span>Phòng sẵn sàng</span><strong>{item.soPhongSanSang}/{item.soPhong}</strong></div>
    <progress aria-label="Phòng sẵn sàng trong cụm rạp" value={item.soPhongSanSang} max={Math.max(1, item.soPhong)} />
    <p>Sẵn sàng và có ghế hoạt động</p>
    {onResolve && <button type="button" onClick={() => onResolve(steps)}>Xem phòng chiếu<ChevronRight size={13} aria-hidden="true" /></button>}
  </div>;
  const action = !steps[0].done ? 'Bổ sung thông tin' : !steps[1].done ? (item.maQuanLy ? 'Kiểm tra tài khoản' : 'Phân công quản lý') : 'Thiết lập phòng';
  return <div className="cinema-card-attention needs-attention">
    <TriangleAlert size={15} aria-hidden="true" /><div>
      {item.trangThai === 'Đang hoạt động' && <strong>Thiếu điều kiện vận hành</strong>}
      <p title={missing.join(' · ')}>{missing.join(' · ')}</p>
      {onResolve && <button type="button" onClick={() => onResolve(steps)}>{action}<ChevronRight size={13} aria-hidden="true" /></button>}
    </div>
  </div>;
}
export function CinemaSetupProgress({ item, onStatus }) {
  const steps = tienDoRap(item);
  const complete = steps.filter(step => step.done).length;
  const missing = dieuKienConThieu(item);
  return <section className="cinema-panel">
    <div className="cinema-operation"><h2>Trạng thái vận hành</h2><CinemaStatusBadge status={item.trangThai} />
      {item.trangThai !== 'Đang hoạt động' && onStatus && <>
        <button className={dialogPrimary + ' cinema-activate'} disabled={missing.length > 0} aria-describedby="cinema-activation-reason"
          onClick={() => onStatus(item, 'Đang hoạt động')}>Kích hoạt cụm rạp</button>
        <p id="cinema-activation-reason" className="text-xs text-muted">{missing.length ? 'Hoàn tất các mục còn thiếu bên dưới để kích hoạt.' : 'Đã đủ các điều kiện thiết lập. Xác nhận để bắt đầu vận hành.'}</p>
      </>}
    </div><h2>Tiến độ thiết lập</h2>
    <p className="text-muted">{complete}/{steps.length} điều kiện đã hoàn thành</p>
    <progress aria-label="Tiến độ thiết lập rạp" value={complete} max={steps.length} />
    <ol className="cinema-progress">{[...steps, { label: 'Đủ điều kiện kích hoạt', done: complete === steps.length }].map(step =>
      <li key={step.label}>{step.done ? <Check className="text-success" aria-hidden="true" /> : <Circle className="text-muted" aria-hidden="true" />}{step.label}</li>)}</ol>
    {missing.length > 0 && <ul className="cinema-missing-conditions" aria-label="Điều kiện còn thiếu">{missing.map(reason => <li key={reason}>{reason}</li>)}</ul>}
    <p className="text-muted text-xs">Điều kiện được kiểm tra lại khi xác nhận kích hoạt.</p>
  </section>;
}
export function CinemaMenu({ item, onEdit, onStatus }) {
  return <MoviePopover label={'Thao tác ' + item.tenCumRap} menu trigger={<Ellipsis size={18} />} triggerClass="cinema-icon-button">
    {close => <><button role="menuitem" onClick={() => { close(); onEdit(item); }}>Chỉnh sửa thông tin</button>
      {trangThaiRap.filter(status => status !== item.trangThai).map(status => <button role="menuitem" key={status}
        onClick={() => { close(); onStatus(item, status); }}>{status === 'Đang hoạt động' ? 'Kích hoạt cụm rạp' : status}</button>)}
    </>}
  </MoviePopover>;
}

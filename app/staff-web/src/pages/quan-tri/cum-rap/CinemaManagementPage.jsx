import React, { useEffect, useRef, useState } from 'react';
import { Building2, Grid2X2, List, Plus, RefreshCw, Search, UserRound } from 'lucide-react';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import { docChiTietCumRap, docQuanLyCumRap, doiTrangThaiCumRap } from '../../../api/cumRap';
import useCinemas from './useCinemas';
import { locCumRap, trangThaiRap } from './cinemaModel';
import { CinemaAttention, CinemaImage, CinemaMenu, CinemaStatusBadge } from './CinemaShared';
import CinemaFormDrawer from './CinemaFormDrawer';
import CinemaDetailPage from './CinemaDetailPage';
import './cinema.css';

export default function CinemaManagementPage({ docBanNhap }) {
  const { rows, loading, error, refresh } = useCinemas();
  const [filters, setFilters] = useState({ search: '', city: '', status: '', sort: 'name' });
  const [view, setView] = useState('grid');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(12);
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState('Tổng quan');
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [editor, setEditor] = useState(null);
  const [managers, setManagers] = useState([]);
  const [action, setAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const controller = useRef(null);
  const formRequest = useRef(null);
  const actionLock = useRef(false);
  useEffect(() => () => { controller.current?.abort(); formRequest.current?.abort(); }, []);
  const filtered = locCumRap(rows, filters);
  const last = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, last);
  const visible = filtered.slice((current - 1) * size, current * size);
  const updateFilter = (key, value) => { setFilters({ ...filters, [key]: value }); setPage(1); };
  async function openDetail(ma, tab = 'Tổng quan') {
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    setDetailTab(tab); setDetail({ maCumRap: ma }); setDetailLoading(true); setDetailError('');
    try { const item = await docChiTietCumRap(ma, request.signal); if (!request.signal.aborted) setDetail(item); }
    catch (failure) { if (!request.signal.aborted) setDetailError(failure.message); }
    finally { if (!request.signal.aborted) setDetailLoading(false); }
  }
  async function openEditor(item = null) {
    formRequest.current?.abort();
    const request = new AbortController(); formRequest.current = request;
    setFormError('');
    try {
      const [people, fresh] = await Promise.all([docQuanLyCumRap(request.signal), item ? docChiTietCumRap(item.maCumRap, request.signal) : null]);
      if (!request.signal.aborted) { setManagers(people); setEditor({ item: fresh }); }
    } catch (failure) { if (!request.signal.aborted) setFormError(failure.message); }
  }
  function chooseStatus(item, status) { setAction({ item, status }); setActionError(''); }
  async function changeStatus() {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true); setActionError('');
    try {
      await doiTrangThaiCumRap(action.item, action.status);
      setToast('Đã cập nhật trạng thái cụm rạp.'); setAction(null); refresh();
      if (detail) openDetail(detail.maCumRap);
    } catch (failure) { setActionError(failure.message); }
    finally { actionLock.current = false; setBusy(false); }
  }
  const actions = item => <CinemaMenu item={item} onEdit={openEditor} onStatus={chooseStatus} />;
  return <div className="cinema-workspace">
    <Toast message={toast} onDismiss={() => setToast('')} />
    {detail ? <>
      {detailLoading ? <div className="cinema-skeleton" role="status">Đang tải chi tiết cụm rạp…</div>
        : detailError ? <InlineError>{detailError}<button className={dialogSecondary} onClick={() => openDetail(detail.maCumRap)}>Thử lại</button><button className={dialogSecondary} onClick={() => setDetail(null)}>Về danh sách</button></InlineError>
          : <CinemaDetailPage key={detail.maCumRap + detailTab} initialTab={detailTab} item={detail} onBack={() => setDetail(null)} onEdit={openEditor} onStatus={chooseStatus} docBanNhap={docBanNhap} onUpdated={fresh => { setDetail(fresh); refresh(); }} />}
    </> : <>
      <header className="cinema-page-heading"><div><h1>Quản lý cụm rạp</h1><p className="text-muted">Quản lý thông tin và tiến độ vận hành chuỗi rạp CineMax.</p></div>
        <div className="cinema-actions"><button aria-label="Tải lại danh sách" className={dialogSecondary} disabled={loading} onClick={refresh}><RefreshCw size={17} /></button>
          <button className={dialogPrimary} onClick={() => openEditor()}><Plus size={17} className="mr-2" />Thêm cụm rạp</button></div></header>
      <section className="cinema-statistics" aria-label="Thống kê toàn chuỗi">{[['Tổng số cụm rạp', rows.length], ['Đang hoạt động', rows.filter(x => x.trangThai === trangThaiRap[1]).length],
        ['Chuẩn bị vận hành', rows.filter(x => x.trangThai === trangThaiRap[0]).length], ['Tạm ngừng hoạt động', rows.filter(x => x.trangThai === trangThaiRap[2]).length]].map(([label, count]) =>
        <div key={label}><span>{label}</span><strong>{loading ? '—' : count}</strong></div>)}</section>
      <section className="cinema-toolbar" aria-label="Lọc cụm rạp">
        <label className="cinema-search"><Search size={17} aria-hidden="true" /><input aria-label="Tìm cụm rạp" placeholder="Tìm tên, mã cụm rạp hoặc địa chỉ" value={filters.search} onChange={e => updateFilter('search', e.target.value)} /></label>
        <select aria-label="Tỉnh thành" value={filters.city} onChange={e => updateFilter('city', e.target.value)}><option value="">Tất cả tỉnh / thành</option>
          {[...new Set(rows.map(item => item.thanhPho))].sort((a, b) => a.localeCompare(b, 'vi')).map(city => <option key={city}>{city}</option>)}</select>
        <select aria-label="Trạng thái cụm rạp" value={filters.status} onChange={e => updateFilter('status', e.target.value)}><option value="">Tất cả trạng thái</option>{trangThaiRap.map(status => <option key={status}>{status}</option>)}</select>
        <select aria-label="Sắp xếp cụm rạp" value={filters.sort} onChange={e => updateFilter('sort', e.target.value)}><option value="name">Tên A–Z</option><option value="newest">Mới tạo trước</option></select>
        <div className="cinema-view-toggle"><button className="cinema-icon-button" aria-label="Dạng thẻ" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><Grid2X2 size={18} /></button>
          <button className="cinema-icon-button" aria-label="Dạng bảng" aria-pressed={view === 'table'} onClick={() => setView('table')}><List size={18} /></button></div>
      </section>
      {loading ? <div className="cinema-grid" role="status" aria-label="Đang tải cụm rạp">{[1, 2, 3, 4].map(key => <div key={key} className="cinema-skeleton" />)}</div>
        : error ? <InlineError>{error}<button className={dialogSecondary} onClick={refresh}>Thử lại</button></InlineError>
          : !filtered.length ? <div className="cinema-empty cinema-panel"><Building2 size={36} aria-hidden="true" /><h2>{rows.length ? 'Không tìm thấy cụm rạp phù hợp' : 'Chưa có cụm rạp'}</h2>
            <p className="text-muted">{rows.length ? 'Thay đổi tìm kiếm hoặc bộ lọc để xem kết quả.' : 'Thêm cụm rạp để bắt đầu thiết lập.'}</p>
            {rows.length ? <button className={dialogSecondary} onClick={() => { setFilters({ search: '', city: '', status: '', sort: 'name' }); setPage(1); }}>Xóa bộ lọc</button>
              : <button className={dialogPrimary} onClick={() => openEditor()}>Thêm cụm rạp</button>}</div>
            : view === 'grid' ? <div className="cinema-grid">{visible.map(item => <article key={item.maCumRap} className="cinema-card">
              <div className="cinema-card-media"><CinemaImage item={item} /><CinemaStatusBadge status={item.trangThai} /></div><div className="cinema-card-body">
                <h2 title={item.tenCumRap}>{item.tenCumRap}</h2>
                <p className="cinema-card-address" title={item.diaChi}>{item.diaChi} · {item.thanhPho}</p>
                <ul className="cinema-card-numbers" aria-label="Quy mô cụm rạp"><li><strong>{item.soPhong}</strong> phòng</li><li><strong>{item.soGhe}</strong> ghế</li><li><strong>{item.soNhanVien}</strong> nhân viên</li></ul>
                <p className={'cinema-manager ' + (!item.tenQuanLy ? 'text-muted' : '')}><UserRound size={15} aria-hidden="true" /><span>{item.tenQuanLy || 'Chưa phân công quản lý'}</span></p>
                <CinemaAttention item={item} onResolve={steps => !steps[0].done || !steps[1].done ? openEditor(item) : openDetail(item.maCumRap, 'Cơ sở vật chất')} />
                <div className="cinema-card-actions"><button className={dialogSecondary} onClick={() => openDetail(item.maCumRap)}>Xem chi tiết</button>{actions(item)}</div>
              </div></article>)}</div>
              : <div className="cinema-table-wrap"><table><thead><tr><th>Cụm rạp</th><th>Địa chỉ</th><th>Quản lý</th><th className="number">Phòng</th><th className="number">Nhân viên</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>{visible.map(item => <tr key={item.maCumRap}><td><button className="cinema-table-name" onClick={() => openDetail(item.maCumRap)}><CinemaImage item={item} /><span>{item.tenCumRap}</span></button></td>
                  <td className="cinema-table-address" title={item.diaChi}>{item.diaChi}<small>{item.thanhPho}</small></td><td>{item.tenQuanLy || 'Chưa phân công'}</td>
                  <td className="number">{item.soPhong}</td><td className="number">{item.soNhanVien}</td><td><CinemaStatusBadge status={item.trangThai} /></td><td>{actions(item)}</td></tr>)}</tbody></table></div>}
      {!loading && !error && filtered.length > 0 && <footer className="cinema-pagination"><span>{(current - 1) * size + 1}–{Math.min(current * size, filtered.length)} / {filtered.length} cụm rạp · Trang {current}/{last}</span>
        <label>Số rạp/trang <select aria-label="Số cụm rạp mỗi trang" value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); }}>{[12, 24, 48, 100].map(value => <option key={value}>{value}</option>)}</select></label>
        <button className={dialogSecondary} disabled={current === 1} onClick={() => setPage(current - 1)}>Trước</button><button className={dialogSecondary} disabled={current === last} onClick={() => setPage(current + 1)}>Sau</button></footer>}
    </>}
    {formError && <InlineError>{formError}</InlineError>}
    {editor && <CinemaFormDrawer key={editor.item?.maCumRap || 'new'} item={editor.item} managers={managers} docBanNhap={docBanNhap}
      onDismiss={() => setEditor(null)} onSaved={(ma, close, message) => { refresh(); if (message) setToast(message); if (close) { setEditor(null); if (detail) openDetail(ma); } }} />}
    <ConfirmDialog open={!!action} title={action?.status === 'Đang hoạt động' ? 'Kích hoạt cụm rạp?' : 'Thay đổi trạng thái cụm rạp?'}
      description={action?.item.tenCumRap} confirmLabel="Xác nhận" busy={busy} tone={action?.status?.includes('ngừng') ? 'danger' : undefined}
      onDismiss={() => { if (!busy) setAction(null); }} onConfirm={changeStatus}>
      <p>Trạng thái mới: <strong>{action?.status}</strong></p><p className="mt-2 text-sm text-muted">Hệ thống kiểm tra điều kiện và nghiệp vụ chưa xử lý. Thao tác này không tự hủy vé hoặc hoàn tiền.</p>
      {actionError && <InlineError>{actionError}<button className={dialogSecondary} onClick={() => { const ma = action.item.maCumRap; setAction(null); openDetail(ma); }}>Tải lại chi tiết</button></InlineError>}
    </ConfirmDialog>
  </div>;
}

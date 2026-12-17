import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock3, Filter, Globe2, Grid2X2, List, MoreHorizontal, Plus, RefreshCw, Search } from 'lucide-react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import Dialog, { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import PhimEditor from './PhimEditor';
import { Poster, TrailerPreview } from './PhimMedia';
import { gioViet, goiPhim, ngayViet, nhanCongBo, nhanTuoi } from './phimApi';
import './danhMucPhim.css';

const initialFilter = { tim: '', suDung: '', tuoi: '', sapXep: 'ten' };
const sizes = { grid: [24, 48, 96], table: [20, 50, 100] };
const quickFilters = [
  ['all', 'Tất cả'], ['published', 'Đã công bố'], ['unpublished', 'Chưa công bố'],
  ['scheduled', 'Lên lịch công bố'], ['disabled', 'Ngừng sử dụng'],
];

function TrangThai({ item, kind }) {
  const state = kind === 'use' ? (item.dangSuDung ? 2 : 0) : item.trangThaiCongBo;
  const label = kind === 'use' ? (item.dangSuDung ? 'Đang sử dụng' : 'Ngừng sử dụng') : nhanCongBo[state];
  return <span className={'movie-status movie-status-' + (kind === 'use' && !item.dangSuDung ? 'disabled' : state)}>{label}</span>;
}

function ChiTiet({ item, onBack, onEdit, onActions }) {
  const production = [
    ['Đạo diễn', item.daoDien], ['Diễn viên', item.dienVien], ['Quốc gia', item.quocGia],
    ['Ngôn ngữ gốc', item.ngonNgu], ['Thể loại', item.theLoai],
    ['Thời lượng', item.thoiLuong ? item.thoiLuong + ' phút' : null],
    ['Phân loại độ tuổi', nhanTuoi(item.gioiHanTuoi)],
  ];
  return <div className="movie-detail">
    <button type="button" className="movie-back" onClick={onBack}><ArrowLeft size={16} /> Danh mục phim <span aria-hidden="true">/</span> Chi tiết phim</button>
    <div className="movie-detail-columns">
      <div className="movie-detail-main">
        <header className="movie-detail-hero movie-panel">
      <Poster objectKey={item.objectKey} className="movie-detail-poster" />
      <div className="movie-detail-heading">
        <p className="movie-eyebrow">HỒ SƠ PHIM <span>·</span> MÃ {item.maPhim}</p>
        <h1>{item.tenPhim}</h1>
        {item.tenGoc && <p className="movie-original">{item.tenGoc}</p>}
        <div className="movie-detail-facts">
          {item.thoiLuong > 0 && <span><Clock3 size={15} /> {item.thoiLuong} phút</span>}
          <span className="movie-age">{nhanTuoi(item.gioiHanTuoi)}</span>
          {item.theLoai && <span>{item.theLoai}</span>}
          {item.ngayKhoiChieu && <span><CalendarDays size={15} /> {ngayViet(item.ngayKhoiChieu)}</span>}
        </div>
        <div className="movie-detail-actions">
          <button type="button" className={dialogPrimary} onClick={onEdit}>Chỉnh sửa phim</button>
          {item.linkTrailer && <TrailerPreview link={item.linkTrailer} />}
          <button type="button" className="movie-icon movie-icon-ghost" aria-label="Thao tác phim" title="Thao tác phim" onClick={onActions}><MoreHorizontal size={18} /></button>
        </div>
      </div>
        </header>
        <section className="movie-panel"><h2>Nội dung phim</h2>
          <p className={'movie-synopsis' + (item.moTa ? '' : ' movie-missing')}>{item.moTa || 'Chưa cập nhật nội dung phim'}</p></section>
        <section className="movie-panel"><h2>Thông tin sản xuất</h2>
          <dl className="movie-info-grid">{production.map(([label, value]) => <div key={label}>
            <dt>{label}</dt><dd className={value ? '' : 'movie-missing'}>{value || 'Chưa cập nhật'}</dd></div>)}</dl></section>
      </div>
      <aside className="movie-detail-side" aria-label="Quản trị phim">
        <section className="movie-panel movie-admin-card">
        <div className="movie-admin-title"><Globe2 size={18} /><h2>Công bố phim</h2></div>
        <TrangThai item={item} />
        <dl className="movie-side-facts">
          <div><dt>Ngày khởi chiếu</dt><dd className={item.ngayKhoiChieu ? '' : 'movie-missing'}>{item.ngayKhoiChieu ? ngayViet(item.ngayKhoiChieu) : 'Chưa thiết lập'}</dd></div>
          <div><dt>Thời điểm công bố</dt><dd className={item.ngayCongBo ? '' : 'movie-missing'}>{item.ngayCongBo ? gioViet(item.ngayCongBo) : 'Chưa thiết lập'}</dd></div>
        </dl>
        <button type="button" className="movie-gold-button" onClick={onEdit}>{item.choPhepCongBo ? 'Điều chỉnh công bố' : 'Thiết lập công bố'}</button>
        </section>
        <section className="movie-panel movie-admin-card">
          <h2>Trạng thái sử dụng</h2><TrangThai item={item} kind="use" />
          <p className="movie-side-help">{item.dangSuDung ? 'Phim có thể được dùng trong hệ thống.' : 'Phim đã ngừng sử dụng trong hệ thống.'}</p>
          <button type="button" className={'movie-side-button' + (item.dangSuDung ? ' movie-side-button-danger' : '')} onClick={onActions}>{item.dangSuDung ? 'Ngừng sử dụng' : 'Kích hoạt lại'}</button>
          {item.ngayCapNhat && <p className="movie-updated">Cập nhật gần nhất: {gioViet(item.ngayCapNhat)}</p>}
        </section>
      </aside>
    </div>
  </div>;
}

export default function DanhMucPhim({ docBanNhap }) {
  const [view, setView] = useState(() => localStorage.getItem('cinemax.movieView') === 'table' ? 'table' : 'grid');
  const [size, setSize] = useState(() => localStorage.getItem('cinemax.movieView') === 'table' ? 20 : 24);
  const [filter, setFilter] = useState(initialFilter);
  const [quick, setQuick] = useState('all');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [screen, setScreen] = useState({ type: 'list' });
  const [menu, setMenu] = useState(null);
  const [action, setAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const filterPopover = useRef(null);

  useEffect(() => {
    function closeOnOutside(event) {
      if (filterPopover.current && !filterPopover.current.contains(event.target)) filterPopover.current.open = false;
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape' && filterPopover.current?.open) {
        filterPopover.current.open = false;
        filterPopover.current.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (screen.type !== 'list') return;
    const abort = new AbortController();
    const params = new URLSearchParams({ trang: page, coTrang: size });
    for (const [key, value] of Object.entries(filter)) if (value) params.set(key, value);
    if (quick === 'disabled') params.set('suDung', 'false');
    if (quick === 'published') params.set('congBo', '2');
    if (quick === 'unpublished') params.set('congBo', '0');
    if (quick === 'scheduled') params.set('congBo', '1');
    const timer = setTimeout(async () => {
      try {
        const result = await goiPhim('?' + params, { signal: abort.signal });
        if (abort.signal.aborted) return;
        const last = Math.max(1, Math.ceil(result.tong / size));
        if (page > last) { setPage(last); return; }
        setList(result);
      } catch (failure) { if (!abort.signal.aborted) setError(failure.message); }
    }, 180);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [filter, quick, page, size, revision, screen.type]);

  function refresh() {
    setError(''); setList(null); setRevision(value => value + 1);
  }
  function changeFilter(name, value) {
    if (name === 'suDung' && quick === 'disabled' && value === 'true') setQuick('all');
    setFilter(current => ({ ...current, [name]: value })); setPage(1); refresh();
  }
  function changeQuick(value) {
    if (value === 'disabled') setFilter(current => ({ ...current, suDung: '' }));
    setQuick(value); setPage(1); refresh();
  }
  function switchView(next) {
    if (next === view) return;
    localStorage.setItem('cinemax.movieView', next);
    setView(next); setSize(next === 'grid' ? 24 : 20); setPage(1); refresh();
  }
  function goList() {
    setScreen({ type: 'list' }); refresh();
  }

  async function openFilm(type, maPhim) {
    setMenu(null);
    setScreen({ type: 'loading', target: type, maPhim });
    try {
      const item = await goiPhim('/' + maPhim);
      setScreen({ type, item });
    } catch (failure) { setScreen({ type: 'error', target: type, maPhim, message: failure.message }); }
  }

  async function openActions(item) {
    setActionError('');
    setMenu(item);
    setBusy(true);
    try {
      const full = await goiPhim('/' + item.maPhim);
      setMenu(full);
    } catch (failure) { setActionError(failure.message); }
    finally { setBusy(false); }
  }

  async function askAction(kind) {
    const item = menu;
    setMenu(null);
    setAction({ kind, item, count: null });
    if (kind !== 'disable') return;
    setBusy(true);
    try {
      const impact = await goiPhim('/' + item.maPhim + '/anh-huong');
      setAction({ kind, item, count: impact.soSuatChieu });
    } catch (failure) { setActionError(failure.message); }
    finally { setBusy(false); }
  }

  async function confirmAction() {
    const { item, kind } = action;
    const publication = kind === 'publish' || kind === 'unpublish';
    setBusy(true);
    setActionError('');
    try {
      await goiPhim('/' + item.maPhim + (publication ? '/cong-bo' : '/su-dung'), {
        method: 'PUT',
        data: publication
          ? { phienBan: item.phienBan, choPhepCongBo: kind === 'publish' }
          : { phienBan: item.phienBan, dangSuDung: kind === 'enable' },
      });
      setAction(null);
      setToast('Đã cập nhật trạng thái phim.');
      if (screen.type === 'detail') await openFilm('detail', item.maPhim);
      else refresh();
    } catch (failure) { setActionError(failure.message); }
    finally { setBusy(false); }
  }

  const currentRows = list?.items ?? [];
  const lastPage = Math.max(1, Math.ceil((list?.tong ?? 0) / size));
  const titleAction = { publish: 'Công bố phim ngay', unpublish: 'Ngừng công bố phim', disable: 'Ngừng sử dụng phim', enable: 'Kích hoạt lại phim' };
  const ellipsis = item => <button type="button" className="movie-icon" onClick={() => openActions(item)}
    aria-label={'Thao tác ' + item.tenPhim}><MoreHorizontal size={19} /></button>;
  const filmName = item => <button className="movie-film-name"
    title={item.tenPhim} onClick={() => openFilm('detail', item.maPhim)}>{item.tenPhim}</button>;
  const number = item => <span className="text-xs text-muted">Mã {item.maPhim}</span>;
  const select = (name, label, choices) => <select aria-label={label} value={filter[name]}
    onChange={event => changeFilter(name, event.target.value)}>
    {choices.map(([value, text]) => <option value={value} key={value}>{text}</option>)}
  </select>;

  return <div className="movie-workspace">
    <Toast message={toast} onDismiss={() => setToast('')} />
    {screen.type !== 'list' && screen.type !== 'editor' && screen.type !== 'detail' && <button className="movie-back" onClick={goList}><ArrowLeft size={16} /> Danh mục phim</button>}
    {screen.type === 'loading' && <p role="status">Đang tải thông tin phim…</p>}
    {screen.type === 'error' && <InlineError>{screen.message}
      <button className={dialogSecondary + ' ml-2'} onClick={() => openFilm(screen.target, screen.maPhim)}>Thử lại</button>
    </InlineError>}
    {screen.type === 'editor' && <PhimEditor key={screen.item?.phienBan || 'new'} item={screen.item} docBanNhap={docBanNhap}
      onCancel={goList} onSaved={id => { setToast('Đã lưu phim.'); openFilm('detail', id); }}
      onReload={id => openFilm('editor', id)} />}
    {screen.type === 'detail' && <ChiTiet item={screen.item} onBack={goList} onEdit={() => setScreen({ type: 'editor', item: screen.item })}
      onActions={() => openActions(screen.item)} />}
    {screen.type === 'list' && <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold">Danh mục phim</h1>
          <p className="text-sm text-muted">Quản lý dữ liệu phim dùng chung trên toàn hệ thống CineMax.</p></div>
        <div className="flex gap-2">
          <button className="movie-icon" aria-label="Làm mới danh mục" title="Làm mới danh mục" onClick={refresh}><RefreshCw size={17} /></button>
          <button className={dialogPrimary + ' gap-2'} onClick={() => setScreen({ type: 'editor' })}><Plus size={17} /> Thêm phim</button>
        </div>
      </header>
      <div className="movie-tools">
        <div className="movie-tool-top">
          <label className="movie-search"><Search size={17} aria-hidden="true" />
            <input placeholder="Tìm mã, tên phim hoặc tên gốc" aria-label="Tìm phim" value={filter.tim} maxLength={200}
              onChange={event => changeFilter('tim', event.target.value)} /></label>
          <div className="movie-tool-selects">
            {select('sapXep', 'Sắp xếp phim', [['ten', 'Tên phim A–Z'], ['khoi-chieu', 'Khởi chiếu mới nhất'], ['cap-nhat', 'Cập nhật mới nhất']])}
            <details ref={filterPopover} className="movie-filter-popover"><summary><Filter size={16} /> Lọc thêm{filter.tuoi || filter.suDung ? <span className="movie-filter-dot" /> : null}</summary>
              <div className="movie-filter-content"><label>Phân loại độ tuổi
                {select('tuoi', 'Phân loại độ tuổi', [['', 'Mọi độ tuổi'], ...[0, 13, 16, 18].map(age => [String(age), nhanTuoi(age)])])}</label>
                <label>Trạng thái sử dụng
                  {select('suDung', 'Trạng thái sử dụng', [['', 'Mọi trạng thái'], ['true', 'Đang sử dụng'], ['false', 'Ngừng sử dụng']])}</label>
              </div></details>
            <div className="movie-view-switch" role="group" aria-label="Chế độ hiển thị">
              <button className="movie-icon" aria-label="Dạng lưới" title="Dạng lưới" aria-pressed={view === 'grid'} onClick={() => switchView('grid')}><Grid2X2 size={17} /></button>
              <button className="movie-icon" aria-label="Dạng bảng" title="Dạng bảng" aria-pressed={view === 'table'} onClick={() => switchView('table')}><List size={18} /></button>
            </div>
          </div>
        </div>
        <div className="movie-quick-row" role="group" aria-label="Lọc nhanh phim">
          <div className="movie-quick-filters">{quickFilters.map(([value, label]) =>
            <button type="button" key={value} className="movie-quick-filter" aria-pressed={quick === value}
              onClick={() => changeQuick(value)}>{label}</button>)}</div>
          {list && <span className="movie-result-count">{list.tong} phim</span>}
        </div>
      </div>
      {error ? <InlineError>{error} <button className={dialogSecondary} onClick={refresh}>Thử lại</button></InlineError>
        : !list ? <div className={view === 'grid' ? 'movie-grid' : 'space-y-2'} aria-label="Đang tải phim" role="status">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className={'rounded-lg bg-line motion-safe:animate-pulse ' +
            (view === 'grid' ? 'aspect-[2/3]' : 'h-16')} />)}
        </div>
        : !currentRows.length ? <div className="movie-panel text-center text-muted">
          {filter.tim || filter.suDung || filter.congBo || filter.tuoi || quick !== 'all'
            ? <>Không tìm thấy phim phù hợp với bộ lọc hiện tại. <button className="underline" onClick={() => { setFilter(initialFilter); setQuick('all'); setPage(1); refresh(); }}>Xóa bộ lọc</button></>
            : 'Chưa có phim trong danh mục. Thêm phim đầu tiên để bắt đầu.'}
        </div>
        : view === 'grid' ? <div className="movie-grid">{currentRows.map(item => <article className="movie-card" key={item.maPhim}>
          <button className="movie-poster-link" aria-label={'Xem ' + item.tenPhim} onClick={() => openFilm('detail', item.maPhim)}>
            <Poster objectKey={item.objectKey} />
            {!item.dangSuDung && <span className="movie-poster-badge">Ngừng sử dụng</span>}
          </button>
          <div className="movie-card-body">
            <div className="movie-card-title-row">{filmName(item)}</div>
            <p className="movie-card-meta">{[
              item.thoiLuong > 0 ? item.thoiLuong + ' phút' : null,
              nhanTuoi(item.gioiHanTuoi),
              item.ngayKhoiChieu ? ngayViet(item.ngayKhoiChieu) : null,
            ].filter(Boolean).join(' · ')}</p>
            <div className="movie-card-footer"><TrangThai item={item} />{ellipsis(item)}</div>
          </div>
        </article>)}</div>
        : <div className="movie-table"><table><thead><tr>{['Phim', 'Thời lượng', 'Phân loại', 'Ngày khởi chiếu', 'Trạng thái sử dụng', 'Công bố', 'Thao tác'].map(label =>
          <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{currentRows.map(item => <tr key={item.maPhim}>
            <td><div className="movie-table-film"><Poster objectKey={item.objectKey} className="movie-table-poster" />
              <div className="movie-table-title">{filmName(item)}{number(item)}</div></div></td>
            <td>{item.thoiLuong ? item.thoiLuong + ' phút' : <span className="movie-missing">Chưa cập nhật</span>}</td><td>{nhanTuoi(item.gioiHanTuoi)}</td><td>{item.ngayKhoiChieu ? ngayViet(item.ngayKhoiChieu) : <span className="movie-missing">Chưa thiết lập</span>}</td>
            <td><TrangThai item={item} kind="use" /></td><td><TrangThai item={item} /></td><td>{ellipsis(item)}</td>
          </tr>)}</tbody></table></div>}
      {list && <footer className="movie-pagination">
        <span>{list.tong} phim · Trang {page}/{lastPage}</span>
        <label><select aria-label="Số phim mỗi trang" value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); refresh(); }}>
          {sizes[view].map(value => <option value={value} key={value}>{value} phim/trang</option>)}</select></label>
        <button className={dialogSecondary} disabled={page <= 1} onClick={() => { setPage(page - 1); refresh(); }}>Trang trước</button>
        <button className={dialogSecondary} disabled={page >= lastPage} onClick={() => { setPage(page + 1); refresh(); }}>Trang sau</button>
      </footer>}
    </>}
    <Dialog open={!!menu} title="Thao tác phim" description={menu?.tenPhim} busy={busy} onDismiss={() => setMenu(null)}>
      {actionError && <InlineError>{actionError}</InlineError>}
      {menu && <div className="grid gap-2">
        <button className={dialogSecondary} disabled={busy} onClick={() => openFilm('detail', menu.maPhim)}>Xem chi tiết</button>
        <button className={dialogSecondary} disabled={busy} onClick={() => openFilm('editor', menu.maPhim)}>Chỉnh sửa</button>
        {menu.phienBan && <>
          {menu.choPhepCongBo ? <button disabled={busy} className={dialogSecondary} onClick={() => askAction('unpublish')}>Ngừng công bố</button>
            : menu.dangSuDung && <button disabled={busy} className={dialogSecondary} onClick={() => openFilm('editor', menu.maPhim)}>
              Thiết lập công bố</button>}
          <button disabled={busy} className={dialogSecondary} onClick={() => askAction(menu.dangSuDung ? 'disable' : 'enable')}>
            {menu.dangSuDung ? 'Ngừng sử dụng' : 'Kích hoạt lại'}</button>
        </>}
      </div>}
    </Dialog>
    <ConfirmDialog open={!!action} title={titleAction[action?.kind]} description={action?.item.tenPhim} busy={busy}
      tone={action?.kind === 'disable' ? 'danger' : undefined}
      confirmLabel="Xác nhận" confirmDisabled={action?.kind === 'disable' && action.count !== 0}
      onDismiss={() => setAction(null)} onConfirm={confirmAction}>
      {action?.kind === 'disable' && <p className="text-sm">{action.count
        ? 'Phim còn ' + action.count + ' suất chiếu chưa kết thúc hoặc sắp chiếu.'
        : 'Khi ngừng sử dụng, phim cũng sẽ ngừng công bố.'}</p>}
      {actionError && <InlineError>{actionError}
        <button className={dialogSecondary + ' ml-2'} onClick={() => { const item = action.item; setAction(null); openFilm('detail', item.maPhim); }}>Tải lại phim</button>
      </InlineError>}
    </ConfirmDialog>
  </div>;
}

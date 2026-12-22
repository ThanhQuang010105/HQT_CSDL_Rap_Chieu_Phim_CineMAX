import React, { useEffect, useRef, useState } from 'react';
import { Archive, ArchiveRestore, LibraryBig, ArrowLeft, CalendarDays, CircleStop, Clock3, Eye, EyeOff, Filter, Globe2, Grid2X2, List, MoreHorizontal, Pencil, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import MoviePopover from '../../../components/ui/MoviePopover';
import MovieStatusBadge from '../../../components/ui/MovieStatusBadge';
import Toast from '../../../components/ui/Toast';
import { DeXuatLuuTru, XacNhanLuuTru } from './LuuTruPhim';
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
  const label = kind === 'use' ? (item.dangSuDung ? 'Đang sử dụng' : 'Ngừng sử dụng') : nhanCongBo[item.trangThaiCongBo];
  return <MovieStatusBadge>{label}</MovieStatusBadge>;
}

function MenuQuanTriPhim({ item, onOpen, onArchive, onAction }) {
  const publicationEnabled = item.choPhepCongBo ?? (item.trangThaiCongBo > 0);
  const available = !item.daLuuTru;
  const canChange = Boolean(item.phienBan);
  return <MoviePopover label={'Thao tác ' + item.tenPhim} menu triggerClass="movie-ui-ghost"
    trigger={<MoreHorizontal size={18} aria-hidden="true" />}>
    {close => {
      const action = (label, Icon, run, danger = false) => <button type="button" role="menuitem" tabIndex={-1}
        className={'movie-ui-menu-item' + (danger ? ' text-danger' : '')} onClick={() => { close(); run(); }}>
        <Icon size={16} aria-hidden="true" />{label}
      </button>;
      return <>
        {action('Xem chi tiết', Eye, () => onOpen('detail', item.maPhim))}
        {available && action('Chỉnh sửa phim', Pencil, () => onOpen('editor', item.maPhim))}
        {!available && canChange && action('Khôi phục phim', ArchiveRestore, () => onArchive([item], true))}
        {available && canChange && <>
          {publicationEnabled
            ? action('Ngừng công bố', EyeOff, () => onAction('unpublish', item))
            : item.dangSuDung && action('Thiết lập công bố', Globe2, () => onOpen('editor', item.maPhim))}
          {!item.dangSuDung && action('Kích hoạt lại', RotateCcw, () => onAction('enable', item))}
          <div role="separator" className="movie-ui-menu-divider" />
          {action('Lưu trữ phim', Archive, () => onArchive([item]))}
          {item.dangSuDung && action('Ngừng sử dụng', CircleStop, () => onAction('disable', item), true)}
        </>}
      </>;
    }}
  </MoviePopover>;
}

function ChiTiet({ item, onBack, onEdit, menu, onChangeUse, onRestore }) {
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
          {!item.daLuuTru && <button type="button" className={dialogPrimary} onClick={onEdit}>Chỉnh sửa phim</button>}
          {item.linkTrailer && <TrailerPreview link={item.linkTrailer} />}
          {menu}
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
        {!item.daLuuTru && <button type="button" className="movie-gold-button" onClick={onEdit}>{item.choPhepCongBo ? 'Điều chỉnh công bố' : 'Thiết lập công bố'}</button>}
        </section>
        <section className="movie-panel movie-admin-card">
          <h2>Trạng thái sử dụng</h2><TrangThai item={item} kind="use" />
          <p className="movie-side-help">{!item.dangSuDung ? 'Phim đã ngừng sử dụng trong hệ thống.'
            : item.daLuuTru ? 'Cần khôi phục phim trước khi khai thác mới.' : 'Phim có thể được dùng trong hệ thống.'}</p>
          {!item.daLuuTru && <button type="button" className={'movie-side-button' + (item.dangSuDung ? ' movie-side-button-danger' : '')} onClick={onChangeUse}>{item.dangSuDung ? 'Ngừng sử dụng' : 'Kích hoạt lại'}</button>}
          {item.ngayCapNhat && <p className="movie-updated">Cập nhật gần nhất: {gioViet(item.ngayCapNhat)}</p>}
        </section>
        {item.daLuuTru && <section className="movie-panel movie-admin-card">
          <h2><MovieStatusBadge>Đã lưu trữ</MovieStatusBadge></h2><p>{gioViet(item.ngayLuuTru)}{item.tenNguoiLuuTru && ' · ' + item.tenNguoiLuuTru}</p>
          {item.lyDoLuuTru && <p className="break-words text-sm text-muted">{item.lyDoLuuTru}</p>}
          <button className={dialogSecondary} onClick={onRestore}><ArchiveRestore size={16} /> Khôi phục phim</button>
        </section>}
      </aside>
    </div>
  </div>;
}

export default function DanhMucPhim({ docBanNhap }) {
  const [archived, setArchived] = useState(false);
  const [tabCounts, setTabCounts] = useState(null);
  const [selected, setSelected] = useState({});
  const [proposalCount, setProposalCount] = useState(0);
  const [proposals, setProposals] = useState(false);
  const [archiveAction, setArchiveAction] = useState(null);
  const savedTabs = useRef({});
  const [view, setView] = useState(() => localStorage.getItem('cinemax.movieView') === 'table' ? 'table' : 'grid');
  const [size, setSize] = useState(() => localStorage.getItem('cinemax.movieView') === 'table' ? 20 : 24);
  const [filter, setFilter] = useState(initialFilter);
  const [quick, setQuick] = useState('all');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [screen, setScreen] = useState({ type: 'list' });
  const [action, setAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (screen.type !== 'list') return;
    const abort = new AbortController();
    const params = new URLSearchParams({ trang: page, coTrang: size });
    if (archived) params.set('luuTru', 'true');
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
        if (result.tongHienHanh != null) setTabCounts({ active: result.tongHienHanh, archived: result.tongLuuTru });
      } catch (failure) { if (!abort.signal.aborted) setError(failure.message); }
    }, 180);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [filter, quick, page, size, revision, screen.type, archived]);

  useEffect(() => {
    if (archived || screen.type !== 'list') return;
    const abort = new AbortController();
    goiPhim('/de-xuat-luu-tru?coTrang=1', { signal: abort.signal })
      .then(result => { if (!abort.signal.aborted) setProposalCount(result.tong); })
      .catch(() => { if (!abort.signal.aborted) setProposalCount(0); });
    return () => abort.abort();
  }, [archived, revision, screen.type]);

  function changeTab(next) {
    if (archived === next) return;
    savedTabs.current[archived] = { view, size, page, quick, filter };
    const archiveView = localStorage.getItem('cinemax.movieArchiveView') === 'grid' ? 'grid' : 'table';
    const state = savedTabs.current[next] ?? { view: archiveView, size: sizes[archiveView][0], page: 1, quick: 'all', filter: { ...initialFilter, sapXep: 'luu-tru' } };
    setArchived(next); setView(state.view); setSize(state.size); setPage(state.page); setQuick(state.quick); setFilter(state.filter);
    setSelected({}); refresh();
  }

  function mark(items, checked) {
    setSelected(current => {
      const next = { ...current };
      for (const item of items) {
        if (!checked) delete next[item.maPhim];
        else if (item.phienBan && Object.keys(next).length < 100) next[item.maPhim] = item;
      }
      return next;
    });
  }

  function openArchive(items, restore = false) {
    setProposals(false); setArchiveAction({ items, restore });
  }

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
    localStorage.setItem(archived ? 'cinemax.movieArchiveView' : 'cinemax.movieView', next);
    setView(next); setSize(next === 'grid' ? 24 : 20); setPage(1); refresh();
  }
  function goList() {
    setScreen({ type: 'list' }); refresh();
  }

  async function openFilm(type, maPhim) {
    setScreen({ type: 'loading', target: type, maPhim });
    try {
      const item = await goiPhim('/' + maPhim);
      setScreen({ type, item });
    } catch (failure) { setScreen({ type: 'error', target: type, maPhim, message: failure.message }); }
  }

  async function askAction(kind, item) {
    setActionError('');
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
  const selection = Object.values(selected);
  const allOnPage = currentRows.length > 0 && currentRows.every(item => selected[item.maPhim]);
  const lastPage = Math.max(1, Math.ceil((list?.tong ?? 0) / size));
  const titleAction = { publish: 'Công bố phim ngay', unpublish: 'Ngừng công bố phim', disable: 'Ngừng sử dụng phim', enable: 'Kích hoạt lại phim' };
  const ellipsis = item => <MenuQuanTriPhim item={item} onOpen={openFilm} onArchive={openArchive} onAction={askAction} />;
  const filmName = item => <button className="movie-film-name"
    title={item.tenPhim} onClick={() => openFilm('detail', item.maPhim)}>{item.tenPhim}</button>;
  const number = item => <span className="text-xs text-muted">Mã {item.maPhim}</span>;
  const select = (name, label, choices) => <select className="movie-ui-control" aria-label={label} value={filter[name]}
    onChange={event => changeFilter(name, event.target.value)}>
    {choices.map(([value, text]) => <option value={value} key={value}>{text}</option>)}
  </select>;

  const extraFilters = archived ? ['tuNgay', 'denNgay'] : ['tuoi', 'suDung'];
  const filterCount = extraFilters.filter(name => Boolean(filter[name])).length;
  function clearFilters() {
    setFilter(archived ? { ...initialFilter, sapXep: 'luu-tru' } : initialFilter);
    setQuick('all'); setPage(1); refresh();
  }

  return <div className="movie-workspace movie-ui">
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
      menu={ellipsis(screen.item)} onChangeUse={() => askAction(screen.item.dangSuDung ? 'disable' : 'enable', screen.item)}
      onRestore={() => openArchive([screen.item], true)} />}
    {screen.type === 'list' && <>
      <header className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold">Danh mục phim</h1>
          <p className="text-sm text-muted">Quản lý dữ liệu phim dùng chung trên toàn hệ thống CineMax.</p></div>
        {!archived && <button className={dialogPrimary + ' movie-ui-control'} onClick={() => setScreen({ type: 'editor' })}><Plus size={17} /> Thêm phim</button>}
      </header>
      <div className="movie-ui-tabs mb-3" role="group" aria-label="Khu vực danh mục phim">
        <button aria-pressed={!archived} onClick={() => changeTab(false)}>
          <LibraryBig size={16} aria-hidden="true" /> Thư viện hiện hành{tabCounts && <span className="movie-ui-count">{tabCounts.active}</span>}
        </button>
        <button aria-pressed={archived} onClick={() => changeTab(true)}>
          <Archive size={16} aria-hidden="true" /> Kho lưu trữ{tabCounts && <span className="movie-ui-count">{tabCounts.archived}</span>}
        </button>
      </div>
      {archived ? <p className="text-sm text-muted">Phim đã lưu trữ không xuất hiện trong danh sách lựa chọn khai thác mới. Dữ liệu lịch sử vẫn được bảo toàn.</p>
        : proposalCount > 0 && <section className="movie-panel flex flex-wrap items-center justify-between gap-2 text-sm">
          <p>Phát hiện <strong>{proposalCount}</strong> phim lâu ngày không còn được khai thác.</p>
          <button className={dialogSecondary} onClick={() => setProposals(true)}>Xem đề xuất lưu trữ</button>
        </section>}
      <div className="movie-panel movie-ui-toolbar my-3">
        <label className="movie-ui-search"><Search size={17} aria-hidden="true" />
          <input className="movie-ui-control" placeholder="Tìm mã, tên phim hoặc tên gốc" aria-label="Tìm phim"
            value={filter.tim} maxLength={200} onChange={e => changeFilter('tim', e.target.value)} />
        </label>
        {select('sapXep', 'Sắp xếp phim', [...(archived ? [['luu-tru', 'Lưu trữ mới nhất']] : []), ['ten', 'Tên phim A–Z'], ['khoi-chieu', 'Khởi chiếu mới nhất'], ['cap-nhat', 'Cập nhật mới nhất']])}
        <MoviePopover label="Bộ lọc" triggerClass={dialogSecondary + ' movie-ui-control'} trigger={<>
          <Filter size={16} aria-hidden="true" /> Bộ lọc
          {filterCount > 0 && <span className="movie-ui-count" aria-label={`${filterCount} bộ lọc đang áp dụng`}>{filterCount}</span>}
        </>}>
          {close => <div className="movie-ui-filter">
            {archived ? <>
              <label>Từ ngày lưu trữ<input className="movie-ui-control" type="date" value={filter.tuNgay ?? ''} max={filter.denNgay || undefined} onChange={e => changeFilter('tuNgay', e.target.value)} /></label>
              <label>Đến ngày lưu trữ<input className="movie-ui-control" type="date" value={filter.denNgay ?? ''} min={filter.tuNgay || undefined} onChange={e => changeFilter('denNgay', e.target.value)} /></label>
            </> : <>
              <label>Phân loại độ tuổi
                {select('tuoi', 'Phân loại độ tuổi', [['', 'Mọi độ tuổi'], ...[0, 13, 16, 18].map(age => [String(age), nhanTuoi(age)])])}</label>
              <label>Trạng thái sử dụng
                {select('suDung', 'Trạng thái sử dụng', [['', 'Mọi trạng thái'], ['true', 'Đang sử dụng'], ['false', 'Ngừng sử dụng']])}</label>
            </>}
            <button type="button" className={dialogSecondary + ' movie-ui-control'} disabled={!filterCount}
              onClick={() => {
                setFilter(current => ({ ...current, ...Object.fromEntries(extraFilters.map(name => [name, ''])) }));
                setPage(1); refresh(); close();
              }}>Xóa bộ lọc thêm</button>
          </div>}
        </MoviePopover>
        <div className="movie-ui-view" role="group" aria-label="Chế độ hiển thị">
          <button aria-label="Dạng lưới" title="Dạng lưới" aria-pressed={view === 'grid'} onClick={() => switchView('grid')}><Grid2X2 size={17} /></button>
          <button aria-label="Dạng bảng" title="Dạng bảng" aria-pressed={view === 'table'} onClick={() => switchView('table')}><List size={18} /></button>
        </div>
        <button className={dialogSecondary + ' movie-ui-control movie-ui-refresh'} aria-label="Làm mới danh mục phim" title="Làm mới danh mục phim" onClick={refresh}><RefreshCw size={16} /></button>
        {!archived && <div className="movie-ui-chips" role="group" aria-label="Lọc nhanh phim">
          {quickFilters.map(([value, label]) =>
            <button type="button" key={value} aria-pressed={quick === value} onClick={() => changeQuick(value)}>{label}</button>)}
          {list && <span className="ml-auto self-center text-xs text-muted">{list.tong} phim</span>}
        </div>}
      </div>
      {!archived && view === 'table' && selection.length > 0 && <div role="group" aria-label="Phim đã chọn" className="movie-panel flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{selection.length} phim đã chọn</span><div className="flex gap-2">
          <button className={dialogSecondary} onClick={() => setSelected({})}>Bỏ chọn tất cả</button>
          <button className={dialogPrimary} onClick={() => openArchive(selection)}><Archive size={16} /> Lưu trữ đã chọn</button>
        </div>
      </div>}
      {error ? <InlineError>{error} <button className={dialogSecondary} onClick={refresh}>Thử lại</button></InlineError>
        : !list ? <div className={view === 'grid' ? 'movie-grid' : 'space-y-2'} aria-label="Đang tải phim" role="status">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className={'rounded-lg bg-line motion-safe:animate-pulse ' +
            (view === 'grid' ? 'aspect-[2/3]' : 'h-16')} />)}
        </div>
        : !currentRows.length ? <div className="movie-panel text-center text-muted">
          {filter.tim || filter.suDung || filter.congBo || filter.tuoi || filter.tuNgay || filter.denNgay || quick !== 'all'
            ? <>Không tìm thấy phim phù hợp với bộ lọc hiện tại. <button className="underline" onClick={clearFilters}>Xóa bộ lọc</button></>
            : archived ? 'Kho lưu trữ chưa có phim.' : 'Chưa có phim trong danh mục. Thêm phim đầu tiên để bắt đầu.'}
        </div>
        : view === 'grid' ? <div className="movie-grid">{currentRows.map(item => <article className="movie-card" key={item.maPhim}>
          <button className="movie-poster-link" aria-label={'Xem ' + item.tenPhim} onClick={() => openFilm('detail', item.maPhim)}>
            <Poster objectKey={item.objectKey} />
            {!item.dangSuDung && <MovieStatusBadge className="movie-poster-badge">Ngừng sử dụng</MovieStatusBadge>}
          </button>
          <div className="movie-card-body">
            <div className="movie-card-title-row">{filmName(item)}</div>
            <p className="movie-card-meta">{[
              item.thoiLuong > 0 ? item.thoiLuong + ' phút' : null,
              nhanTuoi(item.gioiHanTuoi),
              item.ngayKhoiChieu ? ngayViet(item.ngayKhoiChieu) : null,
            ].filter(Boolean).join(' · ')}</p>
            <div>{archived ? <div className="movie-ui-status">
              <MovieStatusBadge>Đã lưu trữ</MovieStatusBadge>
              <span>{ngayViet(item.ngayLuuTru)}</span>
            </div> : <TrangThai item={item} />}</div>
            <div className="movie-card-footer movie-ui-card-footer">
              {archived ? item.phienBan && <button className="movie-ui-quick-action" onClick={() => openArchive([item], true)}>
                <ArchiveRestore aria-hidden="true" size={16} /> Khôi phục phim
              </button> : <button className="movie-ui-quick-action" onClick={() => openFilm('editor', item.maPhim)}>
                <Pencil aria-hidden="true" size={16} /> Chỉnh sửa phim
              </button>}
              {ellipsis(item)}
            </div>
          </div>
        </article>)}</div>
        : <div className="movie-table movie-ui-admin-table"><table><thead><tr>
          {!archived && <th><input type="checkbox" aria-label="Chọn phim trên trang" checked={allOnPage} onChange={e => mark(currentRows, e.target.checked)} /></th>}
          {(archived ? ['Phim', 'Ngày khởi chiếu', 'Ngày lưu trữ', 'Người lưu trữ', 'Lý do', 'Thao tác'] : ['Phim', 'Thời lượng', 'Phân loại', 'Ngày khởi chiếu', 'Trạng thái sử dụng', 'Công bố', 'Thao tác']).map(label =>
          <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{currentRows.map(item => <tr key={item.maPhim}>
            {!archived && <td><input type="checkbox" aria-label={'Chọn ' + item.tenPhim} checked={Boolean(selected[item.maPhim])} disabled={!item.phienBan || (selection.length >= 100 && !selected[item.maPhim])} onChange={e => mark([item], e.target.checked)} /></td>}
            <td><div className="movie-table-film"><Poster objectKey={item.objectKey} className="movie-table-poster" />
              <div className="movie-table-title">{filmName(item)}{number(item)}</div></div></td>
            {archived ? <><td>{ngayViet(item.ngayKhoiChieu)}</td><td><div className="movie-ui-status">
              <MovieStatusBadge>Đã lưu trữ</MovieStatusBadge><span>{gioViet(item.ngayLuuTru)}</span>
            </div></td><td>{item.tenNguoiLuuTru || 'Chưa ghi nhận'}</td><td className="max-w-48 break-words">{item.lyDoLuuTru || 'Không có ghi chú'}</td><td>{ellipsis(item)}</td></> : <>
            <td>{item.thoiLuong ? item.thoiLuong + ' phút' : <span className="movie-missing">Chưa cập nhật</span>}</td><td>{nhanTuoi(item.gioiHanTuoi)}</td><td>{item.ngayKhoiChieu ? ngayViet(item.ngayKhoiChieu) : <span className="movie-missing">Chưa thiết lập</span>}</td>
            <td><TrangThai item={item} kind="use" /></td><td><TrangThai item={item} /></td><td>{ellipsis(item)}</td></>}
          </tr>)}</tbody></table></div>}
      {list && <footer className="movie-pagination">
        <span>{list.tong} phim · Trang {page}/{lastPage}</span>
        <label><select aria-label="Số phim mỗi trang" value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); refresh(); }}>
          {sizes[view].map(value => <option value={value} key={value}>{value} phim/trang</option>)}</select></label>
        <button className={dialogSecondary} disabled={page <= 1} onClick={() => { setPage(page - 1); refresh(); }}>Trang trước</button>
        <button className={dialogSecondary} disabled={page >= lastPage} onClick={() => { setPage(page + 1); refresh(); }}>Trang sau</button>
      </footer>}
    </>}
    {proposals && <DeXuatLuuTru onDismiss={() => setProposals(false)} onDetail={item => { setProposals(false); openFilm('detail', item.maPhim); }} onArchive={openArchive} />}
    {archiveAction && <XacNhanLuuTru {...archiveAction} onDismiss={() => setArchiveAction(null)} onDone={result => {
      setSelected({});
      setToast(`${result.thanhCong} phim đã ${archiveAction.restore ? 'khôi phục' : 'lưu trữ'}${result.thatBai ? ` · ${result.thatBai} thất bại` : ''}.`);
      if (screen.type === 'detail') openFilm('detail', archiveAction.items[0].maPhim);
      else refresh();
    }} />}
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

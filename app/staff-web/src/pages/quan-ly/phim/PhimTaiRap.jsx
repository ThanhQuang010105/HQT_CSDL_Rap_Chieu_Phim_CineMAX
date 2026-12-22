import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CalendarPlus, CircleStop, Clapperboard, Ellipsis, Eye, Filter, History, LayoutGrid, LibraryBig, List, LockKeyhole, Pencil, Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import staffFetch from '../../../api/staffFetch';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import Toast from '../../../components/ui/Toast';
import { Poster, TrailerPreview } from '../../quan-tri/phim/PhimMedia';
import { nhanCongBo } from '../../quan-tri/phim/phimApi';
import MoviePopover from '../../../components/ui/MoviePopover';
import MovieStatusBadge from '../../../components/ui/MovieStatusBadge';
import '../../quan-tri/phim/danhMucPhim.css';
import { kieuNutChinh, kieuNutPhu, kieuOQuanLy } from '../kho/giaoDienKho';

const tinhTrang = ['Đang chiếu', 'Sắp chiếu', 'Chưa có lịch chiếu', 'Đề xuất kết thúc'];
const tinhTrangCu = ['Đã kết thúc khai thác', 'Đã ngừng khai thác'];
const lienKet = ['Chưa bổ sung', ...tinhTrang, ...tinhTrangCu];
const tabs = [
  ['hien-hanh', 'Khai thác hiện hành', Clapperboard, 'tongHienHanh'],
  ['chung', 'Danh mục phim chung', LibraryBig, 'tongChung'],
  ['lich-su', 'Lịch sử khai thác', History, 'tongLichSu'],
];
const viewKey = 'cinemax.cinemaMovies.view.';
const coTrang = 24;
const ngayVn = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const ngayHienThi = ngay => ngay?.slice(0, 10).split('-').reverse().join('/') ?? 'Chưa thiết lập';
const tuoi = phim => phim.gioiHanTuoi ? `T${phim.gioiHanTuoi}` : 'P';
const chuaKhoiChieu = phim => phim.ngayKhoiChieu?.slice(0, 10) > ngayVn();
const coTheMoLai = phim => phim.trangThaiCongBo === 2 && !chuaKhoiChieu(phim) && phim.phienBan && phim.dangSuDung && !phim.daLuuTru && tinhTrangCu.includes(phim.tinhTrang);
const coTheLap = phim => !chuaKhoiChieu(phim) && !phim.daLuuTru && phim.dangSuDung && phim.dangKhaiThac && phim.batDau && (!phim.ketThuc || phim.ketThuc >= ngayVn());
const coTheThem = phim => phim.trangThaiCongBo === 2 && !chuaKhoiChieu(phim) && !phim.phienBan && phim.dangSuDung && !phim.daLuuTru;
const dangKhaiThac = phim => phim.dangKhaiThac && !phim.daLuuTru && !tinhTrangCu.includes(phim.tinhTrang);
const urlLich = (phim, tao = false, ngaySuat) => {
  const ngay = tao ? [ngayVn(), phim.batDau].sort().at(-1) : ngaySuat?.slice(0, 10) ?? ngayVn();
  return `#quan-ly/lich-chieu?phim=${phim.maPhim}&ngay=${ngay}${tao ? '&tao=1' : ''}`;
};

async function goi(duongDan, { body, signal } = {}) {
  const response = await staffFetch('/api/rap/phim' + duongDan, {
    method: body ? 'POST' : 'GET', signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (response.ok) return data;
  throw new Error(data?.message ?? (response.status === 403 ? 'Bạn cần quyền quản lý tại cụm rạp được phân công.' : 'Không xử lý được yêu cầu.'));
}

function TrangThai({ phim, chung, lichSu = false }) {
  const tinhTrangHienThi = lichSu && !tinhTrangCu.includes(phim.tinhTrang)
    ? phim.ketThucThucTeTruoc ? 'Đã ngừng khai thác' : 'Đã kết thúc khai thác'
    : phim.tinhTrang;
  const nhan = chung ? nhanCongBo[phim.trangThaiCongBo] : tinhTrangHienThi;
  return <div className="movie-ui-status">
    <MovieStatusBadge>{nhan}</MovieStatusBadge>
    {chung && <div>{coTheMoLai(phim) ? 'Đã từng khai thác · Có thể khai thác lại' : phim.dangKhaiThac ? 'Đã có tại rạp' : phim.tinhTrang}</div>}
    {phim.daLuuTru && <MovieStatusBadge>Đã lưu trữ toàn hệ thống</MovieStatusBadge>}
    {!lichSu && phim.canKiemTraLich && <div className="text-warning">Đã qua kỳ khai thác và còn suất cần kiểm tra</div>}
    {!lichSu && phim.deXuatKetThuc && <MovieStatusBadge>Đề xuất kết thúc</MovieStatusBadge>}
    {!phim.dangSuDung && <MovieStatusBadge>Ngừng sử dụng toàn hệ thống</MovieStatusBadge>}
    {chuaKhoiChieu(phim) && <p className="text-sm text-muted">Chưa thể khai thác hoặc tạo suất. Khởi chiếu {ngayHienThi(phim.ngayKhoiChieu)}.</p>}
  </div>;
}

function danhSachThaoTac(phim, { onDetail, onEdit, onStop, chiLichSu = false }) {
  const actions = [];
  if (onDetail) actions.push({ label: 'Xem chi tiết', Icon: Eye, run: () => onDetail(phim.maPhim) });
  if (coTheThem(phim)) actions.push({ label: 'Thêm vào rạp', Icon: Plus, run: () => onEdit(phim, 'them') });
  const canEdit = !chiLichSu && dangKhaiThac(phim);
  if (canEdit) {
    if (phim.trangThaiCongBo === 2 && !chuaKhoiChieu(phim)) actions.push({ label: 'Chỉnh sửa khai thác', Icon: Pencil, run: () => onEdit(phim, 'sua') });
    if (coTheLap(phim)) actions.push({ label: 'Lập lịch chiếu', Icon: CalendarPlus, href: urlLich(phim, true) });
    actions.push({ label: 'Xem lịch chiếu', Icon: CalendarDays, href: urlLich(phim) });
  }
  if (phim.chieuGanNhat) actions.push({ label: 'Tra cứu lịch chiếu cũ', Icon: History, href: urlLich(phim, false, phim.chieuGanNhat) });
  if (coTheMoLai(phim)) actions.push({ label: 'Khai thác lại', Icon: RotateCcw, run: () => onEdit(phim, 'mo-lai') });
  if (canEdit) actions.push({ label: 'Kết thúc khai thác', Icon: CircleStop, run: () => onStop(phim), danger: true });
  return actions;
}

function NutThaoTac({ action, className, close }) {
  const { label, Icon, href, run, danger } = action;
  const common = { className: className + (danger ? ' text-danger' : ''),
    role: close ? 'menuitem' : undefined, tabIndex: close ? -1 : undefined,
    onClick: () => { close?.(); run?.(); } };
  const labelWithIcon = <><Icon size={16} aria-hidden="true" />{label}</>;
  return href ? <a href={href} {...common}>{labelWithIcon}</a> : <button type="button" {...common}>{labelWithIcon}</button>;
}

function MenuPhim({ phim, actions }) {
  return <MoviePopover label={`Thao tác ${phim.tenPhim}`} menu triggerClass="movie-ui-ghost"
    trigger={<Ellipsis size={18} aria-hidden="true" />}>
    {close => actions.map(action => <React.Fragment key={action.label}>
      {action.danger && <div role="separator" className="movie-ui-menu-divider" />}
      <NutThaoTac action={action} close={close} className="movie-ui-menu-item" />
    </React.Fragment>)}
  </MoviePopover>;
}

function KhoangNgay({ phim, chung, lichSu }) {
  const dotTruoc = lichSu && !tinhTrangCu.includes(phim.tinhTrang);
  const start = dotTruoc ? phim.batDauTruoc : phim.batDau;
  const planned = dotTruoc ? phim.ketThucTruoc : phim.ketThuc;
  const actual = dotTruoc ? phim.ketThucThucTeTruoc : phim.ketThucThucTe;
  const end = lichSu ? actual ?? planned : planned;
  if (chung) return <span className="movie-ui-date" title="Ngày khởi chiếu chung">Khởi chiếu {ngayHienThi(phim.ngayKhoiChieu)}</span>;
  const title = `Bắt đầu ${ngayHienThi(start)} · Kết thúc dự kiến ${ngayHienThi(planned)}${actual ? ' · Kết thúc thực tế ' + ngayHienThi(actual) : ''}`;
  const short = date => lichSu ? ngayHienThi(date) : ngayHienThi(date).slice(0, 5);
  const text = !start && !end ? 'Chưa thiết lập kỳ' : [start ? short(start) : '—', end ? short(end) : 'Chưa có ngày kết thúc'].join(' – ');
  return <span className="movie-ui-date" title={title}>{text}</span>;
}

function ThePhim({ phim, chung, lichSu, onDetail, onEdit, onStop }) {
  const actions = danhSachThaoTac(phim, { onDetail, onEdit, onStop, chiLichSu: lichSu });
  let quickLabel;
  if (coTheMoLai(phim)) quickLabel = 'Khai thác lại';
  else if (chung && coTheThem(phim)) quickLabel = 'Thêm vào rạp';
  else if (phim.tinhTrang === 'Đang chiếu' || (phim.tinhTrang === 'Sắp chiếu' && phim.soSuat > 0)) quickLabel = 'Xem lịch chiếu';
  else if (['Chưa có lịch chiếu', 'Sắp chiếu'].includes(phim.tinhTrang)) quickLabel = 'Lập lịch chiếu';
  const quick = actions.find(action => action.label === quickLabel);
  return <article className="movie-card">
    <button type="button" onClick={() => onDetail(phim.maPhim)} aria-label={`Xem ${phim.tenPhim}`} className="movie-poster-link">
      <Poster objectKey={phim.objectKey} />
    </button>
    <div className="movie-card-body">
      <div className="movie-card-title-row"><h2 className="movie-film-name" title={phim.tenPhim}>{phim.tenPhim}</h2></div>
      <p className="movie-card-meta">{phim.thoiLuong} phút · {tuoi(phim)}</p>
      <TrangThai phim={phim} chung={chung} lichSu={lichSu} />
      <KhoangNgay phim={phim} chung={chung} lichSu={lichSu} />
      {lichSu ? <p className="movie-card-meta">{phim.soSuatCu} suất lịch sử</p>
        : !chung && <p className="movie-card-meta">{phim.soSuat} suất còn hiệu lực</p>}
      <div className="movie-card-footer movie-ui-card-footer">
        {quick && <NutThaoTac action={quick} className="movie-ui-quick-action" />}
        <MenuPhim phim={phim} actions={actions} />
      </div>
    </div>
  </article>;
}

function KhaiThacDrawer({ phim, tacVu, tenRap, onDismiss, onSaved }) {
  const macDinh = [ngayVn(), phim.ngayKhoiChieu].filter(Boolean).sort().at(-1);
  const [batDau, setBatDau] = useState(tacVu === 'sua' ? phim.batDau ?? '' : macDinh);
  const [ketThuc, setKetThuc] = useState(tacVu === 'sua' ? phim.ketThuc ?? '' : '');
  const [ghiChu, setGhiChu] = useState(tacVu === 'sua' ? phim.ghiChu ?? '' : '');
  const [busy, setBusy] = useState(false);
  const [loi, setLoi] = useState('');
  const saiNgay = Boolean(ketThuc && batDau && ketThuc < batDau);
  const title = { them: 'Bổ sung phim vào rạp', sua: 'Chỉnh sửa khai thác', 'mo-lai': 'Khai thác lại' }[tacVu];
  async function luu(event) {
    event.preventDefault();
    if (busy || !batDau || saiNgay) return;
    setBusy(true);
    setLoi('');
    try {
      await goi(`/${phim.maPhim}/${tacVu}`, { body: { batDau, ketThuc: ketThuc || null, ghiChu, phienBan: phim.phienBan } });
      onSaved(tacVu === 'them' ? 'Đã bổ sung phim vào rạp.' : 'Đã cập nhật khai thác phim.');
    } catch (err) {
      setLoi(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <SideDrawer title={title} busy={busy} onDismiss={onDismiss}>
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={luu}>
      <div className="movie-workspace min-h-0 flex-1 space-y-4 overflow-auto p-6">
        <div className="flex gap-4">
          <Poster objectKey={phim.objectKey} className="w-20 shrink-0 rounded-lg" />
          <div><h3 className="font-semibold">{phim.tenPhim}</h3>
            <p className="text-sm text-muted">PH{phim.maPhim} · {phim.thoiLuong} phút · {tuoi(phim)}</p>
            <p className="mt-2 text-sm">Khởi chiếu chung {ngayHienThi(phim.ngayKhoiChieu)}</p>
            <div><MovieStatusBadge>{nhanCongBo[phim.trangThaiCongBo]}</MovieStatusBadge></div>
          </div>
        </div>
        <fieldset disabled={busy} className="space-y-4">
          <label className="block text-sm">Cụm rạp<input readOnly className={kieuOQuanLy + ' mt-1 w-full'} value={tenRap ?? ''} /></label>
          <label className="block text-sm">Ngày bắt đầu khai thác<input required type="date" min={phim.ngayKhoiChieu?.slice(0, 10)} className={kieuOQuanLy + ' mt-1 w-full'} value={batDau} onChange={e => setBatDau(e.target.value)} /></label>
          <label className="block text-sm">Ngày kết thúc dự kiến<input type="date" min={batDau || undefined} aria-invalid={saiNgay} className={kieuOQuanLy + ' mt-1 w-full'} value={ketThuc} onChange={e => setKetThuc(e.target.value)} /></label>
          {saiNgay && <InlineError>Ngày kết thúc không được trước ngày bắt đầu.</InlineError>}
          <label className="block text-sm">Ghi chú nội bộ<textarea maxLength={500} rows={3} className={kieuOQuanLy + ' mt-1 w-full'} value={ghiChu} onChange={e => setGhiChu(e.target.value)} /></label>
        </fieldset>
        {tacVu === 'them' && <p className="text-sm text-muted">Sau khi bổ sung phim, bạn có thể lập lịch chiếu tại cụm rạp này.</p>}
        {loi && <InlineError>{loi}</InlineError>}
      </div>
      <footer className="flex shrink-0 justify-end gap-3 border-t border-line p-4">
        <button type="button" className={kieuNutPhu} disabled={busy} onClick={onDismiss}>Hủy</button>
        <button className={kieuNutChinh} disabled={busy || !batDau || saiNgay}>{busy ? 'Đang lưu…' : tacVu === 'them' ? 'Thêm vào rạp' : 'Lưu khai thác'}</button>
      </footer>
    </form>
  </SideDrawer>;
}

function ChiTiet({ phim, lich, cacDot, tenRap, onBack, ...actions }) {
  return <>
    <button className={kieuNutPhu} onClick={onBack}>Quay lại danh sách</button>
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <section className="movie-panel flex flex-wrap gap-5">
          <Poster objectKey={phim.objectKey} className="w-44 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-3">
            <h2 className="text-xl font-semibold">{phim.tenPhim}</h2>
            {phim.tenGoc && <p className="text-muted">{phim.tenGoc}</p>}
            <p>PH{phim.maPhim} · {phim.thoiLuong} phút · {tuoi(phim)}{phim.theLoai && ` · ${phim.theLoai}`}</p>
            <TrangThai phim={phim} chung={false} />
            <MovieStatusBadge>{nhanCongBo[phim.trangThaiCongBo]}</MovieStatusBadge>
            <p className="flex items-center gap-2 text-sm text-muted"><LockKeyhole size={16} /> Thông tin phim do Quản trị hệ thống quản lý.</p>
            <TrailerPreview link={phim.linkTrailer} />
          </div>
        </section>
        <section className="movie-panel">
          <h3 className="font-semibold">Suất chiếu sắp tới</h3>
          {lich.length ? <div className="mt-2 overflow-auto"><table className="w-full text-left text-sm">
            <thead><tr>{['Ngày', 'Giờ', 'Phòng', 'Trạng thái'].map(label => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody>{lich.map(suat => <tr key={suat.maSuatChieu} className="border-t border-line">
              <td className="p-2">{ngayHienThi(suat.thoiGianBatDau)}</td><td>{suat.thoiGianBatDau.slice(11, 16)}</td>
              <td>{suat.tenPhong} · {suat.loaiPhong}</td><td>{suat.trangThai}</td>
            </tr>)}</tbody>
          </table></div> : <p className="my-3 text-sm text-muted">Chưa có suất chiếu sắp tới.</p>}
          {lich.length > 0 && <a className={kieuNutPhu + ' mt-3'} href={urlLich(phim, false, lich[0]?.thoiGianBatDau)}>Xem toàn bộ lịch chiếu</a>}
        </section>
        <section className="movie-panel space-y-3">
          <h3 className="font-semibold">Nội dung phim</h3><p>{phim.moTa || 'Chưa cập nhật'}</p>
          <dl className="grid grid-cols-2 gap-3 text-sm">{[['Đạo diễn', phim.daoDien], ['Diễn viên', phim.dienVien], ['Quốc gia', phim.quocGia], ['Ngôn ngữ', phim.ngonNgu]].map(([label, value]) =>
            <div key={label}><dt className="text-muted">{label}</dt><dd className={value ? '' : 'text-muted'}>{value || 'Chưa cập nhật'}</dd></div>)}</dl>
        </section>
      </div>
      <div className="space-y-4">
        <section className="movie-panel space-y-3">
          <h3 className="font-semibold">Khai thác tại rạp</h3><p>{tenRap}</p>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-muted">Bắt đầu</dt><dd>{ngayHienThi(phim.batDau)}</dd></div>
            <div><dt className="text-muted">Kết thúc dự kiến</dt><dd>{ngayHienThi(phim.ketThuc)}</dd></div>
            {phim.ketThucThucTe && <div><dt className="text-muted">Kết thúc thực tế</dt><dd>{ngayHienThi(phim.ketThucThucTe)}</dd></div>}
            {phim.ghiChu && <div><dt className="text-muted">Ghi chú nội bộ</dt><dd className="break-words">{phim.ghiChu}</dd></div>}
          </dl>
          <div className="flex flex-wrap gap-2">{danhSachThaoTac(phim, actions).map(action =>
            <NutThaoTac key={action.label} action={action} className={kieuNutPhu} />)}</div>
        </section>
        {cacDot.length > 0 && <section className="movie-panel space-y-2"><h3 className="font-semibold">Các đợt khai thác trước</h3>
          <ul className="divide-y divide-line text-sm">{cacDot.map(dot => <li key={dot.maDot} className="py-2">
            {ngayHienThi(dot.batDau)} · {ngayHienThi(dot.ketThucThucTe ?? dot.ketThuc)}
            {dot.ghiChu && <p className="break-words text-muted">{dot.ghiChu}</p>}
          </li>)}</ul>
        </section>}
        <section className="movie-panel"><h3 className="font-semibold">Tổng quan suất chiếu</h3><p className="mt-2">{phim.soSuat} suất còn hiệu lực</p></section>
      </div>
    </div>
  </>;
}

export default function PhimTaiRap({ user }) {
  const [tab, setTab] = useState('hien-hanh');
  const chung = tab === 'chung';
  const lichSu = tab === 'lich-su';
  const [tabCounts, setTabCounts] = useState(null);
  const [tuKhoa, setTuKhoa] = useState('');
  const [loc, setLoc] = useState('');
  const [locTuoi, setLocTuoi] = useState('');
  const [sapXep, setSapXep] = useState('ten');
  const [bang, setBang] = useState(() => localStorage.getItem(viewKey + 'hien-hanh') === 'table');
  const [trang, setTrang] = useState(1);
  const [lan, setLan] = useState(0);
  const [ma, setMa] = useState(null);
  const [data, setData] = useState(null);
  const [loi, setLoi] = useState('');
  const [drawer, setDrawer] = useState(null);
  const [ngung, setNgung] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loiNgung, setLoiNgung] = useState('');
  const [toast, setToast] = useState('');
  const dismissToast = useCallback(() => setToast(''), []);
  const refresh = () => setLan(n => n + 1);
  const params = new URLSearchParams({ chung, lichSu, trang, coTrang, sapXep });
  if (tuKhoa.trim()) params.set('tim', tuKhoa.trim());
  if (loc) params.set('trangThai', loc);
  if (locTuoi) params.set('tuoi', locTuoi);
  const url = ma ? `/${ma}` : `?${params}`;
  const key = `${url}|${lan}`;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      goi(url, { signal: controller.signal }).then(result => {
        if (controller.signal.aborted) return;
        setData({ key, result });
        if (url.startsWith('?') && !new URLSearchParams(url).has('tim') && !new URLSearchParams(url).has('tuoi')) setTabCounts(result);
      }).catch(err => { if (!controller.signal.aborted) setLoi({ key, message: err.message }); });
    }, url.startsWith('?') ? 180 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [url, key]);

  function chonTab(next) {
    if (next === tab && !ma) return;
    setTab(next); setTrang(1); setLoc(''); setMa(null);
    const savedView = localStorage.getItem(viewKey + next);
    setBang(savedView ? savedView === 'table' : next === 'lich-su');
    setSapXep(next === 'chung' ? 'uu-tien' : next === 'lich-su' ? 'gan-nhat' : 'ten');
  }
  const actions = {
    onEdit: (phim, tacVu) => setDrawer({ phim, tacVu }),
    onStop: async phim => {
      setLoiNgung('');
      setNgung({ phim });
      setBusy(true);
      try { setNgung({ phim, ...(await goi(`/${phim.maPhim}/anh-huong`)) }); }
      catch (err) { setLoiNgung(err.message); }
      finally { setBusy(false); }
    },
  };
  async function xacNhanNgung() {
    if (busy || ngung.soSuat !== 0) return;
    setBusy(true);
    try {
      await goi(`/${ngung.phim.maPhim}/ngung`, { body: { phienBan: ngung.phim.phienBan } });
      setNgung(null); setToast('Đã ngừng khai thác phim tại rạp.'); refresh();
    } catch (err) { setLoiNgung(err.message); }
    finally { setBusy(false); }
  }
  const result = data?.key === key ? data.result : null;
  const items = result?.items ?? [];
  const phim = items[0];
  const thongBaoTrong = loc === 'Đề xuất kết thúc' && !tuKhoa.trim() && !locTuoi
    ? 'Hiện chưa có phim nào được đề xuất kết thúc khai thác.'
    : lichSu && !tuKhoa.trim() && !loc && !locTuoi
      ? 'Rạp chưa có lịch sử khai thác phim.'
      : 'Không có phim phù hợp.';
  const tongTrang = Math.max(1, Math.ceil((result?.tong ?? 0) / coTrang));
  const soBoLoc = Number(Boolean(loc)) + Number(Boolean(locTuoi));
  function chonDangXem(table) {
    setBang(table);
    localStorage.setItem(viewKey + tab, table ? 'table' : 'grid');
  }
  return <div className="movie-workspace movie-ui min-w-0 space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Phim tại rạp</h1><p className="text-sm text-muted">{user.tenCumRap}</p></div>
      <button className={kieuNutChinh + ' movie-ui-control'} onClick={() => chonTab('chung')}><Plus size={16} /> Bổ sung phim</button>
    </header>
    {!ma && <>
      <div role="group" aria-label="Danh sách phim" className="movie-ui-tabs">
        {tabs.map(([id, label, Icon, countKey]) => <button key={id} type="button" aria-pressed={tab === id}
          onClick={() => chonTab(id)}><Icon size={16} aria-hidden="true" />{label}
          {tabCounts?.[countKey] != null && <span className="movie-ui-count">{tabCounts[countKey]}</span>}
        </button>)}
      </div>
      <div className="movie-panel movie-ui-toolbar">
        <label className="movie-ui-search"><Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Tìm phim" placeholder="Tìm mã, tên phim hoặc tên gốc" maxLength={200} className="movie-ui-control"
            value={tuKhoa} onChange={e => { setTuKhoa(e.target.value); setTrang(1); }} />
        </label>
        <select aria-label="Sắp xếp" className={kieuOQuanLy + ' movie-ui-control'} value={sapXep} onChange={e => { setSapXep(e.target.value); setTrang(1); }}>
          {chung && <option value="uu-tien">Ưu tiên phim sắp khởi chiếu</option>}
          {lichSu && <option value="gan-nhat">Chiếu gần nhất</option>}
          <option value="ten">Tên phim A–Z</option><option value="bat-dau">Ngày bắt đầu mới nhất</option>
        </select>
        <MoviePopover label="Bộ lọc" triggerClass={kieuNutPhu + ' movie-ui-control'} trigger={<>
          <Filter size={16} aria-hidden="true" /> Bộ lọc{soBoLoc > 0 && <span className="movie-ui-count" aria-label={`${soBoLoc} bộ lọc đang áp dụng`}>{soBoLoc}</span>}
        </>}>
          {close => <div className="movie-ui-filter">
            {(chung || lichSu) && <label>Tình trạng liên kết
              <select className={kieuOQuanLy + ' movie-ui-control'} value={loc} onChange={e => { setLoc(e.target.value); setTrang(1); }}>
                <option value="">Tất cả trạng thái</option>{(chung ? lienKet : tinhTrangCu).map(s => <option key={s}>{s}</option>)}
              </select>
            </label>}
            <label>Phân loại độ tuổi
              <select className={kieuOQuanLy + ' movie-ui-control'} value={locTuoi} onChange={e => { setLocTuoi(e.target.value); setTrang(1); }}>
                <option value="">Mọi độ tuổi</option>{[0, 13, 16, 18].map(age => <option key={age} value={age}>{age ? `T${age}` : 'P'}</option>)}
              </select>
            </label>
            <button type="button" className={kieuNutPhu + ' movie-ui-control'} disabled={!soBoLoc}
              onClick={() => { setLocTuoi(''); setLoc(''); setTrang(1); close(); }}>Xóa bộ lọc</button>
          </div>}
        </MoviePopover>
        <div role="group" aria-label="Chế độ hiển thị" className="movie-ui-view">
          <button type="button" aria-label="Lưới" title="Dạng lưới" aria-pressed={!bang} onClick={() => chonDangXem(false)}><LayoutGrid size={17} /></button>
          <button type="button" aria-label="Bảng" title="Dạng bảng" aria-pressed={bang} onClick={() => chonDangXem(true)}><List size={17} /></button>
        </div>
        <button type="button" className={kieuNutPhu + ' movie-ui-control movie-ui-refresh'} onClick={refresh} title="Làm mới dữ liệu" aria-label="Làm mới dữ liệu"><RefreshCw size={16} /></button>
        {!chung && !lichSu && <div role="group" aria-label="Lọc nhanh tình trạng phim" className="movie-ui-chips">
          {['', ...tinhTrang].map(s => <button key={s || 'all'} type="button" aria-pressed={loc === s}
            onClick={() => { setLoc(s); setTrang(1); }}>{s || 'Tất cả'}</button>)}
        </div>}
      </div>
    </>}
    {loi?.key === key ? <InlineError>{loi.message} <button onClick={refresh}>Thử lại</button></InlineError> : !result ?
      <div role="status" className="movie-panel animate-pulse text-muted">Đang tải phim…</div> : ma && phim ?
      <ChiTiet phim={phim} lich={result.lich ?? []} cacDot={result.cacDot ?? []} tenRap={user.tenCumRap} onBack={() => setMa(null)} {...actions} /> :
      <>
        {!items.length ? <div role="status" className="movie-panel flex items-center gap-3 text-muted"><Clapperboard size={22} /> {thongBaoTrong}</div> :
          bang ? <div className="movie-panel movie-ui-table"><table className="w-full min-w-[720px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-canvas"><tr>{['Phim', 'Thời gian', ...(lichSu ? ['Chiếu gần nhất'] : []), lichSu ? 'Suất lịch sử' : 'Suất còn hiệu lực', 'Tình trạng', 'Thao tác'].map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead>
            <tbody>{items.map(item => {
              const rowActions = danhSachThaoTac(item, { onDetail: setMa, chiLichSu: lichSu, ...actions });
              const reopen = lichSu && rowActions.find(action => action.label === 'Khai thác lại');
              return <tr key={item.maPhim} className="border-t border-line">
              <td><div className="movie-table-film"><Poster objectKey={item.objectKey} className="movie-table-poster" />
                <div className="min-w-0"><button className="movie-film-name line-clamp-2" onClick={() => setMa(item.maPhim)} title={item.tenPhim}>{item.tenPhim}</button>
                  <small className="block text-muted">PH{item.maPhim} · {item.thoiLuong} phút · {tuoi(item)}</small>
                </div></div></td>
              <td><KhoangNgay phim={item} chung={chung} lichSu={lichSu} /></td>
              {lichSu && <td>{ngayHienThi(item.chieuGanNhat)}</td>}
              <td className="tabular-nums">{lichSu ? item.soSuatCu : item.soSuat}</td>
              <td><TrangThai phim={item} chung={chung} lichSu={lichSu} /></td>
              <td><div className="movie-ui-row-actions">
                {reopen && <NutThaoTac action={reopen} className="movie-ui-quick-action" />}
                <MenuPhim phim={item} actions={rowActions} />
              </div></td>
            </tr>; })}</tbody>
          </table></div> :
          <div className="movie-grid grid">{items.map(item =>
            <ThePhim key={item.maPhim} phim={item} chung={chung} lichSu={lichSu} onDetail={setMa} {...actions} />)}</div>}
        <footer className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>{result.tong} phim</span>
          <div className="flex items-center gap-2">
            <button className={kieuNutPhu} disabled={trang <= 1} onClick={() => setTrang(n => n - 1)}>Trước</button>
            <span>Trang {trang}/{tongTrang}</span>
            <button className={kieuNutPhu} disabled={trang >= tongTrang} onClick={() => setTrang(n => n + 1)}>Sau</button>
          </div>
        </footer>
      </>}
    {drawer && <KhaiThacDrawer {...drawer} tenRap={user.tenCumRap} onDismiss={() => setDrawer(null)}
      onSaved={message => { setDrawer(null); setToast(message); refresh(); }} />}
    {ngung && <ConfirmDialog open title="Kết thúc khai thác phim" description={ngung.phim.tenPhim}
      busy={busy} confirmDisabled={ngung.soSuat !== 0 || Boolean(loiNgung)} tone="danger" confirmLabel="Kết thúc khai thác"
      onConfirm={xacNhanNgung} onDismiss={() => setNgung(null)}>
      {ngung.soSuat > 0 && <p>Còn {ngung.soSuat} suất chưa kết thúc. <a className="underline" href={urlLich(ngung.phim)}>Mở Lịch chiếu</a> để xử lý trước.</p>}
      {ngung.soSuat === 0 && <p>Phim sẽ không còn xuất hiện trong danh sách lập lịch tại cụm rạp này.</p>}
      {loiNgung && <InlineError>{loiNgung}</InlineError>}
    </ConfirmDialog>}
    <Toast message={toast} onDismiss={dismissToast} />
  </div>;
}

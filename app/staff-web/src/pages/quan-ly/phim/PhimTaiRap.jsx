import React, { useCallback, useEffect, useState } from 'react';
import { Clapperboard, Ellipsis, LayoutGrid, List, LockKeyhole, Plus, RefreshCw } from 'lucide-react';
import staffFetch from '../../../api/staffFetch';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import Toast from '../../../components/ui/Toast';
import { Poster, TrailerPreview } from '../../quan-tri/phim/PhimMedia';
import { nhanCongBo } from '../../quan-tri/phim/phimApi';
import '../../quan-tri/phim/danhMucPhim.css';
import { kieuNutChinh, kieuNutPhu, kieuOQuanLy } from '../kho/giaoDienKho';

const tinhTrang = ['Đang chiếu', 'Sắp chiếu', 'Chưa có lịch chiếu', 'Đã kết thúc khai thác', 'Đã ngừng khai thác'];
const lienKet = ['Chưa bổ sung', ...tinhTrang];
const coTrang = 24;
const ngayVn = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const ngayHienThi = ngay => ngay?.slice(0, 10).split('-').reverse().join('/') ?? 'Chưa thiết lập';
const tuoi = phim => phim.gioiHanTuoi ? `T${phim.gioiHanTuoi}` : 'P';
const coTheLap = phim => phim.dangSuDung && phim.dangKhaiThac && phim.batDau && (!phim.ketThuc || phim.ketThuc >= ngayVn());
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
  throw new Error(data?.message ?? (response.status === 403 ? 'Bạn cần quyền quản lý trong ca tại cụm rạp.' : 'Không xử lý được yêu cầu.'));
}

function TrangThai({ phim, chung }) {
  return <div className="space-y-1 text-xs text-muted">
    <div>{chung ? nhanCongBo[phim.trangThaiCongBo] : phim.tinhTrang}</div>
    {chung && <div>{phim.dangKhaiThac ? 'Đã có tại rạp' : phim.tinhTrang}</div>}
    {!phim.dangSuDung && <div className="text-danger">Ngừng sử dụng toàn hệ thống</div>}
  </div>;
}

function ThaoTac({ phim, onDetail, onEdit, onStop }) {
  return <div className="flex flex-wrap items-center gap-2 text-xs">
    {onDetail && <button className={kieuNutPhu} onClick={() => onDetail(phim.maPhim)}>Chi tiết</button>}
    {!phim.phienBan && phim.dangSuDung && <button className={kieuNutPhu} onClick={() => onEdit(phim, 'them')}>Thêm vào rạp</button>}
    {phim.dangKhaiThac && <>
      <button className={kieuNutPhu} onClick={() => onEdit(phim, 'sua')}>Chỉnh sửa khai thác</button>
      {coTheLap(phim) && <a className={kieuNutPhu} href={urlLich(phim, true)}>Lập lịch chiếu</a>}
      <a className={kieuNutPhu} href={urlLich(phim)}>Xem lịch chiếu</a>
      <button className={kieuNutPhu + ' text-danger'} onClick={() => onStop(phim)}>Ngừng khai thác</button>
    </>}
    {phim.phienBan && !phim.dangKhaiThac && phim.dangSuDung &&
      <button className={kieuNutPhu} onClick={() => onEdit(phim, 'mo-lai')}>Khai thác lại</button>}
  </div>;
}

function KhaiThacDrawer({ phim, tacVu, tenRap, onDismiss, onSaved }) {
  const macDinh = [ngayVn(), phim.ngayKhoiChieu].filter(Boolean).sort().at(-1);
  const [batDau, setBatDau] = useState(tacVu === 'sua' ? phim.batDau ?? '' : macDinh);
  const [ketThuc, setKetThuc] = useState(tacVu === 'sua' ? phim.ketThuc ?? '' : '');
  const [ghiChu, setGhiChu] = useState(phim.ghiChu ?? '');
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
            <p className="text-sm text-muted">{nhanCongBo[phim.trangThaiCongBo]}</p>
          </div>
        </div>
        <fieldset disabled={busy} className="space-y-4">
          <label className="block text-sm">Cụm rạp<input readOnly className={kieuOQuanLy + ' mt-1 w-full'} value={tenRap ?? ''} /></label>
          <label className="block text-sm">Ngày bắt đầu khai thác<input required type="date" className={kieuOQuanLy + ' mt-1 w-full'} value={batDau} onChange={e => setBatDau(e.target.value)} /></label>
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

function ChiTiet({ phim, lich, tenRap, onBack, ...actions }) {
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
            <p className="text-xs text-muted">{nhanCongBo[phim.trangThaiCongBo]}</p>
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
            {phim.ghiChu && <div><dt className="text-muted">Ghi chú nội bộ</dt><dd className="break-words">{phim.ghiChu}</dd></div>}
          </dl>
          <ThaoTac phim={phim} {...actions} />
        </section>
        <section className="movie-panel"><h3 className="font-semibold">Tổng quan suất chiếu</h3><p className="mt-2">{phim.soSuat} suất còn hiệu lực</p></section>
      </div>
    </div>
  </>;
}

export default function PhimTaiRap({ user }) {
  const [chung, setChung] = useState(false);
  const [tuKhoa, setTuKhoa] = useState('');
  const [loc, setLoc] = useState('');
  const [locTuoi, setLocTuoi] = useState('');
  const [sapXep, setSapXep] = useState('ten');
  const [bang, setBang] = useState(false);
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
  const params = new URLSearchParams({ chung, trang, coTrang, sapXep });
  if (tuKhoa.trim()) params.set('tim', tuKhoa.trim());
  if (loc) params.set('trangThai', loc);
  if (locTuoi) params.set('tuoi', locTuoi);
  const url = ma ? `/${ma}` : `?${params}`;
  const key = `${url}|${lan}`;
  useEffect(() => {
    const controller = new AbortController();
    goi(url, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData({ key, result }); })
      .catch(err => { if (!controller.signal.aborted) setLoi({ key, message: err.message }); });
    return () => controller.abort();
  }, [url, key]);

  function chonTab(giaTri) { setChung(giaTri); setTrang(1); setLoc(''); setMa(null); }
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
  const phim = result?.items?.[0];
  const tongTrang = Math.max(1, Math.ceil((result?.tong ?? 0) / coTrang));
  return <div className="movie-workspace min-w-0 space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Phim tại rạp</h1><p className="text-sm text-muted">{user.tenCumRap}</p></div>
      <div className="flex gap-2">
        <button className={kieuNutPhu} onClick={refresh} aria-label="Làm mới dữ liệu"><RefreshCw size={16} /></button>
        <button className={kieuNutChinh} onClick={() => chonTab(true)}><Plus size={16} /> Bổ sung phim</button>
      </div>
    </header>
    {!ma && <>
      <div role="group" aria-label="Danh sách phim" className="flex gap-2">
        <button className={!chung ? kieuNutChinh : kieuNutPhu} aria-pressed={!chung} onClick={() => chonTab(false)}>Phim tại rạp</button>
        <button className={chung ? kieuNutChinh : kieuNutPhu} aria-pressed={chung} onClick={() => chonTab(true)}>Danh mục phim chung</button>
      </div>
      <div className="movie-panel flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Tìm phim" placeholder="Tìm mã, tên phim hoặc tên gốc" maxLength={200} className={kieuOQuanLy + ' min-w-48 flex-1'}
          value={tuKhoa} onChange={e => { setTuKhoa(e.target.value); setTrang(1); }} />
        {chung && <select aria-label="Tình trạng liên kết" className={kieuOQuanLy} value={loc} onChange={e => { setLoc(e.target.value); setTrang(1); }}>
          <option value="">Tất cả trạng thái</option>{lienKet.map(s => <option key={s}>{s}</option>)}
        </select>}
        <select aria-label="Phân loại độ tuổi" className={kieuOQuanLy} value={locTuoi} onChange={e => { setLocTuoi(e.target.value); setTrang(1); }}>
          <option value="">Mọi độ tuổi</option>{[0, 13, 16, 18].map(age => <option key={age} value={age}>{age ? `T${age}` : 'P'}</option>)}
        </select>
        <select aria-label="Sắp xếp" className={kieuOQuanLy} value={sapXep} onChange={e => { setSapXep(e.target.value); setTrang(1); }}>
          <option value="ten">Tên phim A–Z</option><option value="bat-dau">Ngày bắt đầu mới nhất</option>
        </select>
        <button aria-label="Lưới" aria-pressed={!bang} className={!bang ? kieuNutChinh : kieuNutPhu} onClick={() => setBang(false)}><LayoutGrid size={16} /></button>
        <button aria-label="Bảng" aria-pressed={bang} className={bang ? kieuNutChinh : kieuNutPhu} onClick={() => setBang(true)}><List size={16} /></button>
        {!chung && <div role="group" aria-label="Lọc nhanh tình trạng phim" className="flex w-full flex-wrap gap-2 border-t border-line pt-3">
          {['', ...tinhTrang].map(s => <button key={s || 'all'} type="button" aria-pressed={loc === s}
            className={loc === s ? kieuNutChinh : kieuNutPhu} onClick={() => { setLoc(s); setTrang(1); }}>{s || 'Tất cả'}</button>)}
        </div>}
      </div>
    </>}
    {loi?.key === key ? <InlineError>{loi.message} <button onClick={refresh}>Thử lại</button></InlineError> : !result ?
      <div role="status" className="movie-panel animate-pulse text-muted">Đang tải phim…</div> : ma && phim ?
      <ChiTiet phim={phim} lich={result.lich ?? []} tenRap={user.tenCumRap} onBack={() => setMa(null)} {...actions} /> :
      <>
        {!result.items.length ? <div className="movie-panel flex items-center gap-3 text-muted"><Clapperboard size={22} /> Không có phim phù hợp.</div> :
          bang ? <div className="movie-panel max-h-[65vh] overflow-auto !p-0"><table className="w-full min-w-[760px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-canvas"><tr>{['Phim', 'Thời lượng', 'Độ tuổi', 'Bắt đầu', 'Kết thúc', 'Suất', 'Tình trạng', 'Thao tác'].map(h => <th scope="col" key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>{result.items.map(item => <tr key={item.maPhim} className="border-t border-line">
              <td className="p-3"><div className="flex items-center gap-2"><Poster objectKey={item.objectKey} className="movie-table-poster" />
              <span title={item.tenPhim}>{item.tenPhim}<small className="block text-muted">PH{item.maPhim}</small></span></div></td>
              <td>{item.thoiLuong} phút</td><td>{tuoi(item)}</td><td>{ngayHienThi(chung ? item.ngayKhoiChieu : item.batDau)}</td>
              <td>{ngayHienThi(item.ketThuc)}</td><td>{item.soSuat}</td><td><TrangThai phim={item} chung={chung} /></td>
              <td className="p-3"><button className={kieuNutPhu} onClick={() => setMa(item.maPhim)}>Chi tiết</button></td>
            </tr>)}</tbody>
          </table></div> :
          <div className="movie-grid grid">{result.items.map(item => <article className="movie-card flex flex-col" key={item.maPhim}>
            <button onClick={() => setMa(item.maPhim)} aria-label={`Xem ${item.tenPhim}`} className="block w-full"><Poster objectKey={item.objectKey} /></button>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <h2 title={item.tenPhim} className="line-clamp-2 min-h-10 text-sm font-semibold">{item.tenPhim}</h2>
              <p className="text-xs text-muted">{item.thoiLuong} phút · {tuoi(item)}</p>
              <p className="text-xs text-muted">{chung ? 'Khởi chiếu' : 'Khai thác'} · {ngayHienThi(chung ? item.ngayKhoiChieu : item.batDau)}</p>
              {!chung && <p className="text-xs text-muted">{item.soSuat} suất còn hiệu lực</p>}
              <TrangThai phim={item} chung={chung} />
              <div className="mt-auto pt-2">
                {chung && !item.phienBan && item.dangSuDung ?
                  <button className={kieuNutPhu} onClick={() => actions.onEdit(item, 'them')}>Thêm vào rạp</button> :
                  <details><summary className="movie-icon grid list-none cursor-pointer place-items-center" aria-label={`Thao tác ${item.tenPhim}`}><Ellipsis size={18} aria-hidden="true" /></summary>
                    <div className="mt-2"><ThaoTac phim={item} onDetail={setMa} {...actions} /></div></details>}
              </div>
            </div>
          </article>)}</div>}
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
    {ngung && <ConfirmDialog open title="Ngừng khai thác phim" description={ngung.phim.tenPhim}
      busy={busy} confirmDisabled={ngung.soSuat !== 0 || Boolean(loiNgung)} tone="danger" confirmLabel="Ngừng khai thác"
      onConfirm={xacNhanNgung} onDismiss={() => setNgung(null)}>
      {ngung.soSuat > 0 && <p>Còn {ngung.soSuat} suất chưa kết thúc. <a className="underline" href={urlLich(ngung.phim)}>Mở Lịch chiếu</a> để xử lý trước.</p>}
      {ngung.soSuat === 0 && <p>Phim sẽ không còn xuất hiện trong danh sách lập lịch tại cụm rạp này.</p>}
      {loiNgung && <InlineError>{loiNgung}</InlineError>}
    </ConfirmDialog>}
    <Toast message={toast} onDismiss={dismissToast} />
  </div>;
}

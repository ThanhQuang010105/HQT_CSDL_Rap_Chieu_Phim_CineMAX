import React, { useCallback, useState } from 'react';
import { CalendarClock, RefreshCw, Settings2 } from 'lucide-react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import Toast from '../../../components/ui/Toast';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { NhanTrangThai, ngayViet, oNhap } from './GiaoDienNhanSu';
import BangLuongDanhSach from './BangLuongDanhSach';
import KiemTraBangLuong from './KiemTraBangLuong';
import NghiHuongLuongDrawer from './NghiHuongLuongDrawer';
import ThietLapKyLuongDrawer from './ThietLapKyLuongDrawer';
import { dinhDangSoLuong, tienLuong, tongCotLuong } from './duLieuBangLuong';
import { ngayVN } from './ngayPhanCa';
import useDuLieuNhanSu from './useDuLieuNhanSu';
import './bangLuong.css';

const heSoVietNam = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const hienGio = iso => `${ngayViet(iso)} ${iso.slice(11, 16)}`;

function ChiSoKyLuong({ daTaoKy, rows, tong }) {
  const chiSo = [
    ['Tổng lương', tienLuong(tong)],
    ['Nhân viên', daTaoKy ? dinhDangSoLuong.format(rows.length) : '—'],
    ['Tiền tăng ca', tienLuong(tongCotLuong(rows, 'tienTangCa'))],
    ['Hoa hồng đã chốt', tienLuong(tongCotLuong(rows, 'tienHoaHong'))],
  ];
  return <dl aria-label="Chỉ số toàn kỳ lương" className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4">
    {chiSo.map(([label, giaTri], index) => <div key={label}
      className={'flex min-h-[76px] min-w-0 flex-col justify-center gap-0.5 rounded-xl border px-3 py-2 md:px-4 ' +
      (index === 0 ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink')}>
      <dt className={index === 0 ? 'text-xs text-navy-text' : 'text-xs text-muted'}>{label}</dt>
      <dd title={giaTri} className={'truncate text-base font-semibold tabular-nums sm:text-lg xl:text-xl ' + (index === 0 ? 'text-gold' : '')}>
        {giaTri}
      </dd>
    </div>)}
  </dl>;
}

export default function BangLuong({ docBanNhap, ky, onDoiKy, onMoTab }) {
  const hienTai = ngayVN().slice(0, 7);
  const [thietLap, setThietLap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [nghi, setNghi] = useState(null);
  const [kiemTra, setKiemTra] = useState(false);
  const [xemLanChot, setXemLanChot] = useState('');
  const [thaoTac, setThaoTac] = useState('');
  const [lyDo, setLyDo] = useState('');
  const dismissToast = useCallback(() => setToast(''), []);
  const [nam, thang] = ky.split('-').map(Number);
  const kyHopLe = nam >= 1900 && nam <= 9998 && thang >= 1 && thang <= 12 && ky <= hienTai;
  const ds = useDuLieuNhanSu(kyHopLe ? duongDanNhanSu('luong', { nam, thang, maLanChot: xemLanChot }) : null);
  const bang = ds.data;
  const daTaoKy = bang?.gioCongChuan != null;
  const rows = bang?.nhanVien ?? [];
  const tong = tongCotLuong(rows, 'tongDuTinh');
  const lanChot = bang?.lichSu.find(item => item.maLanChot === bang.maLanChot);
  const soCanXuLy = rows.filter(row => row.canXuLy).length;
  const donDaGhiGio = new Set(bang?.gioNghi.map(item => item.maDonNghiPhep));
  const canhBao = bang?.donNghi.filter(item => !donDaGhiGio.has(item.maDonNghiPhep)) ?? [];
  const soBiAnhHuong = new Set([...rows.filter(row => row.canXuLy), ...canhBao].map(item => item.maNhanVien)).size;
  const coTheChot = bang?.coTheChot;
  const duongDanKy = 'luong/' + nam + '/' + thang;
  const trangThaiKy = lanChot ? (lanChot.thoiGianMoLai ? 'Bản lưu' : 'Đã chốt') : daTaoKy ? 'Dự tính' : 'Chưa thiết lập';
  const lyDoChuaChot = [
    !bang?.kyDaKetThuc && 'Có thể chốt sau khi tháng kết thúc.',
    bang?.heSoTangCa == null && 'Thiếu hệ số tăng ca.',
    soCanXuLy > 0 && `${soCanXuLy} nhân viên cần xử lý.`,
    rows.length === 0 && 'Kỳ này chưa có nhân viên để tính lương.',
  ].filter(Boolean).join(' ');
  const thongTinChot = lanChot && ('Chốt bởi ' + lanChot.tenNguoiChot + ' · ' + hienGio(lanChot.thoiGianChot) +
    (lanChot.thoiGianMoLai ? ' · Mở lại bởi ' + lanChot.tenNguoiMoLai + ' · ' + hienGio(lanChot.thoiGianMoLai) + ' · ' + lanChot.lyDoMoLai : ''));

  useUnsavedChanges(docBanNhap, { hasDraft: false, busy });

  async function luuKy(gioCongChuan) {
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(duongDanNhanSu(duongDanKy), {
        method: 'PUT', body: { gioCongChuan },
      });
      setThietLap(false);
      ds.reload();
      setToast(daTaoKy ? 'Đã cập nhật giờ công chuẩn.' : 'Đã tạo kỳ lương.');
    } finally {
      setBusy(false);
    }
  }

  async function xacNhan() {
    const moLai = thaoTac === 'mo-lai';
    if (busy || (moLai ? !lyDo.trim() : !coTheChot)) return;
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(duongDanNhanSu(duongDanKy + (moLai ? '/mo-lai/' + lanChot.maLanChot : '/chot')), {
        method: 'POST', body: moLai ? { lyDo: lyDo.trim() } : { phienBan: bang.phienBan },
      });
      setXemLanChot('');
      setToast(moLai ? 'Đã mở lại kỳ lương.' : 'Đã chốt kỳ lương.');
      ds.reload();
    } catch (err) {
      setError(err.message);
      ds.reload();
    } finally {
      setLyDo('');
      setThaoTac('');
      setBusy(false);
    }
  }

  return <section data-payroll-workspace className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 py-1">
      <h2 className="text-xl font-semibold tracking-tight">Bảng lương</h2>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-muted">
          <span className="sr-only">Tháng</span>
          <input type="month" value={ky} min="1900-01" max={hienTai} disabled={busy} className={oNhap + ' !w-auto'}
            onChange={event => { onDoiKy(event.target.value); setXemLanChot(''); setError(''); }} />
        </label>
        <button type="button" aria-label="Tải lại bảng lương" title="Tải lại" className={kieuNutPhu + ' !w-11 !px-0 disabled:opacity-50'}
          disabled={!kyHopLe || busy || ds.loading} onClick={() => { setError(''); ds.reload(); }}>
          <RefreshCw size={16} aria-hidden="true" />
        </button>
        {daTaoKy && !lanChot && <button type="button" className={kieuNutPhu + ' gap-2'} onClick={() => setNghi({})} disabled={busy}>
          <CalendarClock size={16} aria-hidden="true" />Nghỉ hưởng lương
        </button>}
        {bang && !lanChot && <button type="button" className={kieuNutPhu + ' gap-2'} onClick={() => setThietLap(true)} disabled={busy}>
          <Settings2 size={16} aria-hidden="true" />Thiết lập kỳ lương
        </button>}
      </div>
    </header>
    <ChiSoKyLuong daTaoKy={daTaoKy} rows={rows} tong={tong} />
    {bang && <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs text-muted">
      <div className="min-w-0 space-y-1 py-1">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <span>Giờ công chuẩn <strong className="text-ink">{daTaoKy ? dinhDangSoLuong.format(bang.gioCongChuan) + ' giờ' : '—'}</strong></span>
          <span>Hệ số tăng ca <strong className="text-ink">{bang.heSoTangCa == null ? 'Chưa thiết lập' : heSoVietNam.format(bang.heSoTangCa) + '×'}</strong></span>
        </p>
        {thongTinChot && <p className="truncate" title={thongTinChot}>{thongTinChot}</p>}
      </div>
      {bang.lichSu.length > 0 && <label className="flex min-w-0 items-center gap-2">
        <span className="whitespace-nowrap">Lịch sử chốt</span>
        <select value={xemLanChot} disabled={busy} className={oNhap + ' sm:w-auto'} onChange={event => { setXemLanChot(event.target.value); setError(''); }}>
          <option value="">Bảng lương hiện tại</option>
          {bang.lichSu.map((item, index) => <option key={item.maLanChot} value={item.maLanChot}>
            Lần {bang.lichSu.length - index} · {hienGio(item.thoiGianChot)}
          </option>)}
        </select>
      </label>}
    </div>}
    <BangLuongDanhSach key={ky + '/' + xemLanChot} rows={rows} canhBao={canhBao} daChot={Boolean(lanChot)} data={ds}
      empty={daTaoKy ? 'Kỳ này chưa có nhân viên để tính lương.'
        : kyHopLe ? 'Thiết lập kỳ lương để xem bảng lương tháng.' : 'Chọn tháng hiện tại hoặc một tháng đã qua.'} />
    <footer data-payroll-footer aria-label="Tổng kết kỳ lương"
      className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-line bg-white px-3 py-2 shadow-panel md:px-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <p className="font-medium text-muted">Tổng lương toàn kỳ <strong className="ml-1 text-base text-ink tabular-nums">{tienLuong(tong)}</strong></p>
          <span className="text-muted tabular-nums">{daTaoKy ? rows.length : '—'} nhân viên</span>
          <NhanTrangThai value={ds.loading ? 'Đang tải' : ds.error ? 'Lỗi tải dữ liệu' : trangThaiKy} />
        </div>
        {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
        {!lanChot && !error && <p className="text-xs text-muted">
          {ds.loading ? 'Đang tải kỳ lương…' : ds.error ? 'Tải lại để kiểm tra điều kiện chốt.'
            : !kyHopLe ? 'Chọn kỳ lương hợp lệ.' : !daTaoKy ? 'Thiết lập giờ công chuẩn để tạo kỳ lương.'
              : coTheChot ? 'Đủ điều kiện chốt.' : lyDoChuaChot}
        </p>}
      </div>
      {!lanChot && <div className="flex flex-wrap items-center gap-2">
        {daTaoKy && <button type="button" className={kieuNutPhu} onClick={() => setKiemTra(true)} disabled={busy}>
          {soBiAnhHuong || bang.heSoTangCa == null ? 'Cần xử lý' : 'Kiểm tra trước khi chốt'}
          {soBiAnhHuong > 0 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{soBiAnhHuong}</span>}
        </button>}
        <button type="button" className={kieuNutChinh + ' enabled:bg-gold enabled:text-ink enabled:hover:bg-gold-hover'} disabled={busy || !coTheChot}
          onClick={() => setThaoTac('chot')}>Chốt kỳ lương</button>
      </div>}
      {lanChot && !xemLanChot && <button type="button" className={kieuNutPhu} disabled={busy}
        onClick={() => { setLyDo(''); setThaoTac('mo-lai'); }}>Mở lại để điều chỉnh</button>}
    </footer>
    {thietLap && bang && <ThietLapKyLuongDrawer ky={ky} gioCongChuan={bang.gioCongChuan} heSoTangCa={bang.heSoTangCa}
      busy={busy} docBanNhap={docBanNhap} onSave={luuKy} onDismiss={() => setThietLap(false)} />}
    {kiemTra && bang && <KiemTraBangLuong bang={bang} ky={ky} canhBao={canhBao} onDismiss={() => setKiemTra(false)}
      onMoTab={(tab, context) => { setKiemTra(false); onMoTab(tab, context); }}
      onNghi={item => { setKiemTra(false); setNghi(item); }} />}
    {nghi && bang && <NghiHuongLuongDrawer bang={bang} ky={ky} nam={nam} thang={thang} docBanNhap={docBanNhap} batDau={nghi}
      onDismiss={() => setNghi(null)} onSaved={message => { setNghi(null); setToast(message); ds.reload(); }} />}
    <ConfirmDialog open={thaoTac === 'chot'} title="Chốt kỳ lương?" confirmLabel="Xác nhận chốt"
      description={'Tháng ' + thang + '/' + nam + ' · ' + rows.length + ' nhân viên · ' + tienLuong(tong)}
      busy={busy} onDismiss={() => setThaoTac('')} onConfirm={xacNhan}>
      {canhBao.length > 0 && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        {canhBao.length} đơn nghỉ đã duyệt chưa có giờ hưởng lương trong kỳ này.
      </p>}
    </ConfirmDialog>
    <ConfirmDialog open={thaoTac === 'mo-lai'} title="Mở lại kỳ lương?" confirmLabel="Xác nhận mở lại"
      description="Lần chốt hiện tại sẽ được lưu trong lịch sử. Kỳ lương sẽ trở về bản dự tính."
      busy={busy} confirmDisabled={!lyDo.trim()} onDismiss={() => setThaoTac('')} onConfirm={xacNhan}>
      <label className="block text-sm font-medium">Lý do mở lại
        <textarea rows={3} maxLength={300} value={lyDo} className={oNhap + ' mt-1 block'}
          onChange={event => setLyDo(event.target.value)} disabled={busy} />
      </label>
    </ConfirmDialog>
    <Toast message={toast} onDismiss={dismissToast} />
  </section>;
}

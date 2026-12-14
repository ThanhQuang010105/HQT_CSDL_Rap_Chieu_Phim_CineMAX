import React, { useCallback, useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { BangNhanSu, NhanTrangThai, cot, dong, maNhanVien, ngayViet, oNhap } from './GiaoDienNhanSu';
import KiemTraBangLuong from './KiemTraBangLuong';
import NghiHuongLuongDrawer from './NghiHuongLuongDrawer';
import { ngayVN } from './ngayPhanCa';
import useDuLieuNhanSu from './useDuLieuNhanSu';

const headers = [['nhanVien', 'Nhân viên'], ['mucLuong', 'Mức lương'], ['gioLam', 'Giờ làm'],
  ['gioNghi', 'Giờ nghỉ có lương'], ['gioTangCa', 'Giờ tăng ca'], ['tienLuong', 'Lương theo công'],
  ['tienTangCa', 'Tiền tăng ca'], ['hoaHong', 'Hoa hồng đã chốt'], ['tong', 'Tổng dự tính']];
const soVietNam = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const heSoVietNam = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const hienThiTien = value => value == null ? '—' : soVietNam.format(value) + ' đ';
const hienThiGio = seconds => soVietNam.format(seconds / 3600);
const hienGio = iso => `${ngayViet(iso)} ${iso.slice(11, 16)}`;

export default function BangLuong({ docBanNhap, ky, onDoiKy, onMoTab }) {
  const hienTai = ngayVN().slice(0, 7);
  const [gioNhap, setGioNhap] = useState(null);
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
  const gioChuan = gioNhap ?? String(bang?.gioCongChuan ?? '');
  const gioHopLe = Boolean(gioChuan) && Number(gioChuan) > 0 && Number(gioChuan) <= 744;
  const rows = bang?.nhanVien ?? [];
  const tong = rows.reduce((sum, row) => sum + (row.tongDuTinh ?? 0), 0);
  const lanChot = bang?.lichSu.find(item => item.maLanChot === bang.maLanChot);
  const soCanXuLy = rows.filter(row => row.canXuLy).length;
  const donDaGhiGio = new Set(bang?.gioNghi.map(item => item.maDonNghiPhep));
  const canhBao = bang?.donNghi.filter(item => !donDaGhiGio.has(item.maDonNghiPhep)) ?? [];
  const soBiAnhHuong = new Set([...rows.filter(row => row.canXuLy), ...canhBao].map(item => item.maNhanVien)).size;
  const coTheChot = bang?.coTheChot && Number(gioChuan) === bang.gioCongChuan;
  const duongDanKy = 'luong/' + nam + '/' + thang;

  useUnsavedChanges(docBanNhap, { hasDraft: false, busy });

  async function luuKy(event) {
    event.preventDefault();
    if (!kyHopLe || !gioHopLe || busy) return;
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(duongDanNhanSu(duongDanKy), {
        method: 'PUT', body: { gioCongChuan: Number(gioChuan) },
      });
      setGioNhap(null);
      ds.reload();
      setToast(daTaoKy ? 'Đã cập nhật giờ công chuẩn.' : 'Đã tạo kỳ lương.');
    } catch (err) {
      setError(err.message);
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
      setGioNhap(null);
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

  return <section className="overflow-hidden rounded-xl border border-line bg-white">
    <div className="flex flex-wrap items-end justify-between gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">Bảng lương</h2>
        {daTaoKy && <NhanTrangThai value={lanChot ? lanChot.thoiGianMoLai ? 'Bản lưu' : 'Đã chốt' : 'Dự tính'} />}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm font-medium">Tháng
          <input type="month" value={ky} min="1900-01" max={hienTai} disabled={busy} className={oNhap + ' mt-1 block'}
            onChange={event => { onDoiKy(event.target.value); setXemLanChot(''); setGioNhap(null); setError(''); }} />
        </label>
        <button type="button" className={kieuNutPhu} disabled={!kyHopLe || busy || ds.loading}
          onClick={() => { setError(''); ds.reload(); }}>Tải lại</button>
      </div>
    </div>
    {bang && !lanChot && <div className="flex flex-wrap items-end justify-between gap-3 border-y border-line bg-canvas px-4 py-3">
      <form className="flex flex-wrap items-end gap-2" onSubmit={luuKy}>
        <label className="text-sm font-medium">Giờ công chuẩn trong tháng
          <input type="number" required min="0.01" max="744" step="0.01" value={gioChuan}
            disabled={busy} className={oNhap + ' mt-1 block'} onChange={event => setGioNhap(event.target.value)} />
        </label>
        <button type="submit" className={kieuNutChinh} disabled={busy || !gioHopLe || Number(gioChuan) === bang.gioCongChuan}>
          {busy ? 'Đang lưu…' : daTaoKy ? 'Lưu định mức' : 'Tạo kỳ lương'}
        </button>
      </form>
      {daTaoKy && <button type="button" className={kieuNutPhu} onClick={() => setNghi({})} disabled={busy}>
        Nghỉ hưởng lương
      </button>}
    </div>}
    {daTaoKy && <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-canvas px-4 py-3 text-sm">
      <div className="space-y-1 text-muted">
        {lanChot && <>
          <p>Chốt bởi <strong>{lanChot.tenNguoiChot}</strong> · {hienGio(lanChot.thoiGianChot)}</p>
          <p>Giờ công chuẩn <strong>{soVietNam.format(bang.gioCongChuan)}</strong></p>
          {lanChot.thoiGianMoLai && <p>Mở lại bởi <strong>{lanChot.tenNguoiMoLai}</strong> · {hienGio(lanChot.thoiGianMoLai)} · {lanChot.lyDoMoLai}</p>}
        </>}
        {bang.heSoTangCa == null
          ? <InlineError>Chưa có hệ số tăng ca hợp lệ trong Tham số.</InlineError>
          : <p>Hệ số tăng ca <strong>{heSoVietNam.format(bang.heSoTangCa)}×</strong></p>}
      </div>
      {bang.lichSu.length > 0 && <label className="text-sm font-medium">Lịch sử chốt
        <select value={xemLanChot} disabled={busy} className={oNhap + ' mt-1 block'}
          onChange={event => { setXemLanChot(event.target.value); setGioNhap(null); setError(''); }}>
          <option value="">Bảng lương hiện tại</option>
          {bang.lichSu.map((item, index) => <option key={item.maLanChot} value={item.maLanChot}>
            Lần {bang.lichSu.length - index} · {hienGio(item.thoiGianChot)}
          </option>)}
        </select>
      </label>}
    </div>}
    <BangNhanSu headers={lanChot ? [...headers.slice(0, -1), ['tong', 'Tổng đã chốt']] : headers} data={ds} label="Bảng lương theo kỳ"
      empty={daTaoKy ? 'Kỳ này chưa có nhân viên để tính lương.'
        : kyHopLe ? 'Tạo kỳ lương để xem bảng lương tháng.' : 'Chọn tháng hiện tại hoặc một tháng đã qua.'}>
      {rows.length ? rows.map(item => <tr key={item.maNhanVien} className={dong}>
        <td className={cot + ' min-w-36'}><strong className="font-medium">{item.hoTen}</strong>
          <span className="block text-xs text-muted">{maNhanVien(item.maNhanVien)}
            {item.trangThaiNhanVien === 'Nghỉ việc' && ' · Nghỉ việc'}</span>
          {item.trungGioLam && <span className="block text-xs text-danger">Chấm công bị trùng giờ</span>}
          {item.soCaChuaXacNhan > 0 && <span className="block text-xs text-danger">{item.soCaChuaXacNhan} ca chưa xác nhận</span>}
          {item.nghiTrungCong && <span className="block text-xs text-danger">Giờ nghỉ trùng chấm công</span>}
          {item.hoaHongChuaChot && <span className="block text-xs text-danger">Hoa hồng chưa chốt</span>}
        </td>
        <td className={cot + ' whitespace-nowrap'}>{item.hinhThucLuong
          ? hienThiTien(item.luongCoBan) + (item.hinhThucLuong === 'Theo giờ' ? '/giờ' : '/tháng')
          : <span className="text-muted">Chưa thiết lập</span>}</td>
        <td className={cot + ' tabular-nums'}>{hienThiGio(item.soGiayLam)}</td>
        <td className={cot + ' tabular-nums'}>{hienThiGio(item.soGiayNghi)}</td>
        <td className={cot + ' tabular-nums'}>{item.hinhThucLuong === 'Theo tháng' && !item.trungGioLam
          ? hienThiGio(item.soGiayTangCa) : '—'}</td>
        <td className={cot + ' whitespace-nowrap tabular-nums'}>{hienThiTien(item.tienLuong)}</td>
        <td className={cot + ' whitespace-nowrap tabular-nums'}>{item.hinhThucLuong === 'Theo tháng'
          ? hienThiTien(item.tienTangCa) : '—'}</td>
        <td className={cot + ' whitespace-nowrap tabular-nums'}>{hienThiTien(item.tienHoaHong)}</td>
        <td className={cot + ' whitespace-nowrap font-semibold tabular-nums'}>{hienThiTien(item.tongDuTinh)}</td>
      </tr>) : null}
    </BangNhanSu>
    {error && <div className="p-4"><InlineError>{error}</InlineError></div>}
    {rows.length > 0 && <footer className="flex flex-wrap justify-between gap-3 border-t border-line p-4 text-sm">
      <div className="space-y-1">
        <strong>{lanChot ? 'Tổng đã chốt' : 'Tổng các dòng đã tính'} {hienThiTien(tong)}</strong>
        {!lanChot && <p className="text-muted">{!bang.kyDaKetThuc ? 'Có thể chốt sau khi tháng kết thúc.'
          : soCanXuLy ? `${soCanXuLy} nhân viên cần xử lý trước khi chốt.`
            : 'Đối chiếu bảng lương trước khi xác nhận chốt.'}</p>}
      </div>
      {!lanChot && <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={kieuNutPhu} onClick={() => setKiemTra(true)} disabled={busy}>
          {soBiAnhHuong || bang.heSoTangCa == null ? 'Cần xử lý' : 'Kiểm tra trước khi chốt'}
          {soBiAnhHuong > 0 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{soBiAnhHuong}</span>}
        </button>
        <button type="button" className={kieuNutChinh} disabled={busy || !coTheChot}
          onClick={() => setThaoTac('chot')}>Chốt kỳ lương</button>
      </div>}
      {lanChot && !xemLanChot && <button type="button" className={kieuNutPhu} disabled={busy}
        onClick={() => { setLyDo(''); setThaoTac('mo-lai'); }}>Mở lại để điều chỉnh</button>}
    </footer>}
    {kiemTra && bang && <KiemTraBangLuong bang={bang} ky={ky} canhBao={canhBao} onDismiss={() => setKiemTra(false)}
      onMoTab={(tab, context) => { setKiemTra(false); onMoTab(tab, context); }}
      onNghi={item => { setKiemTra(false); setNghi(item); }} />}
    {nghi && bang && <NghiHuongLuongDrawer bang={bang} ky={ky} nam={nam} thang={thang} docBanNhap={docBanNhap} batDau={nghi}
      onDismiss={() => setNghi(null)} onSaved={message => { setNghi(null); setToast(message); ds.reload(); }} />}
    <ConfirmDialog open={thaoTac === 'chot'} title="Chốt kỳ lương?" confirmLabel="Xác nhận chốt"
      description={'Tháng ' + thang + '/' + nam + ' · ' + rows.length + ' nhân viên · ' + hienThiTien(tong)}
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

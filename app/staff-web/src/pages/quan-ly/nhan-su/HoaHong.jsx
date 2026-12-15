import React, { useCallback, useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { BangNhanSu, NhanTrangThai, cot, dong, maNhanVien, oNhap } from './GiaoDienNhanSu';
import { ngayVN } from './ngayPhanCa';
import useDuLieuNhanSu from './useDuLieuNhanSu';

const headers = [
  ['nhanVien', 'Nhân viên'], ['doanhSo', 'Doanh số dịch vụ'], ['tyLe', 'Tỷ lệ'],
  ['hoaHong', 'Tiền hoa hồng'], ['trangThai', 'Trạng thái'],
];
const soTien = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const phanTram = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 2 });
const hienThiTien = value => soTien.format(value) + ' đ';

export default function HoaHong({ docBanNhap, batDau }) {
  const thangHienTai = ngayVN().slice(0, 7);
  const [ky, setKy] = useState(batDau?.ky ?? thangHienTai);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const dismissToast = useCallback(() => setToast(''), []);

  const [nam, thang] = ky.split('-').map(Number);
  const kyHopLe = Number.isInteger(nam) && nam >= 1900 && nam <= 9998 && thang >= 1 && thang <= 12 && ky <= thangHienTai;
  const ds = useDuLieuNhanSu(kyHopLe ? duongDanNhanSu('hoa-hong', { nam, thang }) : null);
  const bang = ds.data;
  const rows = bang?.danhSach ?? [];
  const chuaChot = rows.filter(item => !item.daChot);
  const coTheChot = bang?.kyDaKetThuc && chuaChot.length > 0;
  const tongHoaHong = rows.reduce((tong, item) => tong + item.tienHoaHong, 0);
  const tienSeChot = chuaChot.reduce((tong, item) => tong + item.tienHoaHong, 0);

  useUnsavedChanges(docBanNhap, { hasDraft: false, busy });

  async function chot() {
    if (!coTheChot || busy) return;
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(duongDanNhanSu('hoa-hong/' + nam + '/' + thang), {
        method: 'PUT', body: { tyLeDaXem: bang.tyLeHienTai },
      });
      setToast('Đã chốt hoa hồng tháng ' + thang + '/' + nam + '.');
      ds.reload();
    } catch (err) {
      setError(err.message);
      if (err.maKetQua === 'TY_LE_HOA_HONG_DA_DOI') ds.reload();
    } finally {
      setConfirm(false);
      setBusy(false);
    }
  }

  return <section className="overflow-hidden rounded-xl border border-line bg-white">
    <div className="flex flex-wrap items-end justify-between gap-3 p-4">
      <h2 className="text-lg font-semibold">Hoa hồng dịch vụ</h2>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm font-medium">Tháng
          <input type="month" value={ky} min="1900-01" max={thangHienTai} disabled={busy}
            className={oNhap + ' mt-1 block'} onChange={event => { setKy(event.target.value); setError(''); }} />
        </label>
        <button type="button" className={kieuNutPhu} disabled={!kyHopLe || busy || ds.loading}
          onClick={() => { setError(''); ds.reload(); }}>Tải lại</button>
      </div>
    </div>
    {bang && <div className="flex flex-wrap justify-between gap-2 border-y border-line bg-canvas px-4 py-3 text-sm">
      <span>Tỷ lệ hiện tại <strong>{phanTram.format(bang.tyLeHienTai)}</strong></span>
      <span>Tổng hoa hồng <strong className="tabular-nums">{hienThiTien(tongHoaHong)}</strong></span>
    </div>}
    <BangNhanSu headers={headers} data={ds} label="Bảng hoa hồng dịch vụ"
      empty={kyHopLe ? 'Tháng này chưa có doanh số dịch vụ đủ điều kiện.' : 'Chọn tháng hiện tại hoặc một tháng đã qua.'}>
      {rows.length ? rows.map(item => <tr key={item.maNhanVien} className={dong}>
        <td className={cot + ' min-w-40'}><strong className="font-medium">{item.hoTen}</strong>
          <span className="block text-xs text-muted">{maNhanVien(item.maNhanVien)}
            {item.trangThaiNhanVien === 'Nghỉ việc' && ' · Nghỉ việc'}</span></td>
        <td className={cot + ' whitespace-nowrap tabular-nums'}>{hienThiTien(item.doanhSo)}</td>
        <td className={cot + ' whitespace-nowrap tabular-nums'}>{phanTram.format(item.tyLeHoaHong)}</td>
        <td className={cot + ' whitespace-nowrap font-semibold tabular-nums'}>{hienThiTien(item.tienHoaHong)}</td>
        <td className={cot}><NhanTrangThai value={item.daChot ? 'Đã chốt' : 'Dự tính'} /></td>
      </tr>) : null}
    </BangNhanSu>
    {error && <div className="px-4 pt-2"><InlineError>{error}</InlineError></div>}
    {bang && rows.length > 0 && <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-4">
      <p className="text-sm text-muted">{!bang.kyDaKetThuc ? 'Tháng đang diễn ra. Có thể chốt sau khi tháng kết thúc.'
        : chuaChot.length ? chuaChot.length + ' nhân viên chưa chốt' : 'Đã chốt hoa hồng cho tháng này.'}</p>
      {coTheChot && <button type="button" className={kieuNutChinh} disabled={busy} onClick={() => setConfirm(true)}>
        Chốt hoa hồng
      </button>}
    </footer>}
    <ConfirmDialog open={confirm} title="Chốt hoa hồng tháng?" confirmLabel="Xác nhận chốt" busy={busy}
      description={'Tháng ' + thang + '/' + nam + ' · ' + chuaChot.length + ' nhân viên · ' + hienThiTien(tienSeChot)}
      onDismiss={() => setConfirm(false)} onConfirm={chot} />
    <Toast message={toast} onDismiss={dismissToast} />
  </section>;
}

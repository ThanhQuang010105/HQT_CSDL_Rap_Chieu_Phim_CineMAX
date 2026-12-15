import React, { useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { ngayViet, oNhap } from './GiaoDienNhanSu';
import { congNgay, ngayVN } from './ngayPhanCa';

const rong = { maDon: '', ngay: '', gioBatDau: '', gioKetThuc: '' };

function formGioNghi(item) {
  if (!item?.maDonNghiPhep) return rong;
  const maDon = String(item.maDonNghiPhep);
  return item.ngayNghi ? { maDon, ngay: item.ngayNghi, gioBatDau: item.batDau.slice(11, 16), gioKetThuc: item.ketThuc.slice(11, 16) }
    : { ...rong, maDon };
}

export default function NghiHuongLuongDrawer({ bang, ky, nam, thang, batDau, docBanNhap, onDismiss, onSaved }) {
  const [daTai, setDaTai] = useState(() => formGioNghi(batDau));
  const [form, setForm] = useState(daTai);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [canBo, setCanBo] = useState(false);
  const [canXoa, setCanXoa] = useState(null);
  const dirty = ['ngay', 'gioBatDau', 'gioKetThuc'].some(name => form[name] !== daTai[name]);
  const don = bang.donNghi.find(d => d.maDonNghiPhep === Number(form.maDon));
  const tuKy = ky + '-01';
  const cuoiKy = congNgay(new Date(Date.UTC(nam, thang, 1)).toISOString().slice(0, 10), -1);
  const homNay = ngayVN();
  const min = don && (don.ngayBatDau > tuKy ? don.ngayBatDau : tuKy);
  const max = don && [don.ngayKetThuc, cuoiKy, homNay].sort()[0];
  const ngayHopLe = don && form.ngay >= min && form.ngay <= max;
  const gioHopLe = form.gioBatDau && form.gioKetThuc
    && form.gioKetThuc !== form.gioBatDau && (form.gioKetThuc === '00:00' || form.gioKetThuc > form.gioBatDau);
  const sttDon = new Map(bang.donNghi.map(d => [d.maDonNghiPhep, d.hoTen]));

  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Giờ nghỉ chưa lưu',
    description: 'Dữ liệu giờ nghỉ đang nhập sẽ bị bỏ.', cancelLabel: 'Tiếp tục nhập' });

  function capNhat(name, value) {
    setForm(current => ({ ...current, [name]: value }));
    setError('');
  }

  async function ghi(method, item, body) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(duongDanNhanSu('luong/' + nam + '/' + thang + '/nghi-huong-luong/' + item.maDon + '/' + item.ngay),
        { method, body });
      onSaved(method === 'DELETE' ? 'Đã bỏ giờ nghỉ hưởng lương.' : 'Đã lưu giờ nghỉ hưởng lương.');
    } catch (err) {
      setCanXoa(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function luu(event) {
    event.preventDefault();
    if (!ngayHopLe || !gioHopLe || !dirty) return;
    return ghi('PUT', form, {
      gioBatDau: form.gioBatDau + ':00',
      gioKetThuc: form.gioKetThuc + ':00',
    });
  }

  return <SideDrawer title="Nghỉ hưởng lương" busy={busy} onDismiss={() => dirty ? setCanBo(true) : onDismiss()}>
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={luu}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
        {bang.donNghi.length === 0 && <p className="text-sm text-muted">Kỳ này chưa có đơn nghỉ phép đã duyệt.</p>}
        {bang.donNghi.length > 0 && <fieldset disabled={busy} className="space-y-3">
          <label className="block text-sm font-medium">Đơn nghỉ đã duyệt
            <select value={form.maDon} className={oNhap + ' mt-1 block'} required onChange={event => {
              setDaTai(rong); setForm({ ...rong, maDon: event.target.value }); setError('');
            }}>
              <option value="">Chọn đơn nghỉ</option>
              {bang.donNghi.map(d => <option key={d.maDonNghiPhep} value={d.maDonNghiPhep}>
                {d.hoTen} · {ngayViet(d.ngayBatDau)} – {ngayViet(d.ngayKetThuc)}
              </option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Ngày nghỉ hưởng lương
            <input type="date" required disabled={!don} min={min || undefined} max={max || undefined}
              className={oNhap + ' mt-1 block'} value={form.ngay} onChange={event => capNhat('ngay', event.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium">Từ giờ
              <input type="time" required className={oNhap + ' mt-1 block'}
                value={form.gioBatDau} onChange={event => capNhat('gioBatDau', event.target.value)} />
            </label>
            <label className="text-sm font-medium">Đến giờ
              <input type="time" required className={oNhap + ' mt-1 block'}
                value={form.gioKetThuc} onChange={event => capNhat('gioKetThuc', event.target.value)} />
            </label>
          </div>
          {form.gioBatDau && form.gioKetThuc && !gioHopLe && <InlineError>Chọn giờ kết thúc sau giờ bắt đầu.</InlineError>}
        </fieldset>}
        {bang.gioNghi.length > 0 && <ul aria-label="Giờ nghỉ đã lưu" className="divide-y divide-line border-y border-line">
          {bang.gioNghi.map(item => {
            const maDon = String(item.maDonNghiPhep);
            const gioBatDau = item.batDau.slice(11, 16);
            const gioKetThuc = item.ketThuc.slice(11, 16);
            return <li key={maDon + '/' + item.ngayNghi} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div><strong>{sttDon.get(item.maDonNghiPhep)}</strong>
                <span className="block text-muted">{ngayViet(item.ngayNghi)} · {gioBatDau} – {gioKetThuc}</span>
                {item.trungChamCong && <span className="block text-danger">Trùng chấm công, đã loại khỏi giờ hưởng lương.</span>}
              </div>
              <div className="flex gap-2">
                <button type="button" className={kieuNutPhu} disabled={busy || dirty}
                  aria-label={'Sửa giờ nghỉ ' + ngayViet(item.ngayNghi)}
                  onClick={() => { const daLuu = formGioNghi(item); setDaTai(daLuu); setForm(daLuu); setError(''); }}>Sửa</button>
                <button type="button" className={kieuNutPhu} disabled={busy || dirty}
                  aria-label={'Xóa giờ nghỉ ' + ngayViet(item.ngayNghi)}
                  onClick={() => setCanXoa({ maDon, ngay: item.ngayNghi })}>Xóa</button>
              </div>
            </li>;
          })}
        </ul>}
        {error && <InlineError>{error}</InlineError>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">
        <button type="button" className={kieuNutPhu} disabled={busy} onClick={() => dirty ? setCanBo(true) : onDismiss()}>Đóng</button>
        <button type="submit" className={kieuNutChinh} disabled={busy || !ngayHopLe || !gioHopLe || !dirty}>Lưu giờ nghỉ</button>
      </footer>
    </form>
    <ConfirmDialog open={canBo} title="Bỏ giờ nghỉ đang nhập?" confirmLabel="Bỏ thay đổi"
      onDismiss={() => setCanBo(false)} onConfirm={onDismiss} />
    <ConfirmDialog open={canXoa !== null} title="Xóa giờ nghỉ hưởng lương?" confirmLabel="Xóa giờ nghỉ" tone="danger" busy={busy}
      onDismiss={() => setCanXoa(null)} onConfirm={() => ghi('DELETE', canXoa)} />
  </SideDrawer>;
}

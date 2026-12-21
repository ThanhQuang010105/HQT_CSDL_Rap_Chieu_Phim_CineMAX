import React, { useEffect, useRef, useState } from 'react';
import SideDrawer from '../../../components/ui/SideDrawer';
import InlineError from '../../../components/ui/InlineError';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { goiTaiKhoan } from '../../../api/taiKhoanNhanVien';

export default function ManagerSalaryDrawer({ nhanVien, docBanNhap, onDismiss, onSaved }) {
  const [baseline, setBaseline] = useState(null);
  const [values, setValues] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [revision, setRevision] = useState(0);
  const [conflict, setConflict] = useState(false);
  const lock = useRef(false);
  const dirty = Boolean(baseline && JSON.stringify(values) !== JSON.stringify(baseline));
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Lương quản lý chưa lưu', description: 'Thông tin lương đang nhập sẽ bị bỏ.' });
  useEffect(() => {
    const abort = new AbortController();
    goiTaiKhoan({ maNhanVien: nhanVien.maNhanVien, action: 'luong', signal: abort.signal }).then(data => {
      if (!abort.signal.aborted) { setBaseline(data); setValues(data); setConflict(false); setError(''); }
    }).catch(failure => { if (!abort.signal.aborted) setError(failure.message); });
    return () => abort.abort();
  }, [nhanVien.maNhanVien, revision]);
  function dismiss() { if (!busy) { if (dirty) setDiscard(true); else onDismiss(); } }
  async function save(event) {
    event.preventDefault();
    if (lock.current || conflict) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await goiTaiKhoan({ maNhanVien: nhanVien.maNhanVien, action: 'luong', body: {
        moi: { ...values, luongCoBan: Number(values.luongCoBan) }, daXem: baseline,
      } });
      onSaved();
    } catch (failure) { setError(failure.message); setConflict(failure.maKetQua === 'LUONG_DA_THAY_DOI'); }
    finally { lock.current = false; setBusy(false); }
  }
  const inputClass = 'mt-2 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm';
  return <SideDrawer title="Cập nhật lương quản lý" subtitle={nhanVien.hoTen} busy={busy} onDismiss={dismiss}>
    <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {error && <InlineError>{error}</InlineError>}
        {!baseline && !error && <p role="status">Đang tải thông tin lương…</p>}
        {values && <fieldset disabled={busy || conflict} className="space-y-5">
          <label className="block text-sm font-medium">Loại hình làm việc
            <select className={inputClass} required value={values.loaiHinhLamViec ?? ''} onChange={e => setValues({ ...values, loaiHinhLamViec: e.target.value })}>
              <option value="">Chọn loại hình</option><option>Full-time</option><option>Part-time</option>
            </select></label>
          <label className="block text-sm font-medium">Hình thức lương
            <select className={inputClass} required value={values.hinhThucLuong ?? ''} onChange={e => setValues({ ...values, hinhThucLuong: e.target.value })}>
              <option value="">Chọn hình thức lương</option><option>Theo tháng</option><option>Theo giờ</option>
            </select></label>
          <label className="block text-sm font-medium">{values.hinhThucLuong === 'Theo giờ' ? 'Đơn giá (đ/giờ)' : 'Lương cơ bản (đ/tháng)'}
            <input className={inputClass} type="number" min="0.01" max="9999999999999999.99" step="0.01" required value={values.luongCoBan}
              onChange={e => setValues({ ...values, luongCoBan: e.target.value })} /></label>
        </fieldset>}
        {(conflict || (!baseline && error)) && <button type="button" className={dialogSecondary} onClick={() => setRevision(v => v + 1)}>Tải lại thông tin lương</button>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <button type="button" className={dialogSecondary} disabled={busy} onClick={dismiss}>Hủy</button>
        <button className={dialogPrimary} disabled={busy || !dirty || conflict}>{busy ? 'Đang lưu…' : 'Lưu lương'}</button>
      </footer>
    </form>
    <ConfirmDialog open={discard} title="Bỏ thay đổi lương chưa lưu?" confirmLabel="Bỏ thay đổi" onDismiss={() => setDiscard(false)} onConfirm={onDismiss} />
  </SideDrawer>;
}

import React, { useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import Dialog from '../../../components/ui/Dialog';
import InlineError from '../../../components/ui/InlineError';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import useDuLieuNhanSu from './useDuLieuNhanSu';

export function ChonViTriNhanVien({ danhSach, daChon, onChange, disabled }) {
  if (danhSach.length === 1) {
    return <div>
      <p className="text-sm font-medium">Vị trí cố định</p>
      <p className="mt-1 text-sm text-muted">{danhSach[0].tenViTri}</p>
    </div>;
  }
  return <fieldset disabled={disabled}>
    <legend className="mb-1 text-sm font-medium">Vị trí có thể đảm nhận</legend>
    <p className="mb-1 text-xs text-muted">Nhân viên quầy có thể kiêm nhiệm các vị trí dưới đây.</p>
    <div className="grid gap-x-3 sm:grid-cols-2">
      {danhSach.map(({ maViTri, tenViTri }) => <label key={maViTri} className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" className="accent-brand" checked={daChon.includes(maViTri)}
          onChange={e => onChange(e.target.checked ? [...daChon, maViTri] : daChon.filter(ma => ma !== maViTri))} />
        {tenViTri}
      </label>)}
    </div>
  </fieldset>;
}

export function CauHinhViTri({ nhanVien, close, done, docBanNhap }) {
  const url = duongDanNhanSu('nhan-vien/' + nhanVien.maNhanVien + '/vi-tri');
  const ds = useDuLieuNhanSu(url);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const data = draft ?? (ds.data && {
    viTri: ds.data.viTri.filter(v => v.duDieuKien).map(v => v.maViTri) });
  const coDinh = ds.data?.viTri.length === 1;
  useUnsavedChanges(docBanNhap, { hasDraft: draft !== null, busy, title: 'Vị trí làm việc',
    description: 'Các vị trí chưa lưu sẽ bị bỏ khi rời trang.' });
  async function save() {
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(url, { method: 'PUT', body: data });
      done();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <Dialog open title="Vị trí làm việc" description={nhanVien.hoTen} busy={busy} onDismiss={close}
    footer={<><button type="button" className={kieuNutPhu} disabled={busy} onClick={close}>{coDinh ? 'Đóng' : 'Hủy'}</button>
      {!coDinh && <button type="submit" form="cau-hinh-vi-tri" className={kieuNutChinh} disabled={busy || !draft}>Lưu vị trí</button>}</>}>
    {ds.loading && <p role="status">Đang tải vị trí…</p>}
    {ds.error && <InlineError>{ds.error} <button type="button" className="underline" onClick={ds.reload}>Thử lại</button></InlineError>}
    {data && <form id="cau-hinh-vi-tri" onSubmit={event => { event.preventDefault(); if (!busy && draft) void save(); }}>
      <ChonViTriNhanVien danhSach={ds.data.viTri} daChon={data.viTri} onChange={viTri => setDraft({ viTri })} disabled={busy} />
      {error && <InlineError>{error}</InlineError>}
    </form>}
  </Dialog>;
}

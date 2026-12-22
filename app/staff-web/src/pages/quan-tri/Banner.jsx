import React, { useEffect, useState } from 'react';
import staffFetch from '../../api/staffFetch';
import SideDrawer from '../../components/ui/SideDrawer';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InlineError from '../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../components/ui/Dialog';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import TaiAnhDanhMuc from '../quan-ly/danh-muc/TaiAnhDanhMuc';
import AnhSanPham from '../quan-ly/danh-muc/AnhSanPham';
import { kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';

const endpoint = '/api/quan-tri/banner';
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

function hienThiGio(value) {
  return value ? dateFormat.format(new Date(value + '+07:00')) : 'Không giới hạn';
}

function khoiTao(item) {
  return {
    tieuDe: item?.tieuDe ?? '',
    moTa: item?.moTa ?? '',
    linkLienKet: item?.linkLienKet ?? '',
    thoiGianBatDau: item?.thoiGianBatDau ?? '',
    thoiGianKetThuc: item?.thoiGianKetThuc ?? '',
    trangThai: item?.trangThai ?? 'Ẩn',
  };
}

async function goiApi(url, options) {
  const response = await staffFetch(url, options);
  const result = await response.json().catch(() => null);
  if (response.ok) return result;
  const validation = Object.values(result?.errors ?? {}).flat().join(' ');
  throw new Error(result?.message || validation || 'Không thể xử lý yêu cầu banner.');
}

function SuaBanner({ item, onClose, onSaved, docBanNhap }) {
  const [form, setForm] = useState(() => khoiTao(item));
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [anh, setAnh] = useState(item?.objectKey);
  const dirty = !!file || JSON.stringify(form) !== JSON.stringify(khoiTao(item));
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Banner chưa lưu',
    description: 'Các thay đổi chưa lưu sẽ bị bỏ.', cancelLabel: 'Tiếp tục chỉnh sửa' });

  function dong() {
    if (!busy && dirty) setConfirm(true);
    else if (!busy) onClose();
  }

  async function thayAnh(tep) {
    if (!tep || busy) return;
    setFile(tep);
    if (!item) return;
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.append('file', tep);
      const result = await goiApi('/api/tep-anh/banner/' + item.maBanner, { method: 'PUT', body });
      setAnh(result.objectKey);
      setFile(null);
      onSaved(false, 'Đã cập nhật ảnh banner.');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function luu(event) {
    event.preventDefault();
    if (busy) return;
    const data = { ...form, thoiGianKetThuc: form.thoiGianKetThuc || null };
    if (data.thoiGianKetThuc && new Date(data.thoiGianKetThuc) <= new Date(data.thoiGianBatDau)) {
      setError('Thời gian kết thúc phải sau thời gian bắt đầu.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (item) {
        await goiApi(endpoint + '/' + item.maBanner, { method: 'PUT',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      } else {
        const body = new FormData();
        for (const [name, value] of Object.entries(data)) if (value) body.append(name, value);
        body.append('file', file);
        await goiApi('/api/tep-anh/banner', { method: 'POST', body });
      }
      onSaved(true, item ? 'Đã lưu banner.' : 'Đã tạo banner.');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const bind = name => ({ name, value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }),
    className: kieuOQuanLy + ' mt-1 block w-full' });

  return <SideDrawer title={item ? 'Chỉnh sửa banner' : 'Thêm banner'} busy={busy} onDismiss={dong}>
    <form onSubmit={luu} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
        {error && <InlineError>{error}</InlineError>}
        <fieldset disabled={busy} className="space-y-4">
          <div><p className="mb-2 text-sm font-medium">Ảnh banner</p>
            <TaiAnhDanhMuc item={item && { maAnhDaiDien: true, objectKey: anh }} file={file} busy={busy}
              onUpload={thayAnh} onRemove={() => setFile(null)} onRetry={() => thayAnh(file)} />
            {item && <p className="mt-2 text-xs text-muted">Ảnh mới được lưu ngay khi tải lên thành công.</p>}
          </div>
          <label className="block text-sm font-medium">Tiêu đề<input required maxLength={200} {...bind('tieuDe')} /></label>
          <label className="block text-sm font-medium">Mô tả<textarea rows={3} maxLength={4000} {...bind('moTa')} /></label>
          <label className="block text-sm font-medium">Link liên kết<input placeholder="/phim hoặc https://…" maxLength={2048} {...bind('linkLienKet')} /></label>
          <p className="text-xs text-muted">Lịch hiển thị theo giờ Việt Nam.</p>
          <label className="block text-sm font-medium">Bắt đầu<input required type="datetime-local" step={1} {...bind('thoiGianBatDau')} /></label>
          <label className="block text-sm font-medium">Kết thúc<input type="datetime-local" step={1} {...bind('thoiGianKetThuc')} /></label>
          <label className="block text-sm font-medium">Trạng thái<select {...bind('trangThai')}><option>Ẩn</option><option>Hiển thị</option></select></label>
        </fieldset>
      </div>
      <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <button type="button" className={dialogSecondary} onClick={dong} disabled={busy}>Hủy</button>
        <button type="submit" className={dialogPrimary} disabled={busy || (!item && !file) || (!!item && !!file)}>{busy ? 'Đang xử lý…' : 'Lưu banner'}</button>
      </footer>
    </form>
    <ConfirmDialog open={confirm} title="Bỏ thay đổi chưa lưu?" confirmLabel="Bỏ thay đổi"
      onDismiss={() => setConfirm(false)} onConfirm={onClose} />
  </SideDrawer>;
}

export default function Banner({ docBanNhap }) {
  const [rows, setRows] = useState([]);
  const [editor, setEditor] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const abort = new AbortController();
    goiApi(endpoint, { signal: abort.signal }).then(result => {
      if (!abort.signal.aborted) { setRows(result); setError(''); }
    }).catch(e => { if (!abort.signal.aborted) setError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [revision]);
  function refresh() {
    setLoading(true);
    setRevision(value => value + 1);
  }
  return <div className="space-y-4">
    <div className="flex justify-between gap-3">
      <div><h1 className="text-xl font-semibold">Banner</h1><p className="mt-1 text-sm text-muted">Quản lý ảnh, nội dung và lịch hiển thị.</p></div>
      <button className={dialogPrimary} onClick={() => { setMessage(''); setEditor({}); }}>Thêm banner</button>
    </div>
    {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    {error && <div><InlineError>{error}</InlineError><button className={dialogSecondary + ' mt-2'} onClick={refresh}>Tải lại</button></div>}
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead className="bg-canvas text-xs text-muted"><tr>{['Banner', 'Bắt đầu', 'Kết thúc', 'Trạng thái', 'Thao tác'].map(t => <th key={t} className="px-4 py-3 font-medium">{t}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map(item => <tr key={item.maBanner}>
            <td className="px-4 py-3"><div className="flex items-center gap-3"><AnhSanPham objectKey={item.objectKey} className="h-12 w-24" />
              <span className="font-medium">{item.tieuDe}</span></div></td>
            <td className="whitespace-nowrap px-4 py-3">{hienThiGio(item.thoiGianBatDau)}</td>
            <td className="whitespace-nowrap px-4 py-3">{hienThiGio(item.thoiGianKetThuc)}</td>
            <td className="whitespace-nowrap px-4 py-3">{item.trangThai}</td>
            <td className="px-4 py-3"><button className={dialogSecondary} aria-label={'Sửa ' + item.tieuDe}
              onClick={() => { setMessage(''); setEditor({ item }); }}>Sửa</button></td>
          </tr>)}
          {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">{loading ? 'Đang tải…' : error ? 'Chưa tải được banner.' : 'Chưa có banner.'}</td></tr>}
        </tbody>
      </table>
    </div>
    {editor && <SuaBanner item={editor.item} docBanNhap={docBanNhap} onClose={() => setEditor(null)}
      onSaved={(close, notice) => { if (close) setEditor(null); setMessage(notice); refresh(); }} />}
  </div>;
}

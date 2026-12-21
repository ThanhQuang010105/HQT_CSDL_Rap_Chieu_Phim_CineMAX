import React, { useCallback, useEffect, useState } from 'react';
import staffFetch from '../../api/staffFetch';
import InlineError from '../../components/ui/InlineError';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { dialogPrimary, dialogSecondary } from '../../components/ui/Dialog';

const money = value => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
const time = value => value ? new Date(value).toLocaleString('vi-VN') : '—';

async function request(body, signal) {
  const response = await staffFetch('/api/quan-tri/hoan-thu-tre' + (body ? '/duyet' : ''), {
    method: body ? 'POST' : 'GET', signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message ?? 'Chưa tải được khoản hoàn. Vui lòng thử lại.');
  return data;
}

export default function HoanThuTre() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const load = useCallback(async signal => {
    try { const data = await request(null, signal); if (!signal?.aborted) { setRows(data); setError(''); } }
    catch (failure) { if (!signal?.aborted) setError(failure.message); }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    const timer = setInterval(() => load(controller.signal), 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [load]);
  async function approve() {
    if (busy) return;
    setBusy(true);
    try { await request({ maGiaoDich: selected.maGiaoDich }); setSelected(null); await load(); }
    catch (failure) { setError(failure.message); setSelected(null); }
    finally { setBusy(false); }
  }
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold">Hoàn khoản thu trễ</h1>
        <p className="mt-1 text-sm text-muted">Duyệt hoàn toàn bộ khoản cổng đã thu sau khi đơn bị hủy hoặc hết hạn.</p></div>
      <button className={dialogSecondary} onClick={() => load()} disabled={busy}>Tải lại</button>
    </header>
    {error && <InlineError>{error}</InlineError>}
    <label className="block text-sm">Trạng thái
      <select className="ml-3 rounded-lg border border-line bg-white px-3 py-2" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">Tất cả</option><option>Chờ duyệt</option><option>Chờ cổng xác nhận</option><option>Đã hoàn</option>
      </select></label>
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full text-left text-sm"><thead className="bg-canvas text-muted"><tr>
        {['Giao dịch / Hóa đơn', 'Phương thức', 'Số tiền hoàn', 'Trạng thái', 'Tiếp nhận', 'Người duyệt', 'Đã hoàn lúc', 'Thao tác'].map(text => <th key={text} className="p-3">{text}</th>)}
      </tr></thead><tbody className="divide-y divide-line">
        {rows?.filter(row => !filter || row.trangThai === filter).map(row => <tr key={row.maGiaoDich}>
          <td className="p-3"><span className="block break-all font-medium">{row.maGiaoDich}</span><span className="text-muted">HD-{row.maHoaDon}</span></td>
          <td className="p-3">{row.phuongThuc}</td><td className="whitespace-nowrap p-3">{money(row.soTienDaThu)}</td>
          <td className="p-3">{row.trangThai}</td><td className="p-3">{time(row.thoiGianTiepNhan)}</td>
          <td className="p-3">{row.nguoiDuyet ?? '—'}<span className="block text-xs text-muted">{time(row.thoiGianDuyet)}</span></td>
          <td className="p-3">{time(row.thoiGianHoan)}</td><td className="p-3">{row.trangThai === 'Chờ duyệt' &&
            <button className={dialogPrimary} disabled={busy} onClick={() => setSelected(row)}>Duyệt hoàn</button>}</td>
        </tr>)}
        {(!rows || !rows.some(row => !filter || row.trangThai === filter)) && <tr><td colSpan={8} className="p-8 text-center text-muted">
          {rows ? 'Không có khoản hoàn trong danh sách.' : 'Đang tải khoản hoàn…'}</td></tr>}
      </tbody></table>
    </div>
    <ConfirmDialog open={selected !== null} busy={busy} title="Duyệt hoàn khoản thu trễ?"
      description={selected ? `Hoàn ${money(selected.soTienDaThu)} về phương thức ${selected.phuongThuc} của giao dịch ${selected.maGiaoDich}. Hệ thống sẽ chờ xác nhận từ cổng.` : ''}
      confirmLabel="Duyệt hoàn" onDismiss={() => setSelected(null)} onConfirm={approve} />
  </div>;
}

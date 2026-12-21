import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';
import staffFetch from '../../api/staffFetch';
import InlineError from '../../components/ui/InlineError';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { dialogSecondary } from '../../components/ui/Dialog';

const money = value => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
function DateCell({ value }) {
  if (!value) return '—';
  const date = new Date(value);
  return <><span className="block whitespace-nowrap">{date.toLocaleDateString('vi-VN')}</span>
    <span className="mt-0.5 block text-xs text-muted">{date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></>;
}
const statuses = ['', 'Chờ duyệt', 'Chờ cổng xác nhận', 'Đã hoàn'];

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
  const [query, setQuery] = useState('');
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
  const matching = (rows ?? []).filter(row => `${row.maGiaoDich} HD-${row.maHoaDon}`.toLowerCase().includes(query.trim().toLowerCase()));
  const visible = matching.filter(row => !filter || row.trangThai === filter);
  return <div className="space-y-4">
    <header><h1 className="text-2xl font-semibold tracking-tight">Hoàn khoản thu trễ</h1>
      <p className="mt-1 text-sm text-muted">Duyệt và theo dõi hoàn tiền cho các khoản thu sau khi đơn bị hủy hoặc hết hạn.</p></header>
    <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-white">
      <div className="space-y-3 border-b border-line p-4">
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Tìm giao dịch hoặc hóa đơn</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
            <input type="search" value={query} maxLength={100} onChange={event => setQuery(event.target.value)}
              placeholder="Tìm mã giao dịch hoặc hóa đơn..." className={kieuOQuanLy + ' w-full pl-9'} /></label>
          <button type="button" className={dialogSecondary + ' h-11 w-11 shrink-0 !px-0'} aria-label="Tải lại" title="Tải lại"
            onClick={() => load()} disabled={busy}><Icon name="refresh" className="h-4 w-4" /></button>
        </div>
        <div role="group" aria-label="Trạng thái khoản hoàn" className="flex flex-wrap gap-1.5">
          {statuses.map(status => <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)}
            className={'inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ' +
              (filter === status ? 'bg-brand text-white' : 'bg-canvas text-muted hover:bg-surface hover:text-ink')}>
            {status || 'Tất cả'}<span className={'rounded px-1.5 py-0.5 text-xs tabular-nums ' + (filter === status ? 'bg-white/15' : 'bg-white')}>
              {rows ? matching.filter(row => !status || row.trangThai === status).length : '—'}</span>
          </button>)}
        </div>
      </div>
      {error && <div className="px-4 py-3"><InlineError>{error}</InlineError></div>}
      <div className="kho-bang-scroll max-h-[calc(100dvh-350px)] min-h-48 overflow-auto overscroll-contain">
      <table className="w-full min-w-[1140px] text-left text-sm"><caption className="sr-only">Danh sách hoàn khoản thu trễ</caption><thead className="sticky top-0 z-[1] bg-canvas text-xs text-muted"><tr>
        {['Giao dịch / Hóa đơn', 'Phương thức', 'Số tiền hoàn', 'Trạng thái', 'Tiếp nhận', 'Người duyệt', 'Đã hoàn lúc', 'Thao tác'].map(text => <th key={text} scope="col" className="h-10 whitespace-nowrap px-3 font-medium">{text}</th>)}
      </tr></thead><tbody className="divide-y divide-line">
        {visible.map(row => <tr key={row.maGiaoDich} className="h-16 transition-colors hover:bg-canvas/70">
          <td className="p-3"><span className="block max-w-[230px] truncate text-xs font-medium" title={row.maGiaoDich}>{row.maGiaoDich}</span><span className="mt-1 block text-xs text-muted">HD-{row.maHoaDon}</span></td>
          <td className="p-3">{row.phuongThuc}</td><td className="whitespace-nowrap p-3 font-medium tabular-nums">{money(row.soTienDaThu)}</td>
          <td className="p-3"><span className={'inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ' +
            (row.trangThai === 'Đã hoàn' ? 'text-emerald-700' : row.trangThai === 'Chờ duyệt' ? 'text-amber-700' : 'text-brand')}>
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{row.trangThai}</span></td><td className="p-3 text-xs"><DateCell value={row.thoiGianTiepNhan} /></td>
          <td className="p-3 text-xs">{row.nguoiDuyet ?? '—'}<span className="block text-xs text-muted"><DateCell value={row.thoiGianDuyet} /></span></td>
          <td className="p-3 text-xs"><DateCell value={row.thoiGianHoan} /></td><td className="p-3">{row.trangThai === 'Chờ duyệt' &&
            <button className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50" disabled={busy} onClick={() => setSelected(row)}><Icon name="check" className="h-3.5 w-3.5" />Duyệt hoàn</button>}</td>
        </tr>)}
        {!visible.length && <tr><td colSpan={8} className="p-8 text-center text-muted">
          {rows ? 'Không có khoản hoàn trong danh sách.' : 'Đang tải khoản hoàn…'}</td></tr>}
      </tbody></table>
      </div>
      <div role="status" className="border-t border-line px-4 py-3 text-xs text-muted">
        {rows ? `${visible.length} khoản hoàn` : 'Đang tải danh sách…'}
      </div>
    </section>
    <ConfirmDialog open={selected !== null} busy={busy} title="Duyệt hoàn khoản thu trễ?"
      description={selected ? `Hoàn ${money(selected.soTienDaThu)} về phương thức ${selected.phuongThuc} của giao dịch ${selected.maGiaoDich}. Hệ thống sẽ chờ xác nhận từ cổng.` : ''}
      confirmLabel="Duyệt hoàn" onDismiss={() => setSelected(null)} onConfirm={approve} />
  </div>;
}

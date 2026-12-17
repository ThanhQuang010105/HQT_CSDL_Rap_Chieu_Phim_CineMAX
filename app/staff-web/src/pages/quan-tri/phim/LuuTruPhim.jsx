import React, { useEffect, useState } from 'react';
import { Archive, ArrowLeft, ArrowRight } from 'lucide-react';
import SideDrawer from '../../../components/ui/SideDrawer';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import { Poster } from './PhimMedia';
import { goiPhim, ngayViet } from './phimApi';

const coTrang = 20;
function lyDo(item) {
  switch (item.maKetQua) {
    case 'OK': return 'Đủ điều kiện';
    case 'CON_RANG_BUOC': return [
      item.soSuat && `${item.soSuat} suất chưa kết thúc`,
      item.soCumRap && `${item.soCumRap} cụm còn khai thác hoặc có kế hoạch`,
    ].filter(Boolean).join(' · ');
    case 'KHONG_TIM_THAY': return 'Không tìm thấy phim';
    case 'THU_LAI': return 'Dữ liệu đang cập nhật. Hãy thử lại.';
    default: return 'Phim đã thay đổi. Hãy tải lại danh sách.';
  }
}

export function DeXuatLuuTru({ onDismiss, onDetail, onArchive }) {
  const [tim, setTim] = useState('');
  const [trang, setTrang] = useState(1);
  const [data, setData] = useState(null);
  const [loi, setLoi] = useState('');
  const [lan, setLan] = useState(0);
  const [selected, setSelected] = useState({});
  const rows = data?.items ?? [];
  const all = rows.length > 0 && rows.every(item => selected[item.maPhim]);
  const chosen = Object.values(selected);
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(() => {
      goiPhim('/de-xuat-luu-tru?' + new URLSearchParams({ tim, trang, coTrang }), { signal: abort.signal })
        .then(setData).catch(err => { if (!abort.signal.aborted) setLoi(err.message); });
    }, 180);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [tim, trang, lan]);

  function selectRows(items, checked) {
    setSelected(current => {
      const next = { ...current };
      for (const item of items) {
        if (!checked) delete next[item.maPhim];
        else if (Object.keys(next).length < 100) next[item.maPhim] = item;
      }
      return next;
    });
  }
  function changePage(next) { setData(null); setLoi(''); setTrang(next); }

  return <SideDrawer title="Đề xuất lưu trữ" subtitle={data ? `Không còn suất chiếu hợp lệ ít nhất ${data.nguong} ngày` : undefined}
    widthClass="max-w-[760px]" onDismiss={onDismiss}>
    <div className="movie-workspace min-h-0 flex-1 space-y-3 overflow-auto p-5">
      <label className="block text-sm">Tìm phim
        <input type="search" className="mt-1 w-full" maxLength={200} value={tim}
          onChange={e => { setTim(e.target.value); changePage(1); }} />
      </label>
      {loi ? <InlineError>{loi} <button className="underline" onClick={() => { setLoi(''); setLan(n => n + 1); }}>Thử lại</button></InlineError>
        : !data ? <p role="status" className="text-sm text-muted">Đang tải đề xuất…</p>
        : !rows.length ? <p className="text-sm text-muted">{tim ? 'Không có đề xuất khớp tìm kiếm.' : 'Hiện không có phim cần xem xét lưu trữ.'}</p>
        : <div className="movie-table"><table>
          <thead><tr><th><input type="checkbox" aria-label="Chọn tất cả phim trên trang" checked={all}
            onChange={e => selectRows(rows, e.target.checked)} /></th><th>Phim</th><th>Suất gần nhất</th><th>Lý do</th></tr></thead>
          <tbody>{rows.map(item => <tr key={item.maPhim}>
            <td><input type="checkbox" aria-label={'Chọn ' + item.tenPhim} checked={Boolean(selected[item.maPhim])}
              disabled={chosen.length >= 100 && !selected[item.maPhim]} onChange={e => selectRows([item], e.target.checked)} /></td>
            <td><div className="movie-table-film"><Poster className="movie-table-poster" objectKey={item.objectKey} />
              <button className="movie-film-name" onClick={() => onDetail(item)}>{item.tenPhim}</button></div></td>
            <td className="whitespace-nowrap">{ngayViet(item.chieuGanNhat)}</td>
            <td><span className="block">Đủ điều kiện</span><span className="text-muted">{item.soNgay} ngày chưa chiếu</span></td>
          </tr>)}</tbody>
        </table></div>}
      {data?.tong > coTrang && <div className="flex items-center justify-end gap-2 text-sm">
        <button className={dialogSecondary} aria-label="Trang đề xuất trước" disabled={trang === 1} onClick={() => changePage(trang - 1)}><ArrowLeft size={16} /></button>
        <span>Trang {trang}/{Math.ceil(data.tong / coTrang)}</span>
        <button className={dialogSecondary} aria-label="Trang đề xuất sau" disabled={trang * coTrang >= data.tong} onClick={() => changePage(trang + 1)}><ArrowRight size={16} /></button>
      </div>}
    </div>
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-4">
      <span className="text-sm">{chosen.length} phim đã chọn</span>
      <div className="flex gap-2">
        <button className={dialogSecondary} disabled={!chosen.length} onClick={() => setSelected({})}>Bỏ chọn</button>
        <button className={dialogPrimary} disabled={!chosen.length} onClick={() => onArchive(chosen)}><Archive size={16} /> Lưu trữ đã chọn</button>
      </div>
    </footer>
  </SideDrawer>;
}

export function XacNhanLuuTru({ items, restore, onDismiss, onDone }) {
  const [impact, setImpact] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [retry, setRetry] = useState(0);
  const [payload] = useState(() => items.map(item => ({ ma: item.maPhim, phienBan: item.phienBan })));
  useEffect(() => {
    if (restore) return;
    const abort = new AbortController();
    goiPhim('/luu-tru/kiem-tra', { method: 'POST', data: { items: payload }, signal: abort.signal })
      .then(setImpact).catch(err => { if (!abort.signal.aborted) setError(err.message); });
    return () => abort.abort();
  }, [payload, restore, retry]);

  async function apply() {
    if (busy || result) return;
    setBusy(true); setError('');
    try {
      const response = await goiPhim('/luu-tru/' + (restore ? 'khoi-phuc' : 'luu-tru'), {
        method: 'POST', data: { items: payload, lyDo: ghiChu || null },
      });
      setResult(response);
      if (response.thanhCong > 0) onDone(response);
    } catch (err) {
      if (err.body?.items) setResult(err.body);
      else setError(err.message);
    } finally { setBusy(false); }
  }
  const displayed = result ?? impact;
  const name = ma => items.find(item => item.maPhim === ma)?.tenPhim ?? `PH${ma}`;
  return <ConfirmDialog open title={restore ? 'Khôi phục phim' : 'Lưu trữ phim'}
    description={items.length === 1 ? items[0].tenPhim : `${items.length} phim đã chọn`}
    busy={busy} confirmLabel={restore ? 'Khôi phục' : 'Lưu trữ phim'}
    cancelLabel={result ? 'Đóng' : 'Quay lại'} confirmDisabled={Boolean(result) || (!restore && !impact?.thanhCong)}
    onDismiss={onDismiss} onConfirm={apply}>
    <div className="space-y-3 text-sm">
      <p>{restore ? 'Phim trở về thư viện với trạng thái sử dụng hiện tại. Công bố và khai thác được thiết lập riêng.'
        : 'Phim rời thư viện hiện hành và được ngừng công bố. Suất chiếu cũ, vé và poster vẫn tra cứu được.'}</p>
      {!restore && !displayed && !error && <p role="status">Đang kiểm tra điều kiện…</p>}
      {displayed && <>
        <p role="status" className="font-semibold">{result
          ? `${result.thanhCong} thành công · ${result.thatBai} thất bại`
          : `${impact.thanhCong} đủ điều kiện · ${impact.thatBai} chưa đủ điều kiện`}</p>
        {displayed.thatBai > 0 && <ul className="max-h-44 list-disc space-y-1 overflow-auto pl-5">
          {displayed.items.filter(row => row.maKetQua !== 'OK').map(row =>
            <li key={row.maPhim}><strong>{name(row.maPhim)}</strong> · {lyDo(row)}</li>)}
        </ul>}
      </>}
      {!restore && !result && <label className="block">Lý do lưu trữ <span className="text-muted">(tùy chọn)</span>
        <textarea className="mt-1 block w-full rounded-lg border border-line bg-white p-2" rows={2}
          value={ghiChu} maxLength={500} disabled={busy} onChange={e => setGhiChu(e.target.value)} />
      </label>}
      {error && <InlineError>{error}{!impact && !restore && <button className="ml-2 underline" onClick={() => { setError(''); setRetry(n => n + 1); }}>Thử lại</button>}</InlineError>}
    </div>
  </ConfirmDialog>;
}

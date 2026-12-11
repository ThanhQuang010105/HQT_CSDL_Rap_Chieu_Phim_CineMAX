import React, { useCallback, useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import Card from '../../../components/Card';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { BangNhanSu, NhanTrangThai, TimNhanVien, cot, dong, maNhanVien, ngayViet, oNhap } from './GiaoDienNhanSu';
import useDuLieuNhanSu from './useDuLieuNhanSu';

const headers = [['ten', 'Nhân viên'], ['ngay', 'Kỳ nghỉ'], ['trangThai', 'Trạng thái'], ['thaoTac', 'Thao tác']];

export default function NghiPhep({ docBanNhap }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [trangThaiDuyet, setTrangThai] = useState('');
  const [selected, setSelected] = useState(null);
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const dismiss = useCallback(() => setToast(''), []);
  const ds = useDuLieuNhanSu(duongDanNhanSu('nghi-phep', { tuKhoa: tuKhoa.trim(), trangThaiDuyet }));
  const detail = useDuLieuNhanSu(selected ? duongDanNhanSu('nghi-phep/' + selected) : null);
  const don = detail.data;

  useUnsavedChanges(docBanNhap, { hasDraft: false, busy, title: 'Đang xử lý đơn nghỉ phép' });

  async function xuLy() {
    if (busy || decision === null || !don) return;
    setBusy(true);
    setError('');
    try {
      const data = await goiNhanSu(duongDanNhanSu('nghi-phep/' + selected + '/quyet-dinh'), { method: 'PATCH', body: { chapNhan: decision } });
      setToast(data.trangThaiDuyet === 'Đã duyệt' ? 'Đã duyệt đơn nghỉ phép.' : 'Đã từ chối đơn nghỉ phép.');
      setDecision(null);
      detail.reload();
      ds.reload();
    } catch (err) {
      setDecision(null);
      if (err.maKetQua === 'DON_DA_XU_LY') {
        detail.reload();
        ds.reload();
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <h2 className="px-4 pt-4 text-lg font-semibold">Đơn nghỉ phép</h2>
      <div className="flex flex-wrap gap-2 p-4">
        <TimNhanVien value={tuKhoa} onChange={setTuKhoa} />
        <select aria-label="Trạng thái duyệt" className={oNhap + ' sm:w-auto'} value={trangThaiDuyet} onChange={e => setTrangThai(e.target.value)}>
          <option value="">Tất cả trạng thái</option><option>Chờ duyệt</option><option>Đã duyệt</option><option>Từ chối</option><option>Đã thu hồi</option>
        </select>
      </div>
      <BangNhanSu headers={headers} data={ds} label="Danh sách đơn nghỉ phép" empty="Không có đơn nghỉ phép phù hợp.">
        {ds.data?.length ? ds.data.map(item => <tr key={item.maDonNghiPhep} className={dong + (item.maDonNghiPhep === selected ? ' bg-canvas' : '')}>
          <td className={cot}><strong className="font-medium">{item.hoTen}</strong><span className="block text-xs text-muted">{maNhanVien(item.maNhanVien)} · Đơn #{item.maDonNghiPhep}</span></td>
          <td className={cot + ' whitespace-nowrap'}>{ngayViet(item.ngayBatDau)}<span className="block text-xs text-muted">đến {ngayViet(item.ngayKetThuc)}</span></td>
          <td className={cot}><NhanTrangThai value={item.trangThaiDuyet} /></td>
          <td className={cot}><button type="button" className={kieuNutPhu} aria-pressed={selected === item.maDonNghiPhep}
            onClick={() => { setSelected(item.maDonNghiPhep); setError(''); }}>Xem</button></td>
        </tr>) : null}
      </BangNhanSu>
    </section>
    <Card className="!p-5">
      <h2 className="text-lg font-semibold">Chi tiết đơn nghỉ phép</h2>
      {!selected && <p className="mt-3 text-sm text-muted">Chọn một đơn để xem chi tiết.</p>}
      {detail.loading && <p role="status" className="mt-3 text-sm text-muted">Đang tải đơn nghỉ phép…</p>}
      {detail.error && <div className="mt-3 space-y-3"><InlineError>{detail.error}</InlineError><button type="button" className={kieuNutPhu} onClick={detail.reload}>Thử lại</button></div>}
      {don && <>
        <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-sm text-muted">Đơn #{don.maDonNghiPhep}</span><NhanTrangThai value={don.trangThaiDuyet} /></div>
        <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm">
          <div><dt className="text-muted">Nhân viên</dt><dd className="mt-1 font-semibold">{don.hoTen}</dd></div>
          <div><dt className="text-muted">Kỳ nghỉ</dt><dd className="mt-1">{ngayViet(don.ngayBatDau)} – {ngayViet(don.ngayKetThuc)}</dd></div>
          <div><dt className="text-muted">Lý do</dt><dd className="mt-1 whitespace-pre-wrap break-words">{don.lyDo ?? '—'}</dd></div>
          {don.ngayDuyet && <div><dt className="text-muted">Người xử lý</dt><dd className="mt-1">{don.tenNguoiDuyet ?? '—'} · {don.ngayDuyet.slice(11, 16)} {ngayViet(don.ngayDuyet)}</dd></div>}
        </dl>
        {don.trangThaiDuyet === 'Chờ duyệt' && <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <button type="button" className={kieuNutPhu} onClick={() => setDecision(false)}>Từ chối</button>
          <button type="button" className={kieuNutChinh} onClick={() => setDecision(true)}>Duyệt đơn</button>
        </div>}
      </>}
      {error && <div className="mt-3"><InlineError>{error}</InlineError></div>}
    </Card>
    <ConfirmDialog open={decision !== null} title={decision ? 'Duyệt đơn nghỉ phép?' : 'Từ chối đơn nghỉ phép?'}
      description={don ? don.hoTen + ' · Đơn #' + don.maDonNghiPhep : undefined}
      tone={decision === false ? 'danger' : undefined} confirmLabel={decision ? 'Duyệt đơn' : 'Từ chối đơn'}
      busy={busy} onConfirm={xuLy} onDismiss={() => setDecision(null)} />
    <Toast message={toast} onDismiss={dismiss} />
  </div>;
}

import React, { useId, useRef, useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import Icon from '../../../components/Icon';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { TimNhanVien, loaiNhanVien, maNhanVien, ngayViet, oNhap } from './GiaoDienNhanSu';
import useDuLieuNhanSu from './useDuLieuNhanSu';
import DeXuatNhanSu from './DeXuatNhanSu';

function lyDo(item) {
  const ma = item.maLyDo ?? item.maTrangThai;
  if (ma === 'TRUNG_CA') {
    const gio = item.batDauXungDot && item.ketThucXungDot
      ? ' ' + item.batDauXungDot.slice(11, 16) + '–' + item.ketThucXungDot.slice(11, 16) : '';
    return 'Trùng ca' + gio + (item.tenCumRapTrung ? ' · ' + item.tenCumRapTrung : '');
  }
  if (ma === 'DA_DUYET_NGHI_PHEP') return 'Đã duyệt nghỉ phép';
  if (ma === 'CA_DA_HOAN_THANH') return 'Ca đã hoàn thành';
  if (ma === 'NHAN_VIEN_KHAC_CUM') return 'Nhân viên không thuộc cụm rạp đang trực';
  if (ma === 'NHAN_VIEN_KHONG_HOP_LE') return 'Nhân viên không còn có thể phân ca';
  if (ma === 'NGHI_GIUA_CA_DUOI_8_GIO') return 'Nghỉ giữa hai ca dưới 8 giờ';
  if (ma === 'VUOT_48_GIO_TUAN') return 'Vượt 48 giờ làm trong tuần';
  if (ma === 'CHUA_CHON_VI_TRI') return 'Chưa chọn vị trí cho ca';
  if (ma === 'VI_TRI_KHONG_HOP_LE') return 'Nhân viên chưa đủ điều kiện cho vị trí đã chọn';
  return '';
}

export default function PhanCaDrawer({ selected, docBanNhap, close, saved, reload }) {
  const { ca, ngay, roster } = selected;
  const [draft, setDraft] = useState(() => roster.filter(nv => nv.trangThai === 'Đã phân công'));
  const [tuKhoa, setTuKhoa] = useState('');
  const [loaiNV, setLoaiNV] = useState('');
  const [viTriLoc, setViTriLoc] = useState('');
  const tieuDeUngVien = useRef(null);
  const danhSachUngVien = useRef(null);
  const idUngVien = useId();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const initial = roster.filter(nv => nv.trangThai === 'Đã phân công').map(nv => nv.maNhanVien);
  const completed = roster.filter(nv => nv.trangThai === 'Hoàn thành');
  const draftIds = new Set(draft.map(nv => nv.maNhanVien));
  const viTriDaTai = new Map(roster.map(nv => [nv.maNhanVien, nv.maViTri ?? null]));
  const thayDoiViTri = draft.filter(nv => nv.maViTri && nv.maViTri !== viTriDaTai.get(nv.maNhanVien))
    .map(nv => ({ maNhanVien: nv.maNhanVien, maViTri: nv.maViTri, maViTriDaTai: viTriDaTai.get(nv.maNhanVien) ?? null }));
  const dirty = draftIds.size !== initial.length || initial.some(id => !draftIds.has(id)) || thayDoiViTri.length > 0;
  const stale = error?.maKetQua === 'LICH_CA_DA_THAY_DOI';
  const ds = useDuLieuNhanSu(duongDanNhanSu('phan-ca/ung-vien', { ngayLam: ngay, maCa: ca.maCa, tuKhoa: tuKhoa.trim(), loaiNV }));
  const deXuat = useDuLieuNhanSu(duongDanNhanSu('phan-ca/de-xuat', { ngayLam: ngay, maCa: ca.maCa }));
  const ended = ds.data && Date.parse(ds.data.ketThuc + '+07:00') <= Date.now();
  const canEdit = Boolean(ds.data && !ended && !stale);
  const thieuViTri = draft.some(nv => !viTriDaTai.has(nv.maNhanVien) && !nv.maViTri);
  const viTriTheoNguoi = id => ds.data?.viTri.filter(v => v.maNhanVien === id) ?? [];
  const ungVien = ds.data?.nhanVien.filter(nv => !viTriLoc || viTriTheoNguoi(nv.maNhanVien).some(v => v.maViTri === viTriLoc));

  const tenViTriLoc = deXuat.data?.viTri.find(v => v.maViTri === viTriLoc)?.tenViTri;

  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Phân công ca',
    description: 'Các thay đổi phân công sẽ bị bỏ nếu rời trang.', cancelLabel: 'Tiếp tục phân ca' });

  function chonViTri(ma) {
    setViTriLoc(ma);
    setLoaiNV('');
    setTuKhoa('');
    danhSachUngVien.current.scrollTop = 0;
    if (!window.matchMedia('(min-width: 64rem)').matches) {
      tieuDeUngVien.current.focus();
      tieuDeUngVien.current.scrollIntoView({ block: 'start' });
    }
  }

  function change(item) {
    const id = item.maNhanVien;
    const options = viTriTheoNguoi(id);
    const cot = roster.find(nv => nv.maNhanVien === id);
    setDraft(current => current.some(nv => nv.maNhanVien === id) ? current.filter(nv => nv.maNhanVien !== id)
      : [...current, { ...item, options, maViTri: cot?.maViTri ??
        (options.some(v => v.maViTri === viTriLoc) ? viTriLoc : options.length === 1 ? options[0].maViTri : '') }]);
    setError(null);
  }

  async function save() {
    if (busy || !dirty || !canEdit || thieuViTri) return;
    setBusy(true);
    setError(null);
    try {
      await goiNhanSu(duongDanNhanSu('phan-ca/' + ngay + '/' + ca.maCa), {
        method: 'PUT', body: { danhSachDaTai: initial, danhSachNhanVien: draft.map(nv => nv.maNhanVien), viTri: thayDoiViTri },
      });
      saved();
    } catch (err) {
      setError(err);
      if (err.maKetQua === 'XUNG_DOT_PHAN_CA') ds.reload();
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    if (dirty) setConfirm(true);
    else close();
  }

  return <>
    <SideDrawer title={'Phân công · ' + ca.tenCa}
      subtitle={ngayViet(ngay) + ' · ' + ca.gioBatDau.slice(0, 5) + '–' + ca.gioKetThuc.slice(0, 5)}
      busy={busy} widthClass="max-w-[560px] lg:max-w-[960px]" onDismiss={dismiss}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-6 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden lg:py-5">
        <div className="shrink-0 lg:col-start-2 lg:row-start-1">
          <DeXuatNhanSu deXuat={deXuat} phanCong={[...draft, ...completed]} maViTri={viTriLoc}
            onChonViTri={chonViTri} ungVienId={idUngVien} />
        </div>
        <section id={idUngVien} aria-labelledby={idUngVien + '-title'} className="rounded-xl border border-line bg-white lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:min-h-0 lg:flex-col">
          <div className="shrink-0 border-b border-line px-4 pt-4">
            <h3 id={idUngVien + '-title'} ref={tieuDeUngVien} tabIndex={-1} className="scroll-mt-4 font-semibold">Chọn nhân viên</h3>
            <p aria-live="polite" className="mt-1 text-xs text-muted">
              {tenViTriLoc ?? 'Tất cả vị trí'}{ungVien && ' · ' + ungVien.length + ' nhân viên'}
            </p>
            {ended && <p className="mt-2 text-sm text-muted">Ca đã kết thúc.</p>}
            <div className="my-3 flex flex-wrap gap-2">
              <TimNhanVien value={tuKhoa} onChange={setTuKhoa} />
              <select aria-label="Lọc loại nhân viên" className={oNhap + ' sm:w-auto'} value={loaiNV} onChange={e => setLoaiNV(e.target.value)}>
                <option value="">Tất cả loại</option>{loaiNhanVien.map(v => <option key={v}>{v}</option>)}
              </select>
            </div>
            {viTriLoc && <button type="button" className="mb-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              onClick={() => setViTriLoc('')}>Bỏ lọc theo vị trí</button>}
          </div>
          <div ref={danhSachUngVien} className="min-h-0 px-4 py-2 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            {ds.loading && <p role="status" className="py-3 text-sm text-muted">Đang tải danh sách…</p>}
            {ds.error && <div className="space-y-2"><InlineError>{ds.error}</InlineError><button type="button" className={kieuNutPhu} onClick={ds.reload}>Thử lại</button></div>}
            {ungVien?.length === 0 && <p className="py-3 text-sm text-muted">Không tìm thấy nhân viên phù hợp.</p>}
            <div className="divide-y divide-line">
              {ungVien?.map(nv => {
                const checked = draftIds.has(nv.maNhanVien);
                const reason = lyDo(nv) || (!viTriTheoNguoi(nv.maNhanVien).length && !roster.some(item => item.maNhanVien === nv.maNhanVien)
                  ? 'Chưa cấu hình vị trí làm việc' : '');
                const done = completed.some(item => item.maNhanVien === nv.maNhanVien);
                return <label key={nv.maNhanVien} className="flex min-h-12 items-center gap-3 px-1 py-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand" checked={checked || done}
                    disabled={busy || !canEdit || done || (!checked && Boolean(reason))} onChange={() => change(nv)} />
                  <span className="min-w-0 flex-1 break-words"><span className="font-medium">{nv.hoTen}</span>
                    <span className="block text-xs text-muted">{maNhanVien(nv.maNhanVien)} · {nv.loaiNV}</span>
                  </span>
                  {(reason || done) && <span className="max-w-[45%] text-right text-xs text-muted">{done ? 'Hoàn thành' : reason}</span>}
                </label>;
              })}
            </div>
          </div>
        </section>
        <div className="min-h-0 space-y-4 rounded-xl border border-line px-4 py-3 lg:col-start-2 lg:row-start-2 lg:overflow-y-auto lg:overscroll-contain">
          <section>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Nhân viên trong ca</h3>
              <span className="text-sm text-muted">{draft.length + completed.length} người</span>
            </div>
            <div className="mt-2 divide-y divide-line">
              {[...draft, ...completed].map(nv => <div key={nv.maNhanVien} className="flex min-h-12 items-center justify-between gap-2 py-1.5 text-sm">
                <div className="min-w-0 flex-1"><p className="break-words font-medium">{nv.hoTen}</p><p className="text-xs text-muted">{nv.loaiNV}</p>
                  {nv.trangThai !== 'Hoàn thành' && <select aria-label={'Vị trí ca của ' + nv.hoTen}
                    className={oNhap + ' mt-1 max-w-56'} value={nv.maViTri ?? ''} disabled={busy || !canEdit}
                    onChange={e => { setDraft(draft.map(item => item.maNhanVien === nv.maNhanVien ? { ...item, maViTri: e.target.value } : item)); setError(null); }}>
                    <option value="" disabled>Chọn vị trí</option>
                    {nv.maViTri && !(nv.options ?? viTriTheoNguoi(nv.maNhanVien)).some(v => v.maViTri === nv.maViTri) &&
                      <option value={nv.maViTri}>{nv.tenViTri ?? nv.maViTri}</option>}
                    {(nv.options ?? viTriTheoNguoi(nv.maNhanVien)).map(v => <option key={v.maViTri} value={v.maViTri}>{v.tenViTri}</option>)}
                  </select>}
                </div>
                {nv.trangThai === 'Hoàn thành' ? <span className="text-xs text-muted">Hoàn thành</span>
                  : <button type="button" className={kieuNutPhu} disabled={!canEdit || busy} onClick={() => change(nv)}>Bỏ khỏi ca</button>}
              </div>)}
              {!draft.length && !completed.length && <p className="py-3 text-sm text-muted">Ca này chưa có nhân viên.</p>}
            </div>
          </section>

          {error && <div className="space-y-2">
            <InlineError>{error.message}
              {error.xungDot?.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">
                {error.xungDot.map(item => <li key={item.maNhanVien}>
                  {draft.find(nv => nv.maNhanVien === item.maNhanVien)?.hoTen ?? maNhanVien(item.maNhanVien)} · {lyDo(item)}
                </li>)}
              </ul>}
            </InlineError>
            {stale && <button type="button" className={kieuNutPhu} onClick={() => setConfirm(true)}>Tải lại lịch ca</button>}
          </div>}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-6 py-4">
        {thieuViTri && <p role="status" className="mr-auto text-xs text-muted">Chọn vị trí cho các nhân viên mới.</p>}
        <button type="button" className={kieuNutPhu} disabled={busy} onClick={dismiss}>Đóng</button>
        <button type="button" className={kieuNutChinh + ' gap-2'} disabled={!dirty || busy || !canEdit || thieuViTri} onClick={save}>
          <Icon name="save" />{busy ? 'Đang lưu…' : 'Lưu phân công'}
        </button>
      </div>
    </SideDrawer>
    <ConfirmDialog open={confirm} title="Bỏ thay đổi phân công?" tone="warning"
      description={stale ? 'Lịch sẽ được tải lại. Bản nháp của ca hiện tại sẽ bị bỏ.' : 'Các thay đổi chưa lưu sẽ bị bỏ.'}
      cancelLabel="Tiếp tục xem" confirmLabel={stale ? 'Bỏ và tải lại' : 'Bỏ thay đổi'}
      onConfirm={stale ? reload : close} onDismiss={() => setConfirm(false)} />
  </>;
}

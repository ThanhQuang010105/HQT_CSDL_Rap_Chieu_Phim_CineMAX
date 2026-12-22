import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import {
  capNhatTyLeGiam, layLichSuTyLeGiam, layLoaiTheQuanLy,
} from '../../api/quay';
import { dinhDangPhanTram, dinhDangTien, kiemTraPhanTram, ngayGio, ngayISO, soSanhTyLe, tinhTienVe } from '../quay/banVe';
import { khung, nutPhu } from '../quay/kieu';

const TAB = [['ty-le', 'Tỷ lệ giảm theo loại thẻ'], ['lich-su', 'Lịch sử cập nhật']];
const VE_MAU = 100_000;

/* ---------- Tab 1: tỷ lệ giảm hiện hành + cập nhật ---------- */
function BangTyLe({ dsLoaiThe, loi, onSua }) {
  if (loi) return <InlineError>{loi}</InlineError>;
  if (!dsLoaiThe) return <p role="status" className="text-sm text-muted">Đang tải…</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="py-2 font-semibold">Loại thẻ</th><th className="py-2 text-right font-semibold">Tỷ lệ giảm</th>
            <th className="py-2 text-right font-semibold">Thẻ còn hiệu lực</th><th className="py-2 pl-6 font-semibold">Cập nhật gần nhất</th><th className="py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {dsLoaiThe.map(lt => (
            <tr key={lt.maLoaiThe}>
              <td className="py-3 font-semibold">{lt.tenLoaiThe}</td>
              <td className="py-3 text-right"><span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 tabular-nums">{dinhDangPhanTram(lt.tyLeGiam)}</span></td>
              <td className="py-3 text-right tabular-nums">{lt.soTheConHieuLuc}</td>
              <td className="py-3 pl-6 text-muted">{lt.lanCapNhatCuoi ? `${ngayGio(lt.lanCapNhatCuoi)} · ${lt.nguoiCapNhatCuoi}` : 'Chưa cập nhật'}</td>
              <td className="py-3 text-right">
                <button type="button" className={`${nutPhu} min-h-9`} onClick={() => onSua(lt)}><Icon name="edit" />Cập nhật</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FormCapNhat({ loaiThe, onDong, onXong, onDaDoi }) {
  const [giaTri, setGiaTri] = useState(String(Math.round(loaiThe.tyLeGiam * 100)));
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState(null);
  const kiemTra = kiemTraPhanTram(giaTri);
  const trung = kiemTra.hopLe && Math.abs(kiemTra.tyLe - loaiThe.tyLeGiam) < 1e-9;
  const cu = tinhTienVe(VE_MAU, loaiThe.tyLeGiam);
  const moi = kiemTra.hopLe ? tinhTienVe(VE_MAU, kiemTra.tyLe) : null;

  async function gui() {
    setDangGui(true); setLoi(null);
    try {
      await capNhatTyLeGiam(loaiThe.maLoaiThe, kiemTra.tyLe, loaiThe.tyLeGiam);
      onXong(`Đã cập nhật ${loaiThe.tenLoaiThe}: ${dinhDangPhanTram(loaiThe.tyLeGiam)} → ${dinhDangPhanTram(kiemTra.tyLe)}.`);
    } catch (error) {
      if (error.maKetQua === 'TY_LE_DA_THAY_DOI') {
        setLoi('Quản lý khác vừa cập nhật tỷ lệ này. “Tỷ lệ hiện tại” đã được tải lại — kiểm tra rồi bấm lưu lần nữa.');
        onDaDoi();
      } else {
        setLoi(error.message);
      }
    } finally {
      setDangGui(false);
    }
  }

  return (
    <ConfirmDialog open title={`Cập nhật tỷ lệ giảm · ${loaiThe.tenLoaiThe}`}
      description="Tỷ lệ mới áp dụng cho các phiếu lập sau khi lưu; phiếu đã lập giữ nguyên giá đã chốt."
      busy={dangGui} confirmDisabled={!kiemTra.hopLe || trung} confirmLabel="Lưu tỷ lệ mới" busyLabel="Đang lưu…" cancelLabel="Hủy"
      onDismiss={onDong} onConfirm={gui}>
      <div className="mt-4 space-y-3 text-sm">
        <p>Tỷ lệ hiện tại: <b>{dinhDangPhanTram(loaiThe.tyLeGiam)}</b></p>
        <div>
          <label htmlFor="ty-le-moi" className="font-semibold">Tỷ lệ mới (%)</label>
          <div className="mt-1 flex items-center gap-2">
            <input id="ty-le-moi" inputMode="numeric" maxLength={3} value={giaTri} disabled={dangGui} data-dialog-focus
              onChange={event => { setGiaTri(event.target.value.replace(/[^\d]/g, '')); setLoi(null); }}
              aria-invalid={!kiemTra.hopLe} aria-describedby="ty-le-goi-y"
              className="min-h-11 w-24 rounded-lg border border-line px-3 text-lg font-bold tabular-nums focus:outline focus:outline-2 focus:outline-brand" />
            <span className="text-lg font-bold">%</span>
            <input type="range" min="5" max="20" step="1" aria-label="Kéo chọn tỷ lệ" disabled={dangGui}
              value={kiemTra.hopLe ? Math.round(kiemTra.tyLe * 100) : 5} onChange={event => setGiaTri(event.target.value)} className="flex-1" />
          </div>
          <p id="ty-le-goi-y" className={`mt-1 ${kiemTra.hopLe ? 'text-muted' : 'text-danger'}`}>
            {kiemTra.hopLe ? (trung ? 'Tỷ lệ mới đang trùng tỷ lệ hiện tại.' : 'Từ 5% đến 20%, số nguyên.') : kiemTra.loi}
          </p>
        </div>
        {moi && (
          <p className="rounded-lg bg-canvas p-3">
            Ví dụ vé {dinhDangTien(VE_MAU)}: khách trả <s className="text-muted">{dinhDangTien(cu.thucTra)}</s> → <b>{dinhDangTien(moi.thucTra)}</b>
          </p>
        )}
        {loi && <InlineError>{loi}</InlineError>}
      </div>
    </ConfirmDialog>
  );
}

/* ---------- Tab 2: lịch sử ---------- */
function LichSu({ dsLoaiThe }) {
  const [loc, setLoc] = useState({ maLoaiThe: '', tuNgay: '', denNgay: ngayISO() });
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setDs(null); setLoi(null);
    if (loc.tuNgay && loc.denNgay && loc.tuNgay > loc.denNgay) {
      setLoi('“Từ ngày” phải trước hoặc bằng “Đến ngày”.');
      setDs([]);
      return () => ctrl.abort();
    }
    layLichSuTyLeGiam(loc, ctrl.signal).then(setDs)
      .catch(error => { if (!ctrl.signal.aborted) { setLoi(error.message); setDs([]); } });
    return () => ctrl.abort();
  }, [loc]);

  const doi = (truong, giaTri) => setLoc(hienTai => ({ ...hienTai, [truong]: giaTri }));
  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold">Loại thẻ
          <select value={loc.maLoaiThe} onChange={event => doi('maLoaiThe', event.target.value)} className="mt-1 block min-h-11 rounded-lg border border-line px-3">
            <option value="">Tất cả</option>
            {dsLoaiThe?.map(lt => <option key={lt.maLoaiThe} value={lt.maLoaiThe}>{lt.tenLoaiThe}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Từ ngày
          <input type="date" value={loc.tuNgay} max={loc.denNgay || undefined} onChange={event => doi('tuNgay', event.target.value)} className="mt-1 block min-h-11 rounded-lg border border-line px-3" />
        </label>
        <label className="text-sm font-semibold">Đến ngày
          <input type="date" value={loc.denNgay} min={loc.tuNgay || undefined} onChange={event => doi('denNgay', event.target.value)} className="mt-1 block min-h-11 rounded-lg border border-line px-3" />
        </label>
      </div>
      {loi && <InlineError className="mt-3">{loi}</InlineError>}
      {!ds && <p role="status" className="mt-3 text-sm text-muted">Đang tải…</p>}
      {ds && !ds.length && !loi && <p className="mt-3 text-sm text-muted">Chưa có lần cập nhật nào trong khoảng này.</p>}
      {ds && ds.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="py-2 font-semibold">Thời gian</th><th className="py-2 font-semibold">Loại thẻ</th>
                <th className="py-2 font-semibold">Thay đổi</th><th className="py-2 font-semibold">Người cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ds.map(ls => {
                const ss = soSanhTyLe(ls.tyLeGiamCu, ls.tyLeGiamMoi);
                return (
                  <tr key={ls.maLichSu}>
                    <td className="py-2.5 tabular-nums">{ngayGio(ls.thoiGianCapNhat)}</td>
                    <td className="py-2.5 font-semibold">{ls.tenLoaiThe}</td>
                    <td className="py-2.5">
                      <s className="text-muted">{dinhDangPhanTram(ls.tyLeGiamCu)}</s>
                      <span aria-hidden="true" className="mx-1.5 text-muted">→</span>
                      <b>{dinhDangPhanTram(ls.tyLeGiamMoi)}</b>
                      <span className={`ml-2 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${ss.huong === 'tang' ? 'bg-emerald-50 text-emerald-800' : 'bg-danger-soft text-danger'}`}>
                        <Icon name={ss.huong === 'tang' ? 'arrowUp' : 'arrowDown'} className="h-3 w-3" />
                        {ss.huong === 'tang' ? 'Tăng' : 'Giảm'} {Math.abs(ss.chenh)}%
                      </span>
                    </td>
                    <td className="py-2.5">{ls.tenNguoiCapNhat} <span className="text-xs text-muted">{ls.chucVu ?? ls.loaiNV}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function UuDai({ docBanNhap }) {
  const [tab, setTab] = useState('ty-le');
  const [dsLoaiThe, setDsLoaiThe] = useState(null);
  const [loi, setLoi] = useState(null);
  const [tai, setTai] = useState(0);
  const [dangSua, setDangSua] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const dongThongBao = useCallback(() => setThongBao(null), []);

  useEffect(() => {
    const ctrl = new AbortController();
    layLoaiTheQuanLy(ctrl.signal).then(ds => {
      setDsLoaiThe(ds); setLoi(null);
      // Form đang mở: cập nhật tỷ lệ hiện hành mới nhất (vd. quản lý khác vừa đổi) để lần lưu sau so khớp đúng.
      setDangSua(hienTai => hienTai && (ds.find(lt => lt.maLoaiThe === hienTai.maLoaiThe) ?? null));
    })
      .catch(error => { if (!ctrl.signal.aborted) setLoi(error.message); });
    return () => ctrl.abort();
  }, [tai]);

  useUnsavedChanges(docBanNhap, {
    hasDraft: Boolean(dangSua), busy: false,
    title: 'Đang cập nhật tỷ lệ giảm', summary: dangSua ? `${dangSua.tenLoaiThe}: chưa lưu tỷ lệ mới.` : '',
    description: 'Rời trang ưu đãi?', cancelLabel: 'Ở lại',
  });

  return (
    <div className="pt-3">
      <h2 className="text-2xl font-bold tracking-tight">Ưu đãi theo loại thẻ</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Tỷ lệ giảm áp dụng khi nhân viên bán vé lập phiếu cho khách có thẻ còn hiệu lực. Mỗi lần thay đổi được lưu lịch sử.</p>
      <div role="tablist" aria-label="Ưu đãi" className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {TAB.map(([ma, nhan]) => (
          <button key={ma} type="button" role="tab" aria-selected={tab === ma} onClick={() => setTab(ma)}
            className={`-mb-px min-h-11 border-b-2 px-4 text-sm font-semibold ${tab === ma ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}>{nhan}</button>
        ))}
      </div>
      <section className={`${khung} p-4`} role="tabpanel">
        {tab === 'ty-le' && <BangTyLe dsLoaiThe={dsLoaiThe} loi={loi} onSua={setDangSua} />}
        {tab === 'lich-su' && <LichSu key={tai} dsLoaiThe={dsLoaiThe} />}
      </section>
      {dangSua && (
        <FormCapNhat key={dangSua.maLoaiThe} loaiThe={dangSua} onDong={() => setDangSua(null)}
          onXong={thongDiep => { setDangSua(null); setThongBao(thongDiep); setTai(n => n + 1); }}
          onDaDoi={() => setTai(n => n + 1)} />
      )}
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
  );
}

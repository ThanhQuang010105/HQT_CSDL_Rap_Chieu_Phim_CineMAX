import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import { guiDonNghiPhep, layDonNghiPhep } from '../../api/quay';
import { NhanTrangThai } from './PhieuVe';
import { khung, nutPhu, nutVang } from './kieu';
import { ngayGio, ngayThang } from './banVe';
import {
  LY_DO_TOI_DA, SO_NGAY_NGHI_TOI_DA, kiemTraDonNghi, ngayKetThucMuonNhat, ngayNghiMuonNhat, ngayNghiSomNhat, soNgayNghi,
} from './nghiPhep.js';

const SO_DON_TOI_DA = 50; // khớp TOP (50) của quay.sp_LayDonNghiPhepCuaToi

const FORM_TRONG = { ngayBatDau: '', ngayKetThuc: '', lyDo: '' };
const o = 'mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm';

function LoiTruong({ id, loi }) {
  return loi ? <p id={id} role="alert" className="mt-1 text-xs text-danger">{loi}</p> : null;
}

function KhoangNghi({ don }) {
  const soNgay = soNgayNghi(String(don.ngayBatDau).slice(0, 10), String(don.ngayKetThuc).slice(0, 10));
  return (
    <>
      {ngayThang(don.ngayBatDau)}{don.ngayKetThuc !== don.ngayBatDau && ` – ${ngayThang(don.ngayKetThuc)}`}
      {soNgay && <span className="font-normal text-muted"> · {soNgay} ngày</span>}
    </>
  );
}

export default function XinNghiPhep({ docBanNhap }) {
  const [form, setForm] = useState(FORM_TRONG);
  const [daBam, setDaBam] = useState(false); // chỉ hiện lỗi từng trường sau lần gửi đầu tiên
  const [dangGui, setDangGui] = useState(false);
  const dangGuiRef = useRef(false);
  const [loi, setLoi] = useState(null);
  const [daGui, setDaGui] = useState(null); // { maDonNghiPhep, soCaTrongKy }
  const [thongBao, setThongBao] = useState(null);
  const dongThongBao = useCallback(() => setThongBao(null), []);
  const [dsDon, setDsDon] = useState(null);
  const [loiDs, setLoiDs] = useState(null);
  const [taiDs, setTaiDs] = useState(0);

  const homNay = new Date();
  const kiemTra = kiemTraDonNghi(form, homNay);
  const soNgay = soNgayNghi(form.ngayBatDau, form.ngayKetThuc);
  const coNhap = form.ngayBatDau !== '' || form.ngayKetThuc !== '' || form.lyDo.trim() !== '';

  useUnsavedChanges(docBanNhap, {
    hasDraft: coNhap && !daGui,
    busy: dangGui,
    title: 'Đơn xin nghỉ chưa gửi',
    summary: 'Đơn đang soạn sẽ mất nếu rời màn hình.',
    description: 'Rời màn hình xin nghỉ phép?',
    cancelLabel: 'Ở lại',
  });

  useEffect(() => {
    const ctrl = new AbortController();
    layDonNghiPhep(ctrl.signal)
      .then(ds => { setDsDon(ds); setLoiDs(null); })
      .catch(error => { if (!ctrl.signal.aborted) { setLoiDs(error.message); setDsDon(hienTai => hienTai ?? []); } });
    return () => ctrl.abort();
  }, [taiDs]);

  function doi(truong, giaTri) {
    setForm(hienTai => {
      const moi = { ...hienTai, [truong]: giaTri };
      // Nghỉ một ngày là trường hợp thường gặp nhất: điền sẵn ngày cuối, và kéo ngày cuối theo khi ngày đầu vượt qua nó.
      if (truong === 'ngayBatDau' && (!hienTai.ngayKetThuc || hienTai.ngayKetThuc < giaTri)) moi.ngayKetThuc = giaTri;
      return moi;
    });
    setLoi(null); setDaGui(null);
  }

  async function gui(event) {
    event.preventDefault();
    if (dangGuiRef.current) return;
    setDaBam(true);
    if (!kiemTra.hopLe) return;
    dangGuiRef.current = true;
    setDangGui(true); setLoi(null);
    try {
      const kq = await guiDonNghiPhep(form);
      setDaGui({ maDonNghiPhep: kq.maDonNghiPhep, soCaTrongKy: Number(kq.soCaTrongKy) || 0 });
      setThongBao(`Đã gửi đơn nghỉ phép #${kq.maDonNghiPhep}. Đơn đang chờ quản lý duyệt.`);
      setForm(FORM_TRONG); setDaBam(false);
      setTaiDs(n => n + 1);
    } catch (error) {
      setLoi(`${error.message}${error.chiTiet ? ` (${error.chiTiet})` : ''}`);
      if (error.maKetQua === 'TRUNG_DON_NGHI_PHEP') setTaiDs(n => n + 1);
    } finally {
      dangGuiRef.current = false;
      setDangGui(false);
    }
  }

  const loiTruong = daBam ? kiemTra.loi : {};
  const conCho = dsDon?.filter(d => d.trangThaiDuyet === 'Chờ duyệt').length ?? 0;

  return (
    <div className="quay-vung pt-3">
      <div className="mb-4">
        <h2 className="text-2xl font-semibold tracking-tight">Xin nghỉ phép</h2>
        <p className="mt-1 text-sm text-muted">Gửi đơn cho quản lý rạp duyệt. Chỉ xin nghỉ từ ngày mai trở đi; kết quả hiện ở danh sách bên cạnh.</p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <section className={`${khung} p-4`} aria-labelledby="gui-don">
          <h3 id="gui-don" className="text-base font-semibold tracking-tight">Đơn nghỉ mới</h3>
          <form className="mt-3 space-y-3" onSubmit={gui} noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="font-semibold">Từ ngày *</span>
                <input type="date" className={o} value={form.ngayBatDau} min={ngayNghiSomNhat(homNay)} max={ngayNghiMuonNhat(homNay)}
                  disabled={dangGui} aria-invalid={Boolean(loiTruong.ngayBatDau)} aria-describedby={loiTruong.ngayBatDau ? 'loi-tu-ngay' : undefined}
                  onChange={event => doi('ngayBatDau', event.target.value)} />
                <LoiTruong id="loi-tu-ngay" loi={loiTruong.ngayBatDau} />
              </label>
              <label className="text-sm">
                <span className="font-semibold">Đến ngày *</span>
                <input type="date" className={o} value={form.ngayKetThuc} min={form.ngayBatDau || ngayNghiSomNhat(homNay)} max={ngayKetThucMuonNhat(form.ngayBatDau, homNay)}
                  disabled={dangGui} aria-invalid={Boolean(loiTruong.ngayKetThuc)} aria-describedby={loiTruong.ngayKetThuc ? 'loi-den-ngay' : undefined}
                  onChange={event => doi('ngayKetThuc', event.target.value)} />
                <LoiTruong id="loi-den-ngay" loi={loiTruong.ngayKetThuc} />
              </label>
            </div>
            {soNgay && !kiemTra.loi.ngayKetThuc && <p className="text-sm text-muted">Nghỉ <b className="text-ink">{soNgay} ngày</b> (tối đa {SO_NGAY_NGHI_TOI_DA} ngày mỗi đơn).</p>}

            <label className="block text-sm">
              <span className="flex justify-between gap-2">
                <span className="font-semibold">Lý do <span className="font-normal text-muted">(không bắt buộc)</span></span>
                <span className={`text-xs tabular-nums ${form.lyDo.trim().length > LY_DO_TOI_DA ? 'text-danger' : 'text-muted'}`}>{form.lyDo.trim().length}/{LY_DO_TOI_DA}</span>
              </span>
              <textarea rows={4} className={`${o} min-h-24 py-2`} value={form.lyDo} disabled={dangGui} placeholder="Ví dụ: việc gia đình, khám bệnh…"
                aria-invalid={Boolean(loiTruong.lyDo)} aria-describedby={loiTruong.lyDo ? 'loi-ly-do' : undefined}
                onChange={event => doi('lyDo', event.target.value)} />
              <LoiTruong id="loi-ly-do" loi={loiTruong.lyDo} />
            </label>

            {loi && <InlineError>{loi}</InlineError>}
            {daGui && (
              <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                <p className="font-semibold">Đã gửi đơn #{daGui.maDonNghiPhep}, đang chờ quản lý duyệt.</p>
                {daGui.soCaTrongKy > 0 && (
                  <p className="mt-1 text-amber-900">Bạn còn {daGui.soCaTrongKy} ca được phân trong kỳ nghỉ. Quản lý cần điều chỉnh lịch ca trước khi duyệt đơn.</p>
                )}
              </div>
            )}

            <button type="submit" className={`${nutVang} w-full`} disabled={dangGui}>
              <Icon name={dangGui ? 'refresh' : 'check'} className={`h-4 w-4 ${dangGui ? 'motion-safe:animate-spin' : ''}`} />
              {dangGui ? 'Đang gửi…' : 'Gửi đơn xin nghỉ'}
            </button>
          </form>
        </section>

        <section className={`${khung} p-4`} aria-labelledby="don-cua-toi">
          <div className="flex items-center justify-between gap-2">
            <h3 id="don-cua-toi" className="text-base font-semibold tracking-tight">
              Đơn của tôi {dsDon && <span className="font-normal text-muted">({dsDon.length >= SO_DON_TOI_DA ? `${SO_DON_TOI_DA}+` : dsDon.length}{conCho > 0 && ` · ${conCho} chờ duyệt`})</span>}
            </h3>
            <button type="button" className={`${nutPhu} min-h-9 px-2`} aria-label="Tải lại danh sách đơn" onClick={() => setTaiDs(n => n + 1)}>
              <Icon name="refresh" />
            </button>
          </div>
          {loiDs && <InlineError className="mt-3">{loiDs}</InlineError>}
          {!dsDon && !loiDs && <p className="mt-3 text-sm text-muted" role="status">Đang tải đơn…</p>}
          {dsDon && !dsDon.length && !loiDs && <p className="mt-3 text-sm text-muted">Bạn chưa gửi đơn nghỉ phép nào.</p>}
          {dsDon?.length > 0 && (
            <ul className="mt-3 divide-y divide-line" aria-label="Đơn nghỉ phép của tôi">
              {dsDon.map(don => (
                <li key={don.maDonNghiPhep} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold"><KhoangNghi don={don} /></p>
                    <NhanTrangThai>{don.trangThaiDuyet}</NhanTrangThai>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">Đơn #{don.maDonNghiPhep}</p>
                  {don.lyDo && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{don.lyDo}</p>}
                  {don.ngayDuyet && (
                    <p className="mt-1 text-xs text-muted">
                      {don.trangThaiDuyet === 'Từ chối' ? 'Từ chối' : 'Duyệt'} bởi {don.tenNguoiDuyet ?? 'quản lý'} · {ngayGio(don.ngayDuyet)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {dsDon?.length >= SO_DON_TOI_DA && (
            <p className="mt-3 text-xs text-muted">Chỉ hiển thị tối đa {SO_DON_TOI_DA} đơn, ưu tiên đơn đang chờ duyệt rồi đến đơn mới nhất.</p>
          )}
        </section>
      </div>

      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
  );
}

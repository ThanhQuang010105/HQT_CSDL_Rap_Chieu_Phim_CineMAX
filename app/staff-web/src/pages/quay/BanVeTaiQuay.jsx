import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DemNguoc, { useDongHo } from './DongHo';
import Icon from '../../components/Icon';
import Dialog, { dialogPrimary, dialogSecondary } from '../../components/ui/Dialog';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import {
  capThe, themMonKem, dangKyThanhVien, lapPhieu, layDanhMucMon, layHoSoKhachHang, layLoaiThe, laySoDoGhe, laySuatChieu, timKhachHang,
} from '../../api/quay';
import { chuanHoaDanhMuc, soLuongCoTheThem, tinhTonConLai } from '../dich-vu/danhMuc';
import AnhMon from '../dich-vu/AnhMon';
import SoDoGhe, { ChuThichGhe } from './SoDoGhe';
import { khung as the, nutChinh, nutPhu, nutVang } from './kieu';
import {
  KHOA_PHIEU_CHUYEN_THANH_TOAN, SO_GHE_TOI_DA, baoGiaVe, cacNgayBan, danhSachMonGui,
  dinhDangPhanTram, dinhDangTien, gioPhut, theDungDuoc, kiemTraDangKy, laThanhVienHoatDong, maHoaDon, maPhieuDat,
  ngayISO, ngayThang, theCoLoiNhat, tongTienMon, tyLeTheoLoai,
} from './banVe';

/* ---------------- Bước 1a: chọn ngày, phim, suất ---------------- */
function HanGiuGhe({ hetHan }) {
  const bayGio = useDongHo();
  return <DemNguoc hetHan={hetHan} bayGio={bayGio} />;
}

function ChonSuat({ ngay, setNgay, dsSuat, dangTai, loi, maSuat, onChon, onTaiLai }) {
  const ngayBan = useMemo(() => cacNgayBan(), []);
  const conBan = (dsSuat ?? []).filter(s => s.conBan);
  const daDong = (dsSuat ?? []).filter(s => !s.conBan);
  return (
    <section className={`${the} p-4`} aria-labelledby="chon-suat">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="chon-suat" className="text-base font-semibold tracking-tight">1. Chọn suất chiếu</h2>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Ngày chiếu" className="quay-tab">
            {ngayBan.map(n => (
              <button key={n.giaTri} type="button" role="tab" aria-selected={n.giaTri === ngay} onClick={() => setNgay(n.giaTri)}
                className={`min-h-9 px-3 text-sm font-semibold ${n.giaTri === ngay ? '' : 'text-muted hover:text-ink'}`}>
                {n.nhan}
              </button>
            ))}
          </div>
          <button type="button" className={`${nutPhu} min-h-9 px-2`} onClick={onTaiLai} aria-label="Tải lại suất chiếu">
            <Icon name="refresh" />
          </button>
        </div>
      </div>
      {loi && <InlineError className="mt-3">{loi}</InlineError>}
      {dangTai && !dsSuat && <p className="mt-4 text-sm text-muted" role="status">Đang tải suất chiếu…</p>}
      {dsSuat && !conBan.length && <p className="mt-2 text-sm text-muted">Ngày này đã hết suất còn bán. Hãy chọn ngày khác.</p>}
      <select aria-label="Suất chiếu" className="mt-2 w-full rounded-lg border border-line bg-white p-2 text-sm"
        value={maSuat ?? ''} disabled={!dsSuat?.length || dangTai}
        onChange={e => { const s = conBan.find(item => item.maSuatChieu === Number(e.target.value)); if (s) onChon(s); }}>
        <option value="" disabled>Chọn phim, giờ chiếu và phòng</option>
        {[['Còn bán', conBan], ['Đã đóng bán', daDong]].map(([nhan, ds]) => ds.length > 0 && (
          <optgroup key={nhan} label={nhan}>
            {ds.map(s => <option key={s.maSuatChieu} value={s.maSuatChieu} disabled={!s.conBan}
              className={s.conBan ? 'text-emerald-800' : 'text-gray-500'}>
              {nhan} · {gioPhut(s.thoiGianBatDau)} · {s.tenPhim} · {s.tenPhong} · {s.loaiPhong}{s.conBan ? ` · ${s.soGheTrong} ghế trống` : ''}
            </option>)}
          </optgroup>
        ))}
      </select>
    </section>
  );
}

/* ---------------- Bước 3: thành viên của lượt mua ---------------- */
function ThanhVienLuotMua({ khach, onBo, onTim, onDangKy, onCapThe, khoa, coGhe }) {
  return (
    <section className={`${the} p-4`} aria-labelledby="thanh-vien">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="thanh-vien" className="text-base font-semibold tracking-tight">3. Thành viên của lượt mua <span className="font-normal text-muted">(bỏ qua nếu khách lẻ)</span></h2>
        {!khach && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${nutPhu} min-h-9`} onClick={onTim} disabled={khoa}>
              <Icon name="search" />Tìm thành viên
            </button>
            <button type="button" className={`${nutPhu} min-h-9`} onClick={onDangKy} disabled={khoa}>
              <Icon name="plus" />Đăng ký thành viên
            </button>
          </div>
        )}
      </div>
      {!khach ? (
        <p className="mt-2 text-sm text-muted">
          {coGhe ? 'Hỏi khách đã là thành viên chưa. Khách lẻ có thể bỏ qua bước này.' : 'Chọn ghế trước, rồi hỏi khách đã là thành viên chưa.'}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-lg bg-canvas p-3 text-sm">
          <div className="min-w-0">
            <p className="font-semibold">
              {khach.khachHang.hoTen}
              {khach.khachHang.laThanhVien && <span className="ml-2 rounded bg-brand/10 px-1.5 py-0.5 text-xs font-bold text-brand">Thành viên</span>}
            </p>
            <p className="text-muted">{[khach.khachHang.dienThoai, khach.khachHang.email].filter(Boolean).join(' · ')}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Thẻ trong hồ sơ">
              {khach.the.map(t => (
                <li key={t.maThe} className={`rounded-md border px-2 py-1 text-xs ${t.conHieuLuc ? 'border-emerald-200 bg-white text-emerald-800' : 'border-line bg-white text-muted'}`}>
                  {t.tenLoaiThe} {t.conHieuLuc ? `−${dinhDangPhanTram(t.tyLeGiam)}` : `· ${t.trangThai}`}
                  <span className="text-muted"> · {t.tenLoaiThe === 'Thành viên' && t.ngayKetThuc?.startsWith('9999-12-31')
                    ? 'Không thời hạn'
                    : `${ngayThang(t.ngayBatDau)}–${ngayThang(t.ngayKetThuc)}`}</span>
                </li>
              ))}
              {!khach.the.length && <li className="text-xs text-muted">Chưa có thẻ ưu đãi.</li>}
            </ul>
            <button type="button" className={`${nutPhu} mt-3 min-h-9`} disabled={khoa} onClick={onCapThe}>
              <Icon name="plus" />Thêm thẻ Học sinh / Sinh viên
            </button>
          </div>
          <button type="button" className="text-sm font-semibold text-brand hover:underline disabled:text-muted" disabled={khoa} onClick={onBo}>
            Bỏ thành viên (khách lẻ)
          </button>
        </div>
      )}
    </section>
  );
}

function TimThanhVien({ onDong, onChon }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [ketQua, setKetQua] = useState(null);
  const [dangTim, setDangTim] = useState(false);
  const [dangChon, setDangChon] = useState(null);
  const [loi, setLoi] = useState(null);

  async function tim(event) {
    event.preventDefault();
    if (tuKhoa.trim().length < 2) { setLoi('Nhập ít nhất 2 ký tự: số điện thoại, email hoặc họ tên.'); return; }
    setDangTim(true); setLoi(null);
    try {
      setKetQua(await timKhachHang(tuKhoa.trim()));
    } catch (error) {
      setKetQua(null); setLoi(error.message);
    } finally {
      setDangTim(false);
    }
  }

  async function chon(ma) {
    setDangChon(ma); setLoi(null);
    try {
      await onChon(await layHoSoKhachHang(ma));
    } catch (error) {
      setLoi(error.message);
    } finally {
      setDangChon(null);
    }
  }

  return (
    <Dialog open title="Tìm thành viên" onDismiss={onDong} busy={dangChon !== null}
      footer={<button type="button" className={dialogSecondary} onClick={onDong} disabled={dangChon !== null}>Đóng</button>}>
      <form className="mt-3 flex gap-2" onSubmit={tim}>
        <label className="sr-only" htmlFor="tu-khoa-tv">Số điện thoại, email hoặc họ tên</label>
        <input id="tu-khoa-tv" data-dialog-focus value={tuKhoa} maxLength={100} placeholder="SĐT, email hoặc họ tên"
          onChange={event => { setTuKhoa(event.target.value); setLoi(null); }}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line px-3 text-sm focus:outline focus:outline-2 focus:outline-brand" />
        <button type="submit" className={nutPhu} disabled={dangTim}><Icon name="search" />{dangTim ? 'Đang tìm…' : 'Tìm'}</button>
      </form>
      {loi && <p role="alert" className="mt-2 text-sm text-danger">{loi}</p>}
      {ketQua && !ketQua.length && <p className="mt-3 text-sm text-muted">Không có hồ sơ phù hợp. Có thể đăng ký thành viên mới.</p>}
      {ketQua?.length > 0 && (
        <ul className="mt-3 max-h-80 divide-y divide-line overflow-auto rounded-lg border border-line text-sm">
          {ketQua.map(k => {
            const khoa = k.trangThaiTaiKhoan !== 'Hoạt động';
            return (
              <li key={k.maKhachHang} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {k.hoTen}
                    {k.laThanhVien && <span className="ml-2 rounded bg-brand/10 px-1.5 py-0.5 text-xs font-bold text-brand">Thành viên</span>}
                  </p>
                  <p className="text-xs text-muted">{[k.dienThoai, k.email].filter(Boolean).join(' · ')}{khoa && ' · Tài khoản bị khóa'}</p>
                </div>
                <button type="button" className={`${nutPhu} min-h-9`} disabled={khoa || dangChon !== null} onClick={() => chon(k.maKhachHang)}>
                  {dangChon === k.maKhachHang ? 'Đang chọn…' : 'Chọn'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}

function LoiTruong({ loi }) {
  return loi ? <p className="mt-1 text-xs text-danger">{loi}</p> : null;
}

const FORM_DANG_KY = { hoTen: '', dienThoai: '', email: '', ngaySinh: '', gioiTinh: '' };

function DangKyThanhVien({ onDong, onXong }) {
  const [form, setForm] = useState(FORM_DANG_KY);
  const [loiTruong, setLoiTruong] = useState({});
  const [loi, setLoi] = useState(null);
  const [trung, setTrung] = useState(null); // { maKetQua, maKhachHang, hoTenDaCo }
  const [dangGui, setDangGui] = useState(false);

  function doi(truong, giaTri) {
    setForm(f => ({ ...f, [truong]: giaTri }));
    setLoiTruong(l => ({ ...l, [truong]: undefined }));
    setLoi(null); setTrung(null);
  }

  async function gui(maKhachHangDaCo = null) {
    const kiemTra = kiemTraDangKy(form);
    setLoiTruong(kiemTra.loi);
    if (!kiemTra.hopLe) return;
    setDangGui(true); setLoi(null);
    try {
      const kq = await dangKyThanhVien({ ...form, hoTen: form.hoTen.trim(), email: form.email.trim(), maKhachHangDaCo });
      await onXong({ khachHang: kq.khachHang, the: kq.the }, kq.ketQua);
    } catch (error) {
      if (['KHACH_DA_CO_HO_SO', 'DA_LA_THANH_VIEN'].includes(error.maKetQua) && error.duLieu?.maKhachHang) {
        setTrung({ maKetQua: error.maKetQua, maKhachHang: error.duLieu.maKhachHang, hoTenDaCo: error.duLieu.hoTenDaCo });
      } else {
        setLoi(error.message);
      }
    } finally {
      setDangGui(false);
    }
  }

  async function chonHoSoCo() {
    setDangGui(true); setLoi(null);
    try {
      await onXong(await layHoSoKhachHang(trung.maKhachHang), null);
    } catch (error) {
      setLoi(error.message);
    } finally {
      setDangGui(false);
    }
  }

  const o = 'min-h-11 w-full rounded-lg border border-line px-3 text-sm focus:outline focus:outline-2 focus:outline-brand';
  return (
    <Dialog open title="Đăng ký thành viên" onDismiss={onDong} busy={dangGui}
      description="Kiểm tra trùng theo số điện thoại, email. Lưu xong hệ thống gắn thành viên vào lượt mua, ghế đang chọn giữ nguyên."
      footer={
        <>
          <button type="button" className={dialogSecondary} onClick={onDong} disabled={dangGui}>Hủy</button>
          <button type="button" className={dialogPrimary} onClick={() => gui()} disabled={dangGui || Boolean(trung)}>
            {dangGui ? 'Đang lưu…' : 'Lưu và gắn vào lượt mua'}
          </button>
        </>
      }>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); gui(); }} noValidate>
        <label className="text-sm sm:col-span-2">
          <span className="font-semibold">Họ tên *</span>
          <input data-dialog-focus className={`${o} mt-1`} maxLength={100} value={form.hoTen} onChange={e => doi('hoTen', e.target.value)}
            aria-invalid={Boolean(loiTruong.hoTen)} autoComplete="off" />
          <LoiTruong loi={loiTruong.hoTen} />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Số điện thoại *</span>
          <input className={`${o} mt-1`} inputMode="tel" maxLength={10} value={form.dienThoai}
            onChange={e => doi('dienThoai', e.target.value.replace(/\D/g, ''))} aria-invalid={Boolean(loiTruong.dienThoai)} autoComplete="off" />
          <LoiTruong loi={loiTruong.dienThoai} />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Email</span>
          <input className={`${o} mt-1`} type="email" maxLength={100} value={form.email} onChange={e => doi('email', e.target.value)}
            aria-invalid={Boolean(loiTruong.email)} autoComplete="off" />
          <LoiTruong loi={loiTruong.email} />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Ngày sinh</span>
          <input className={`${o} mt-1`} type="date" value={form.ngaySinh} max={ngayISO()} onChange={e => doi('ngaySinh', e.target.value)}
            aria-invalid={Boolean(loiTruong.ngaySinh)} />
          <LoiTruong loi={loiTruong.ngaySinh} />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Giới tính</span>
          <select className={`${o} mt-1 bg-white`} value={form.gioiTinh} onChange={e => doi('gioiTinh', e.target.value)}>
            <option value="">Không ghi</option><option>Nam</option><option>Nữ</option><option>Khác</option>
          </select>
        </label>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
      {trung && (
        <div role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p>
            Số điện thoại đã có hồ sơ <b>{trung.hoTenDaCo}</b>
            {trung.maKetQua === 'DA_LA_THANH_VIEN' ? ' và đã là thành viên.' : ' nhưng chưa là thành viên.'} Hỏi lại khách trước khi chọn.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={`${nutPhu} min-h-9`} disabled={dangGui} onClick={chonHoSoCo}>Chọn hồ sơ này</button>
            {trung.maKetQua === 'KHACH_DA_CO_HO_SO' && (
              <button type="button" className={`${nutChinh} min-h-9`} disabled={dangGui} onClick={() => gui(trung.maKhachHang)}>
                Đăng ký thành viên cho hồ sơ này
              </button>
            )}
          </div>
        </div>
      )}
      {loi && <InlineError className="mt-3">{loi}</InlineError>}
    </Dialog>
  );
}

// Cấp thẻ mới hoặc cập nhật hạn thẻ Học sinh / Sinh viên cho thành viên đang chọn.
function CapTheUuDai({ khach, onDong, onXong }) {
  const [tenLoaiThe, setTenLoaiThe] = useState('Sinh viên');
  const [ngayKetThuc, setNgayKetThuc] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState(null);

  async function gui(event) {
    event?.preventDefault();
    if (!ngayKetThuc || ngayKetThuc < ngayISO()) { setLoi('Nhập hạn ghi trên thẻ (từ hôm nay trở đi).'); return; }
    setDangGui(true); setLoi(null);
    try {
      const kq = await capThe(khach.khachHang.maKhachHang, { tenLoaiThe, ngayKetThuc });
      onXong({ khachHang: kq.khachHang, the: kq.the }, `Đã lưu thẻ ${tenLoaiThe}, hạn đến ${ngayThang(ngayKetThuc)}.`);
    } catch (error) {
      setLoi(error.message);
      setDangGui(false);
    }
  }

  const o = 'mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm focus:outline focus:outline-2 focus:outline-brand';
  return (
    <Dialog open title="Thẻ Học sinh / Sinh viên" onDismiss={onDong} busy={dangGui}
      description={`Xem thẻ thật của ${khach.khachHang.hoTen} trước khi lưu. Khách đã có loại thẻ này thì hạn mới sẽ thay hạn cũ.`}
      footer={
        <>
          <button type="button" className={dialogSecondary} onClick={onDong} disabled={dangGui}>Hủy</button>
          <button type="button" className={dialogPrimary} onClick={() => gui()} disabled={dangGui}>{dangGui ? 'Đang lưu…' : 'Lưu thẻ'}</button>
        </>
      }>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={gui} noValidate>
        <label className="text-sm">
          <span className="font-semibold">Loại thẻ</span>
          <select data-dialog-focus className={o} value={tenLoaiThe} onChange={e => setTenLoaiThe(e.target.value)}>
            <option>Sinh viên</option><option>Học sinh</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Hạn ghi trên thẻ *</span>
          <input type="date" className={o} min={ngayISO()} value={ngayKetThuc} onChange={e => { setNgayKetThuc(e.target.value); setLoi(null); }} />
        </label>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
      {loi && <InlineError className="mt-3">{loi}</InlineError>}
    </Dialog>
  );
}

/* ---------------- Bước 4: ưu đãi cho phiếu ---------------- */
function BaoGia({ baoGia, gio, tienMon, khach, children }) {
  const mon = Object.values(gio);
  const tongSoMon = mon.reduce((n, { soLuong }) => n + soLuong, 0);
  return (
    <section className={`${the} quay-bao-gia`} aria-labelledby="bao-gia">
      <div className="quay-bao-gia-than">
        <h2 id="bao-gia" className="text-base font-semibold tracking-tight">Báo giá</h2>
        <p className="mt-0.5 text-xs text-muted">{khach ? `Thành viên: ${khach.khachHang.hoTen}` : 'Khách lẻ'}</p>
        {!baoGia.dong.length ? <p className="mt-2 text-sm text-muted">Chưa chọn ghế.</p> : (
          <>
            <table className="mt-2 w-full text-sm">
              <caption className="sr-only">Giá từng vé</caption>
              <thead className="text-xs text-muted">
                <tr><th className="py-1 text-left font-normal">Ghế</th><th className="text-right font-normal">Giá gốc</th><th className="text-right font-normal">Ưu đãi</th><th className="text-right font-normal">Thực trả</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {baoGia.dong.map(({ ghe, gia, giam, thucTra, uuDai }) => (
                  <tr key={ghe.maGhe}>
                    <td className="py-1.5"><b>{ghe.tenGhe}</b>{uuDai && <span className="block text-[11px] text-emerald-700">{uuDai.loai} −{dinhDangPhanTram(uuDai.tyLe)}</span>}</td>
                    <td className="text-right tabular-nums">{dinhDangTien(gia)}</td>
                    <td className="text-right tabular-nums text-emerald-700">{giam ? `−${dinhDangTien(giam)}` : '—'}</td>
                    <td className="text-right font-semibold tabular-nums">{dinhDangTien(thucTra)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {mon.length > 0 && (
              <ul className="mt-2 divide-y divide-line border-t border-line text-sm" aria-label="Bắp nước">
                {mon.map(({ muc, soLuong }) => (
                  <li key={muc.ma} className="flex justify-between gap-2 py-1.5">
                    <span>{muc.ten} × {soLuong}</span><span className="tabular-nums">{dinhDangTien(muc.gia * soLuong)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
              <p className="flex justify-between"><span>Tiền vé ({baoGia.dong.length})</span><span className="tabular-nums">{dinhDangTien(baoGia.tong.goc)}</span></p>
              {baoGia.tong.giam > 0 && (
                <p className="flex justify-between text-emerald-700"><span>Ưu đãi vé</span><span className="tabular-nums">−{dinhDangTien(baoGia.tong.giam)}</span></p>
              )}
              <p className="flex justify-between"><span>Bắp nước</span><span className="tabular-nums">{dinhDangTien(tienMon)}</span></p>
            </div>
          </>
        )}
      </div>
      <div className="quay-bao-gia-chan">
        <p className="quay-dong-dem">
          <span>Số lượng</span>
          <span className="whitespace-nowrap tabular-nums">{baoGia.dong.length} vé{tongSoMon > 0 && ` · ${tongSoMon} món`}</span>
        </p>
        <div className="quay-tong">
          <p>Tổng tiền</p>
          <output aria-label="Tổng tiền" className="tabular-nums">{dinhDangTien(baoGia.tong.thucTra + tienMon)}</output>
        </div>
        {children}
      </div>
    </section>
  );
}

/* ---------------- Bước 5: bắp nước ---------------- */
const LOC_MON = [['tat-ca', 'Tất cả'], ['mon-le', 'Món lẻ'], ['combo', 'Combo']];

function ChonMon({ danhMuc, loi, gio, setGio, khoa }) {
  const [loc, setLoc] = useState('tat-ca');
  const [tim, setTim] = useState('');
  const conLai = useMemo(() => (danhMuc ? tinhTonConLai(danhMuc.ton, Object.values(gio)) : {}), [danhMuc, gio]);
  if (loi) return <InlineError>{loi}</InlineError>;
  if (!danhMuc) return <p className="text-sm text-muted" role="status">Đang tải danh mục món…</p>;

  const tuKhoa = tim.trim().toLocaleLowerCase('vi-VN');
  const hien = danhMuc.danhMuc.filter(m => (loc === 'tat-ca' || (loc === 'combo') === Boolean(m.maCombo))
    && (!tuKhoa || m.ten.toLocaleLowerCase('vi-VN').includes(tuKhoa)));

  function doi(muc, buoc) {
    setGio(hienTai => {
      const soLuong = (hienTai[muc.ma]?.soLuong ?? 0) + buoc;
      const moi = { ...hienTai };
      if (soLuong <= 0) delete moi[muc.ma]; else moi[muc.ma] = { muc, soLuong };
      return moi;
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Lọc món" className="quay-tab">
          {LOC_MON.map(([ma, nhan]) => (
            <button key={ma} type="button" role="tab" aria-selected={loc === ma} onClick={() => setLoc(ma)}
              className={`min-h-9 px-3 text-sm font-semibold ${loc === ma ? '' : 'text-muted hover:text-ink'}`}>{nhan}</button>
          ))}
        </div>
        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">Tìm món</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input type="search" value={tim} onChange={event => setTim(event.target.value)} placeholder="Tìm món, combo…"
            className="min-h-11 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm focus:outline focus:outline-2 focus:outline-brand" />
        </label>
      </div>
      {!hien.length && <p className="mt-4 text-sm text-muted">Không có món phù hợp.</p>}
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
        {hien.map(muc => {
          const soLuong = gio[muc.ma]?.soLuong ?? 0;
          const themDuoc = soLuongCoTheThem(muc, conLai);
          return (
            <li key={muc.ma} data-chon={soLuong > 0} className={`${the} quay-mon flex gap-3 p-3`}>
              <AnhMon objectKey={muc.objectKey} maCombo={muc.maCombo} loaiSanPham={muc.loaiSanPham} className="h-16 w-16 shrink-0 rounded-md bg-canvas" nho />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-tight">{muc.ten}</p>
                {muc.thanhPhan && <p className="mt-0.5 text-xs text-muted">{muc.thanhPhan.map(t => `${t.soLuong} ${t.ten}`).join(' + ')}</p>}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="quay-gia tabular-nums">{dinhDangTien(muc.gia)}</span>
                  <div className="quay-buoc">
                    <button type="button" aria-label={`Bớt ${muc.ten}`} disabled={khoa || !soLuong} onClick={() => doi(muc, -1)}
                      className="grid h-8 w-8 place-items-center"><Icon name="minus" /></button>
                    <span className="w-6 text-center text-sm font-bold tabular-nums" aria-live="polite">{soLuong}</span>
                    <button type="button" aria-label={`Thêm ${muc.ten}`} disabled={khoa || themDuoc <= 0} onClick={() => doi(muc, 1)}
                      className="grid h-8 w-8 place-items-center"><Icon name="plus" /></button>
                  </div>
                </div>
                {themDuoc <= 0 && !soLuong && <p className="mt-1 text-xs text-danger">Hết hàng</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ghepDanhMuc({ mon, thanhPhanCombo }) {
  return chuanHoaDanhMuc(mon.map(m => ({
    ...m,
    thanhPhan: m.maCombo ? thanhPhanCombo.filter(t => t.maCombo === m.maCombo) : undefined,
  })));
}

/* ---------------- Màn hình chính ----------------
   Luồng: chọn suất + ghế -> gắn thành viên (tìm / đăng ký / bỏ qua) -> ưu đãi cho phiếu -> báo giá vé
   -> khách đồng ý thì LẬP PHIẾU: lúc này mới kiểm tra lại ghế, giữ ghế và tạo hóa đơn Chờ thanh toán (GT1)
   -> chọn bắp nước, báo lại tổng tiền -> thêm món vào cùng hóa đơn (GT2) -> chuyển thanh toán. */
export default function BanVeTaiQuay({ docBanNhap }) {
  const [ngay, setNgay] = useState(() => cacNgayBan()[0].giaTri);
  const [dsSuat, setDsSuat] = useState(null);
  const [taiSuat, setTaiSuat] = useState(0);
  const [loiSuat, setLoiSuat] = useState(null);
  const [suat, setSuat] = useState(null);
  const [soDo, setSoDo] = useState(null);
  const [loiSoDo, setLoiSoDo] = useState(null);
  const [taiSoDo, setTaiSoDo] = useState(0);
  const [chon, setChon] = useState([]); // mã ghế theo thứ tự chọn
  const [khach, setKhach] = useState(null); // hồ sơ thành viên { khachHang, the } của lượt mua
  const [maThe, setMaThe] = useState(null);
  const [dsLoaiThe, setDsLoaiThe] = useState([]);
  const [taiLoaiThe, setTaiLoaiThe] = useState(0);
  const [danhMuc, setDanhMuc] = useState(null);
  const [loiDanhMuc, setLoiDanhMuc] = useState(null);
  const [gio, setGio] = useState({});
  const [hopThoai, setHopThoai] = useState(null); // 'tim' | 'dang-ky' | 'cap-the'
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const dongThongBao = useCallback(() => setThongBao(null), []);
  const [ketThuc, setKetThuc] = useState(null); // { maHoaDon, maDatVe, thoiGianHetHan, baoGia }
  const chonRef = useRef(chon);
  useEffect(() => { chonRef.current = chon; }, [chon]);

  // Tải suất chiếu theo ngày
  useEffect(() => {
    const ctrl = new AbortController();
    setLoiSuat(null);
    laySuatChieu(ngay, ctrl.signal)
      .then(setDsSuat)
      .catch(error => { if (!ctrl.signal.aborted) { setDsSuat([]); setLoiSuat(error.message); } });
    return () => ctrl.abort();
  }, [ngay, taiSuat]);

  // Sơ đồ ghế + làm mới mỗi 15 giây (ghế người khác vừa giữ sẽ hiện ra). Chưa giữ ghế cho tới khi lập phiếu.
  const maSuat = suat?.maSuatChieu;
  useEffect(() => {
    if (!maSuat || ketThuc) return undefined;
    const ctrl = new AbortController();
    laySoDoGhe(maSuat, ctrl.signal)
      .then(kq => {
        setSoDo(kq); setLoiSoDo(null);
        const trong = new Set(kq.ghe.filter(g => g.trangThaiGhe === 0).map(g => g.maGhe));
        const biMat = chonRef.current.filter(ma => !trong.has(ma));
        if (biMat.length) {
          setChon(hienTai => hienTai.filter(ma => trong.has(ma)));
          setThongBao('Có ghế đang chọn vừa được giữ/bán ở nơi khác nên đã bỏ chọn.');
        }
      })
      .catch(error => { if (!ctrl.signal.aborted) setLoiSoDo(error.message); });
    const hen = window.setTimeout(() => setTaiSoDo(n => n + 1), 15_000);
    return () => { ctrl.abort(); window.clearTimeout(hen); };
  }, [maSuat, taiSoDo, ketThuc]);

  // Danh mục bắp nước và tỷ lệ giảm hiện hành của từng loại thẻ
  useEffect(() => {
    const ctrl = new AbortController();
    layDanhMucMon(ctrl.signal)
      .then(kq => setDanhMuc(ghepDanhMuc(kq)))
      .catch(error => { if (!ctrl.signal.aborted) setLoiDanhMuc(error.message); });
    return () => ctrl.abort();
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    layLoaiThe(ctrl.signal).then(setDsLoaiThe).catch(() => {});
    return () => ctrl.abort();
  }, [taiLoaiThe]);

  const gheTheoMa = useMemo(() => new Map((soDo?.ghe ?? []).map(g => [g.maGhe, g])), [soDo]);
  const gheChon = chon.map(ma => gheTheoMa.get(ma)).filter(Boolean);
  const boiCanh = useMemo(() => ({ khach, tyLe: tyLeTheoLoai(dsLoaiThe, khach) }), [khach, dsLoaiThe]);
  // Ưu đãi còn áp được (ghế đã bỏ chọn, đổi thành viên, thẻ hết hiệu lực thì tự rơi ra).
  const theChon = theDungDuoc(khach).find(t => t.maThe === maThe);
  const uuDai = theChon ? { loai: theChon.tenLoaiThe, tyLe: boiCanh.tyLe[theChon.tenLoaiThe] } : null;
  const baoGia = baoGiaVe(gheChon, uuDai);
  const tienMon = tongTienMon(gio);

  const datLai = useCallback(() => {
    setChon([]); setKhach(null); setMaThe(null); setGio({});
    setLoi(null); setKetThuc(null); setTaiSoDo(n => n + 1); setTaiSuat(n => n + 1);
  }, []);

  useUnsavedChanges(docBanNhap, {
    hasDraft: chon.length > 0 && !ketThuc,
    busy: dangGui,
    title: 'Lượt bán đang soạn',
    summary: `${chon.length} ghế chưa lập phiếu (chưa giữ ghế) sẽ bị bỏ chọn.`,
    description: 'Rời màn hình bán vé?',
    cancelLabel: 'Ở lại',
  });

  function chonSuat(s) {
    if (s.maSuatChieu === maSuat) return;
    setSuat(s); setSoDo(null); setChon([]); setMaThe(null); setLoi(null);
  }

  function doiGhe(ghe) {
    setChon(hienTai => (hienTai.includes(ghe.maGhe)
      ? hienTai.filter(ma => ma !== ghe.maGhe)
      : hienTai.length >= SO_GHE_TOI_DA ? hienTai : [...hienTai, ghe.maGhe]));
    setLoi(null);
  }

  function ganThanhVien(hoSo) {
    if (!laThanhVienHoatDong(hoSo)) {
      throw new Error('Tài khoản khách đang bị khóa: chỉ bán như khách lẻ, không gắn vào lượt mua.');
    }
    setKhach(hoSo);
    const tot = theCoLoiNhat(hoSo, tyLeTheoLoai(dsLoaiThe, hoSo));
    setMaThe(tot?.maThe ?? null);
    setHopThoai(null); setLoi(null);
  }

  async function sauDangKy(hoSo, ketQua) {
    ganThanhVien(hoSo);
    const the = hoSo.the.find(t => t.maThe === ketQua?.maThe);
    setThongBao(ketQua
      ? `Đã đăng ký thành viên ${hoSo.khachHang.hoTen}${the && !the.conHieuLuc ? `. Thẻ Thành viên có hiệu lực từ ${ngayThang(the.ngayBatDau)}` : ''}.`
      : `Đã chọn hồ sơ ${hoSo.khachHang.hoTen}.`);
  }

  function boThanhVien() {
    setKhach(null);
    setMaThe(null);
  }

  async function taiLaiThanhVien() {
    if (!khach) return;
    try { setKhach(await layHoSoKhachHang(khach.khachHang.maKhachHang)); } catch { /* giữ hồ sơ cũ, lỗi đã báo ở dưới */ }
  }

  // GT1: khách đồng ý giá vé -> kiểm tra lại ghế, giữ ghế, lập hóa đơn Chờ thanh toán trong một giao tác.
  async function lapPhieuNgay() {
    setDangGui(true); setLoi(null);
    try {
      const kq = await lapPhieu({
        maSuatChieu: maSuat,
        danhSachGhe: chon,
        maKhachHang: khach ? khach.khachHang.maKhachHang : null,
        maThe: theChon?.maThe ?? null,
        tyLeGiamDaBao: theChon ? boiCanh.tyLe[theChon.tenLoaiThe] : null,
      });
      // Giữ lại giá vé đã báo: ghế vừa giữ không còn "trống" nên không tính lại từ sơ đồ.
      setKetThuc({ maHoaDon: kq.maHoaDon, maDatVe: kq.maDatVe, thoiGianHetHan: kq.thoiGianHetHan, baoGia });
    } catch (error) {
      const ma = error.maKetQua;
      if (ma === 'TY_LE_GIAM_DA_DOI') {
        setTaiLoaiThe(n => n + 1); taiLaiThanhVien();
        setLoi(`${error.chiTiet ?? error.message} Giá đã được tính lại theo tỷ lệ mới: báo lại cho khách rồi bấm "Lập phiếu".`);
      } else if (ma === 'GHE_DA_CO_NGUOI') {
        setLoi(`${error.message}${error.chiTiet ? ` Ghế: ${error.chiTiet}.` : ''}`);
        setTaiSoDo(n => n + 1);
      } else if (['THE_UU_DAI_KHONG_HOP_LE', 'TAI_KHOAN_BI_KHOA', 'KHONG_TIM_THAY_KHACH_HANG'].includes(ma)) {
        setLoi(error.message); taiLaiThanhVien();
      } else {
        setLoi(error.message);
        if (['SUAT_DA_DONG_BAN', 'SUAT_DA_HUY', 'PHONG_BAO_TRI', 'GHE_BAO_TRI'].includes(ma)) {
          setTaiSoDo(n => n + 1); setTaiSuat(n => n + 1);
        }
      }
    } finally {
      setDangGui(false);
    }
  }

  function sangThanhToan() {
    sessionStorage.setItem(KHOA_PHIEU_CHUYEN_THANH_TOAN, String(ketThuc.maHoaDon));
    docBanNhap.current = null;
    datLai();
    location.hash = 'quay/thu-ngan';
  }

  async function tiepTucThanhToan() {
    const mon = danhSachMonGui(gio);
    if (!mon.length) return sangThanhToan();
    setDangGui(true);
    setLoi(null);
    try {
      await themMonKem(ketThuc.maHoaDon, mon);
      sangThanhToan();
    } catch (error) {
      setLoi(`${error.message}${error.chiTiet ? ` Thiếu: ${error.chiTiet}.` : ''}`);
    } finally {
      setDangGui(false);
    }
  }

  if (ketThuc) return (
    <section className="quay-vung space-y-4 pt-3" aria-label="Bắp nước mua kèm">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Bắp nước mua kèm</h2>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">Đã lập phiếu {maPhieuDat(ketThuc.maDatVe)} · {maHoaDon(ketThuc.maHoaDon)} · Thanh toán trước {gioPhut(ketThuc.thoiGianHetHan)} <HanGiuGhe hetHan={ketThuc.thoiGianHetHan} /></p>
      </header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <ChonMon danhMuc={danhMuc} loi={loiDanhMuc} gio={gio} setGio={setGio} khoa={dangGui} />
        </div>
        <aside className="min-w-0 lg:self-start">
          <BaoGia baoGia={ketThuc.baoGia} gio={gio} tienMon={tienMon} khach={khach}>
            {loi && <InlineError className="mt-3">{loi}</InlineError>}
            <button type="button" className={`${nutVang} w-full`} disabled={dangGui} onClick={tiepTucThanhToan}>
              {dangGui ? 'Đang thêm món…' : tienMon ? 'Thêm món và thanh toán' : 'Bỏ qua và thanh toán'}
              <Icon name="arrowRight" />
            </button>
            <p className="quay-ghi-chu">Báo lại tổng tiền cho khách (vé sau ưu đãi và bắp nước). Khách đồng ý mới bấm.</p>
          </BaoGia>
        </aside>
      </div>
    </section>
  );

  const coGhe = gheChon.length > 0;
  return (
    <div className="quay-vung pt-3">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <ChonSuat ngay={ngay} setNgay={n => { setNgay(n); setSuat(null); setSoDo(null); setChon([]); setDsSuat(null); }}
            dsSuat={dsSuat} dangTai={!dsSuat} loi={loiSuat} maSuat={maSuat} onChon={chonSuat} onTaiLai={() => setTaiSuat(n => n + 1)} />
          <section className={`${the} p-4`} aria-labelledby="chon-ghe">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="chon-ghe" className="text-base font-semibold tracking-tight">2. Chọn ghế {suat && <span className="font-normal text-muted">· {suat.tenPhim} · {gioPhut(suat.thoiGianBatDau)} · {suat.tenPhong}</span>}</h2>
              {suat && (
                <button type="button" className={`${nutPhu} min-h-9`} onClick={() => setTaiSoDo(n => n + 1)}>
                  <Icon name="refresh" />Làm mới sơ đồ
                </button>
              )}
            </div>
            {!suat && <p className="mt-3 text-sm text-muted">Chọn một suất chiếu để xem sơ đồ ghế.</p>}
            {loiSoDo && <InlineError className="mt-3">{loiSoDo}</InlineError>}
            {suat && !soDo && !loiSoDo && <p className="mt-3 text-sm text-muted" role="status">Đang tải sơ đồ ghế…</p>}
            {soDo && (
              <>
                {!soDo.suat.conBan && <InlineError className="mt-3">Suất chiếu đã đóng bán (trước giờ chiếu 15 phút).</InlineError>}
                <div className="mt-4">
                  <SoDoGhe dsGhe={soDo.ghe} chon={new Set(chon)} onChon={doiGhe} khoaThem={chon.length >= SO_GHE_TOI_DA} chiXem={!soDo.suat.conBan || dangGui} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <ChuThichGhe phuThuVip={soDo.suat.phuThuGheVIP} heSoDoi={soDo.suat.heSoGheDoi} />
                  <p className="text-xs text-muted">Giá cơ bản {dinhDangTien(soDo.suat.giaCoBan)} · tối đa {SO_GHE_TOI_DA} ghế/phiếu · đóng bán {gioPhut(soDo.suat.mocDongBan)}</p>
                </div>
              </>
            )}
          </section>

        </div>
        <aside className="min-w-0 space-y-3 lg:self-start">
          <ThanhVienLuotMua khach={khach} coGhe={coGhe} khoa={dangGui}
            onTim={() => setHopThoai('tim')} onDangKy={() => setHopThoai('dang-ky')} onCapThe={() => setHopThoai('cap-the')} onBo={boThanhVien} />
          <label className={`${the} block p-3 font-semibold`}>Ưu đãi chỉ áp dụng cho vé
            <select className="mt-2 block w-full rounded-lg border border-line p-2 text-sm" value={theChon?.maThe ?? ''} disabled={dangGui} onChange={e => setMaThe(Number(e.target.value) || null)}>
              <option value="">Không dùng thẻ</option>
              {theDungDuoc(khach).map(t => <option key={t.maThe} value={t.maThe}>{t.tenLoaiThe} · {dinhDangPhanTram(boiCanh.tyLe[t.tenLoaiThe])}</option>)}
            </select>
          </label>
          <BaoGia baoGia={baoGia} gio={gio} tienMon={tienMon} khach={khach}>
            {loi && <InlineError className="mt-3">{loi}</InlineError>}
            <button type="button" className={`${nutVang} w-full`} onClick={lapPhieuNgay}
              disabled={dangGui || !coGhe || !soDo?.suat.conBan}>
              <Icon name={dangGui ? 'refresh' : 'receipt'} className={`h-4 w-4 ${dangGui ? 'motion-safe:animate-spin' : ''}`} />
              {dangGui ? 'Đang lập phiếu…' : 'LẬP PHIẾU'}
              {!dangGui && <Icon name="arrowRight" />}
            </button>
            <p className="quay-ghi-chu">Báo tiền vé cho khách trước. Khách đồng ý mới bấm: hệ thống kiểm tra lại ghế, giữ ghế và tạo hóa đơn Chờ thanh toán (10 phút, trước giờ chiếu 15 phút). Bắp nước chọn ở bước sau.</p>
          </BaoGia>
        </aside>
      </div>

      {hopThoai === 'tim' && <TimThanhVien onDong={() => setHopThoai(null)} onChon={async hoSo => { ganThanhVien(hoSo); setThongBao(`Đã chọn thành viên ${hoSo.khachHang.hoTen}.`); }} />}
      {hopThoai === 'dang-ky' && <DangKyThanhVien onDong={() => setHopThoai(null)} onXong={sauDangKy} />}
      {hopThoai === 'cap-the' && khach && <CapTheUuDai khach={khach} onDong={() => setHopThoai(null)}
        onXong={(hoSo, thongDiep) => { ganThanhVien(hoSo); setThongBao(thongDiep); }} />}

      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
  );
}

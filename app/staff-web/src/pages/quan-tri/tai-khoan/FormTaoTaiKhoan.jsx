import React, { useState } from 'react';
import Icon from '../../../components/Icon';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import { chuVietTat, nhanTrangThai, mauTrangThai } from './giaoDienTaiKhoan';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { goiTaiKhoan } from '../../../api/taiKhoanNhanVien';
import { kieuOQuanLy } from '../../quan-ly/kho/giaoDienKho';

export default function FormTaoTaiKhoan({ nhanVien, docBanNhap, onDirty, onSaved, onReload, onCancel, notification, intro, cancelLabel, onSalary }) {
  const [ten, setTen] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [hien, setHien] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loi, setLoi] = useState(null);
  const [daGui, setDaGui] = useState(false);
  const [touched, setTouched] = useState({ ten: false, matKhau: false });
  const [reset, setReset] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const daCo = nhanVien.trangThaiTaiKhoan !== 'Chưa có tài khoản';
  const duocTao = !daCo && nhanVien.trangThai === 'Đang làm';
  const dirty = Boolean(ten || matKhau);
  const loiTen = !/^[A-Za-z0-9._@-]{1,50}$/.test(ten) ? 'Dùng 1–50 ký tự chữ, số hoặc . _ @ -.'
    : loi?.maKetQua === 'TEN_DANG_NHAP_DA_TON_TAI' ? loi.message : '';
  const loiMatKhau = matKhau.length < 8 || matKhau.length > 100 ? 'Nhập mật khẩu từ 8 đến 100 ký tự.' : '';
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Tài khoản nhân viên',
    description: 'Thông tin tài khoản chưa lưu sẽ bị bỏ khi rời trang.', cancelLabel: 'Tiếp tục nhập' });

  function doi(setValue, value) {
    setValue(value);
    setLoi(null);
    onDirty(Boolean((setValue === setTen ? value : ten) || (setValue === setMatKhau ? value : matKhau)));
  }

  async function submit(event) {
    event.preventDefault();
    setDaGui(true);
    if (busy) return;
    if (daCo) {
      if (!reset || loiMatKhau || nhanVien.trangThai !== 'Đang làm') return;
      setConfirm('reset');
      return;
    }
    if (!duocTao || loiTen || loiMatKhau) return;
    setBusy(true);
    setLoi(null);
    try {
      await goiTaiKhoan({ maNhanVien: nhanVien.maNhanVien, body: { tenDangNhap: ten, matKhau } });
      setMatKhau('');
      setTen('');
      onDirty(false);
      onSaved({ ...nhanVien, tenDangNhap: ten, trangThaiTaiKhoan: 'Hoạt động' });
    } catch (error) { setLoi(error); }
    finally { setBusy(false); }
  }

  async function capNhat() {
    if (busy) return;
    const action = confirm;
    setBusy(true);
    setLoi(null);
    const trangThaiMoi = nhanVien.trangThaiTaiKhoan === 'Khóa' ? 'Hoạt động' : 'Khóa';
    try {
      const ketQua = await goiTaiKhoan({ maNhanVien: nhanVien.maNhanVien,
        action: action === 'reset' ? 'mat-khau' : 'trang-thai',
        body: { trangThaiDaXem: nhanVien.trangThaiTaiKhoan, phienBanDaXem: nhanVien.phienBan,
          ...(action === 'reset' ? { matKhau } : { trangThaiMoi }) } });
      if (action === 'reset') {
        setMatKhau('');
        setReset(false);
        setDaGui(false);
        onDirty(false);
      }
      onSaved({ ...nhanVien, phienBan: ketQua.phienBan, trangThaiTaiKhoan: action === 'reset' ? nhanVien.trangThaiTaiKhoan : trangThaiMoi },
        action === 'reset' ? 'Đã cấp lại mật khẩu. Nhân viên cần đăng nhập bằng mật khẩu mới.'
          : trangThaiMoi === 'Khóa' ? 'Đã khóa tài khoản và thu hồi phiên đăng nhập.' : 'Đã mở khóa tài khoản.');
    } catch (error) { setLoi(error); }
    finally { setBusy(false); setConfirm(null); }
  }

  async function taiLai() {
    setBusy(true);
    try {
      await onReload();
      setLoi(null);
    } catch (error) { setLoi(error); }
    finally { setBusy(false); }
  }

  const o = kieuOQuanLy + ' mt-1.5 w-full';
  function huyNhap() {
    if (reset) { setReset(false); setMatKhau(''); setHien(false); setDaGui(false); setTouched({ ten: false, matKhau: false }); setLoi(null); onDirty(false); }
    else onCancel();
  }
  const nhapMatKhau = duocTao || reset;
  const nutBiKhoa = busy || Boolean(loiMatKhau) || (!reset && (!duocTao || Boolean(loiTen)));
  return <SideDrawer title={daCo ? 'Quản lý tài khoản' : 'Tạo tài khoản'}
    subtitle={daCo ? 'Quản lý thông tin đăng nhập và trạng thái truy cập.' : 'Cấp thông tin đăng nhập cho nhân viên.'}
    busy={busy} onDismiss={onCancel} notification={notification}>
    <form onSubmit={submit} noValidate aria-busy={busy} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
        {intro}
        {onSalary && nhanVien.loaiNV === 'Quản lý' && <button type="button" disabled={busy || dirty} className={dialogSecondary + ' w-full'} onClick={onSalary}>Cập nhật lương quản lý</button>}
        <div className="rounded-xl border border-line/70 bg-canvas p-4">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-sm font-semibold text-muted">{chuVietTat(nhanVien.hoTen)}</span>
            <div className="min-w-0"><p className="break-words text-sm font-medium">{nhanVien.hoTen}</p>
              <p className="mt-1 text-xs text-muted">NV{String(nhanVien.maNhanVien).padStart(3, '0')} · {nhanVien.loaiNV}</p></div>
          </div>
          <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span>{nhanVien.tenCumRap ?? 'Chưa gán cụm'}</span>
            <span>{nhanVien.trangThai === 'Nghỉ việc' ? 'Đã nghỉ việc' : 'Đang làm'}</span>
          </div>
        </div>
        {daCo && <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3"><dt className="text-muted">Tên đăng nhập</dt><dd className="break-all font-medium">{nhanVien.tenDangNhap}</dd></div>
          <div className="flex items-center justify-between gap-3"><dt className="text-muted">Trạng thái tài khoản</dt>
            <dd className={'inline-flex items-center gap-2 text-xs font-medium ' + mauTrangThai[nhanVien.trangThaiTaiKhoan]}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{nhanTrangThai[nhanVien.trangThaiTaiKhoan]}</dd></div>
        </dl>}
        {nhapMatKhau && <fieldset disabled={busy} className="space-y-5">
          {reset && <div><h3 className="text-base font-semibold">Cấp lại mật khẩu</h3>
            <p className="mt-1 text-xs leading-5 text-muted">Nhân viên sẽ dùng mật khẩu mới. Các phiên đăng nhập cũ sẽ mất hiệu lực.</p></div>}
          {!reset && <div className="text-sm font-medium">
            <label htmlFor="ten-dang-nhap-nhan-vien">Tên đăng nhập</label>
            <input id="ten-dang-nhap-nhan-vien" value={ten} onChange={e => doi(setTen, e.target.value)}
              onBlur={() => setTouched(old => ({ ...old, ten: true }))} placeholder="Ví dụ: nv034" className={o} autoComplete="off" maxLength={50} required
              aria-invalid={Boolean((daGui || touched.ten) && loiTen)} aria-describedby="huong-dan-ten-tai-khoan" />
            <p id="huong-dan-ten-tai-khoan" role={(daGui || touched.ten) && loiTen ? 'alert' : undefined}
              className={'mt-2 text-xs font-normal ' + ((daGui || touched.ten) && loiTen ? 'text-danger' : 'text-muted')}>
              {(daGui || touched.ten) && loiTen ? loiTen : 'Tên đăng nhập phải là duy nhất trong hệ thống.'}
            </p>
          </div>}
          <div>
            <label htmlFor="mat-khau-khoi-tao" className="text-sm font-medium">{reset ? 'Mật khẩu mới' : 'Mật khẩu khởi tạo'}</label>
            <div className="relative">
              <input id="mat-khau-khoi-tao" type={hien ? 'text' : 'password'} value={matKhau}
                onChange={e => doi(setMatKhau, e.target.value)} onBlur={() => setTouched(old => ({ ...old, matKhau: true }))} placeholder="Nhập từ 8 đến 100 ký tự"
                className={o + ' pr-12'} autoComplete="new-password" maxLength={100} required
                aria-invalid={Boolean((daGui || touched.matKhau) && loiMatKhau)} aria-describedby="mat-khau-huong-dan" />
              <button type="button" className="absolute bottom-0 right-0 grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                aria-label={hien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={hien} onClick={() => setHien(value => !value)}>
                <Icon name={hien ? 'eyeOff' : 'eye'} className="h-4 w-4" />
              </button>
            </div>
            <p id="mat-khau-huong-dan" className={'mt-2 flex items-center gap-1.5 text-xs ' + ((daGui || touched.matKhau) && loiMatKhau ? 'text-danger' : 'text-muted')}>
              {matKhau && !loiMatKhau && <Icon name="check" className="h-3.5 w-3.5 text-emerald-700" />}{(daGui || touched.matKhau) && loiMatKhau ? loiMatKhau : 'Từ 8 đến 100 ký tự.'}
            </p>
          </div>
        </fieldset>}
        <div className="flex items-start gap-2.5 rounded-lg bg-canvas p-3.5">
          <Icon name="shieldCheck" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          <div><p className="text-xs font-medium">Quyền truy cập</p>
            <p className="mt-1 text-xs leading-5 text-muted">Quản lý truy cập theo rạp được phân công; nhân viên khác truy cập theo vị trí trong ca đang trực.</p></div>
        </div>
        {!daCo && !duocTao && <p className="text-sm text-muted">Không cấp tài khoản cho nhân viên đã nghỉ việc.</p>}
        {daCo && !reset && <div className="space-y-3 border-t border-line pt-5">
          <h3 className="text-sm font-medium">Thao tác tài khoản</h3>
          {nhanVien.trangThai === 'Đang làm' && <button type="button" disabled={busy}
            className={dialogSecondary + ' w-full justify-start gap-2'}
            onClick={() => { setReset(true); setLoi(null); setDaGui(false); setTouched({ ten: false, matKhau: false }); }}><Icon name="key" className="h-4 w-4" />Cấp lại mật khẩu</button>}
          <button type="button" className={dialogSecondary + ' w-full justify-start gap-2 ' + (nhanVien.trangThaiTaiKhoan === 'Khóa' ? '' : 'text-danger')}
            disabled={busy || dirty || (nhanVien.trangThaiTaiKhoan === 'Khóa' && nhanVien.trangThai !== 'Đang làm')}
            onClick={() => setConfirm('status')}><Icon name="lock" className="h-4 w-4" />
            {nhanVien.trangThaiTaiKhoan === 'Khóa' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}</button>
        </div>}
        {loi && loi.maKetQua !== 'TEN_DANG_NHAP_DA_TON_TAI' && <InlineError>{loi.message}</InlineError>}
        {loi?.maKetQua === 'TAI_KHOAN_DA_THAY_DOI' && <button type="button" className={dialogSecondary + ' w-full'} disabled={busy} onClick={taiLai}>Tải lại hồ sơ</button>}
      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-white px-6 py-4">
        <button type="button" className={dialogSecondary} disabled={busy} onClick={nhapMatKhau ? huyNhap : onCancel}>{cancelLabel ?? (nhapMatKhau ? 'Hủy' : 'Đóng')}</button>
        {nhapMatKhau && <button type="submit" className={dialogPrimary + ' gap-2'} disabled={nutBiKhoa}>
          <Icon name={busy ? 'loader' : 'key'} className={'h-4 w-4 ' + (busy ? 'motion-safe:animate-spin' : '')} />
          {busy ? reset ? 'Đang cấp mật khẩu…' : 'Đang tạo tài khoản…' : reset ? 'Cấp lại mật khẩu' : 'Tạo tài khoản'}
        </button>}
      </div>
    </form>
    <ConfirmDialog open={confirm !== null} busy={busy}
      title={confirm === 'reset' ? 'Cấp lại mật khẩu?' : nhanVien.trangThaiTaiKhoan === 'Khóa' ? 'Mở khóa tài khoản?' : 'Khóa tài khoản?'}
      description={confirm === 'reset'
        ? 'Nhân viên ' + nhanVien.hoTen + ' sẽ sử dụng mật khẩu mới. Các phiên đăng nhập cũ sẽ mất hiệu lực.'
        : nhanVien.trangThaiTaiKhoan === 'Khóa' ? 'Cho phép ' + nhanVien.hoTen + ' đăng nhập trở lại theo quyền được phân công.'
          : 'Ngăn ' + nhanVien.hoTen + ' đăng nhập và thu hồi các phiên đang sử dụng.'}
      confirmLabel={confirm === 'reset' ? 'Cấp lại mật khẩu' : nhanVien.trangThaiTaiKhoan === 'Khóa' ? 'Mở khóa' : 'Khóa tài khoản'}
      tone={confirm === 'status' && nhanVien.trangThaiTaiKhoan !== 'Khóa' ? 'danger' : undefined}
      onDismiss={() => setConfirm(null)} onConfirm={capNhat} />
  </SideDrawer>;
}

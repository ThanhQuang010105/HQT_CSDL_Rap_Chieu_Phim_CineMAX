import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react';
import Dialog, { dialogButton, dialogSecondary } from './ui/Dialog';
import staffFetch from '../api/staffFetch';

export const passwordChangedEvent = 'cinemax:password-changed';
const endpoint = '/api/auth/nhan-vien/mat-khau';

export default function ChangePasswordDialog({ onClose, returnFocusRef }) {
  const [form, setForm] = useState({ matKhauHienTai: '', matKhauMoi: '', xacNhanMatKhau: '' });
  const [visible, setVisible] = useState({});
  const [touched, setTouched] = useState({});
  const [policy, setPolicy] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const id = useId();
  useEffect(() => {
    const abort = new AbortController();
    staffFetch(endpoint + '/chinh-sach', { signal: abort.signal }).then(async res => {
      if (!res.ok) throw new Error('Chưa tải được chính sách mật khẩu. Đóng và mở lại để thử lại.');
      const data = await res.json();
      if (!abort.signal.aborted) setPolicy(data);
    }).catch(error => { if (!abort.signal.aborted) setErrors({ general: error.message }); });
    return () => abort.abort();
  }, []);
  const lengthOK = policy && form.matKhauMoi.trim().length > 0 &&
    form.matKhauMoi.length >= policy.doDaiToiThieu && form.matKhauMoi.length <= policy.doDaiToiDa;
  const different = !!form.matKhauMoi && form.matKhauMoi !== form.matKhauHienTai;
  const matches = !!form.xacNhanMatKhau && form.matKhauMoi === form.xacNhanMatKhau;
  const valid = lengthOK && different && matches && form.matKhauHienTai.trim().length > 0 && form.matKhauHienTai.length <= 100;
  function dismiss() {
    if (sending.current) return;
    setForm({ matKhauHienTai: '', matKhauMoi: '', xacNhanMatKhau: '' });
    onClose();
  }
  async function submit(event) {
    event.preventDefault();
    if (!valid || sending.current) return;
    sending.current = true;
    setBusy(true);
    setErrors({});
    try {
      const res = await staffFetch(endpoint, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrors({ [data?.field || 'general']: data?.message || 'Chưa đổi được mật khẩu. Vui lòng thử lại.' });
        return;
      }
      setForm({ matKhauHienTai: '', matKhauMoi: '', xacNhanMatKhau: '' });
      window.dispatchEvent(new Event(passwordChangedEvent));
    } catch {
      setErrors({ general: 'Không kết nối được máy chủ. Vui lòng thử lại.' });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  const fields = [
    ['matKhauHienTai', 'Mật khẩu hiện tại', 'current-password'],
    ['matKhauMoi', 'Mật khẩu mới', 'new-password'],
    ['xacNhanMatKhau', 'Xác nhận mật khẩu mới', 'new-password'],
  ];
  return <Dialog open title="Đổi mật khẩu" description="Đổi mật khẩu cá nhân. Bạn sẽ đăng nhập lại sau khi hoàn tất."
    busy={busy} onDismiss={dismiss} returnFocusRef={returnFocusRef}
    className="!max-w-[472px] backdrop:!bg-[rgba(15,23,42,0.35)]">
    <ShieldCheck size={22} strokeWidth={1.75} aria-hidden="true" className="mt-4 text-gold" />
    <form onSubmit={submit} className="mt-4 space-y-4">
      {fields.map(([key, label, autoComplete], index) => {
        let error = errors[key];
        if (!error && touched[key]) {
          if (!form[key]) error = 'Vui lòng nhập ' + label.toLowerCase() + '.';
          else if (key === 'matKhauMoi' && !lengthOK && policy) error = 'Mật khẩu phải có từ ' + policy.doDaiToiThieu + ' đến ' + policy.doDaiToiDa + ' ký tự.';
          else if (key === 'matKhauMoi' && !different) error = 'Mật khẩu mới phải khác mật khẩu hiện tại.';
          else if (key === 'xacNhanMatKhau' && !matches) error = 'Mật khẩu xác nhận chưa trùng khớp.';
        }
        const Icon = visible[key] ? EyeOff : Eye;
        return <div key={key}>
          <label htmlFor={id + key} className="mb-1.5 block text-sm font-medium">{label}</label>
          <div className="relative">
            <input id={id + key} data-dialog-focus={index === 0 ? '' : undefined}
              type={visible[key] ? 'text' : 'password'} autoComplete={autoComplete} maxLength={100}
              value={form[key]} aria-invalid={!!error} aria-describedby={error ? id + key + '-error' : undefined}
              disabled={busy}
              onBlur={() => setTouched(prev => ({ ...prev, [key]: true }))}
              onChange={event => {
                setForm(prev => ({ ...prev, [key]: event.target.value }));
                setErrors(prev => ({ ...prev, [key]: '', general: '' }));
              }}
              className={'h-11 w-full rounded-lg border bg-white px-3 pr-12 text-sm outline-none transition duration-150 focus:ring-2 focus:ring-gold/25 ' +
                (error ? 'border-danger' : 'border-line focus:border-ink')} />
            <button type="button" disabled={busy} aria-label={(visible[key] ? 'Ẩn ' : 'Hiện ') + label.toLowerCase()}
              aria-pressed={!!visible[key]} onClick={() => setVisible(prev => ({ ...prev, [key]: !prev[key] }))}
              className="absolute inset-y-0 right-1 grid w-10 place-items-center rounded-md text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          {error && <p id={id + key + '-error'} role="alert" className="mt-1 text-xs text-danger">{error}</p>}
        </div>;
      })}
      {policy && <ul aria-label="Điều kiện mật khẩu" className="space-y-1 text-xs text-muted">
        {[[lengthOK, 'Từ ' + policy.doDaiToiThieu + ' đến ' + policy.doDaiToiDa + ' ký tự'],
          [different, 'Khác mật khẩu hiện tại'], [matches, 'Mật khẩu xác nhận trùng khớp']].map(([ok, label]) =>
          <li key={label} className={'flex items-center gap-2 ' + (ok ? 'text-emerald-700' : '')}>
            <Check size={14} aria-hidden="true" className={ok ? '' : 'opacity-30'} />{label}
          </li>)}
      </ul>}
      {errors.general && <p role="alert" className="text-sm text-danger">{errors.general}</p>}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className={dialogSecondary} disabled={busy} onClick={dismiss}>Hủy</button>
        <button type="submit" disabled={!valid || busy}
          className={dialogButton + ' gap-2 bg-[#181B25] text-white hover:bg-[#2C303E] disabled:opacity-40'}>
          {busy && <LoaderCircle size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          {busy ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'}
        </button>
      </div>
    </form>
  </Dialog>;
}

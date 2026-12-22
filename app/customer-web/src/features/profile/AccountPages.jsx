import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LoginDialog, useSession } from '../auth/Session';
import { useToast } from '../../components/ui/Toast';
import { goiKhach } from '../../api/khach';
import { docMaPhieu } from '../../utils/maPhieu';
import './account.css';

const cooldowns = new Map();
const titles = {
  'dang-ky': 'Đăng ký thành viên', 'ho-so': 'Hồ sơ khách hàng',
  'doi-mat-khau': 'Đổi mật khẩu', 'quen-mat-khau': 'Đặt lại mật khẩu',
};

export function LoginPage() {
  const { member } = useSession();
  const navigate = useNavigate();
  if (member) return <Navigate to="/" replace />;
  return <section className="view-panel active"><LoginDialog onClose={followingLink => { if (!followingLink) navigate('/', { replace: true }); }} /></section>;
}

export function AccountPage({ mode }) {
  const { member } = useSession();
  const privatePage = mode === 'ho-so' || mode === 'doi-mat-khau';
  if (member === undefined) return <p role="status">Đang kiểm tra phiên đăng nhập…</p>;
  if (privatePage && !member) return <Navigate to="/dang-nhap" replace />;
  if (!privatePage && member) return <Navigate to="/" replace />;
  return <AccountForm key={member?.maKhachHang ?? 'guest'} mode={mode} member={member} />;
}

function AccountForm({ mode, member }) {
  const register = mode === 'dang-ky';
  const edit = mode === 'ho-so';
  const password = mode === 'doi-mat-khau';
  const [email, setEmail] = useState(member?.email || '');
  const normalized = email.trim().toLowerCase();
  const needOtp = !password && (!edit || normalized !== member.email?.toLowerCase());
  const key = mode + '/' + normalized;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(Date.now);
  const seconds = Math.ceil(((cooldowns.get(key) || 0) - now) / 1000);
  const form = useRef(null);
  const { expire } = useSession();
  const notify = useToast();
  const navigate = useNavigate();
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [seconds, key]);

  async function send() {
    if (busy || !form.current.elements.email.reportValidity()) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await goiKhach('auth/khach-hang/otp', { mucDich: mode, email: email.trim() });
      cooldowns.set(key, Date.now() + 60000);
      setNow(Date.now());
      setMessage(result.message);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(form.current));
    if (data.maDatVe?.trim()) {
      data.maDatVe = docMaPhieu(data.maDatVe);
      if (!data.maDatVe) { setMessage('Mã phiếu không hợp lệ. Hãy nhập PD-123 hoặc 123.'); return; }
    } else delete data.maDatVe;
    if (member) data.maKhachHang = member.maKhachHang;
    if (data.xacNhan && data.xacNhan !== (data.matKhauMoi || data.matKhau)) {
      setMessage('Mật khẩu nhập lại chưa trùng khớp.');
      return;
    }
    setBusy(true);
    setMessage('Đang xử lý…');
    try {
      await goiKhach('auth/khach-hang/' + mode, data, edit ? 'PUT' : 'POST');
      if (member) expire(member.maKhachHang);
      if (!form.current) return;
      notify(register ? 'Đăng ký thành công. Mời bạn đăng nhập.' : 'Đã lưu thay đổi. Mời bạn đăng nhập lại.');
      navigate('/dang-nhap', { replace: true });
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <section className={'view-panel active account-page' + (edit ? ' customer-profile-page' : '')}>
    <h1>{titles[mode]}</h1>
    {edit && <p className="profile-description">Quản lý thông tin cá nhân và thông tin liên hệ nhận vé của bạn.</p>}
    <form className="surface ho-so-khach" ref={form} onSubmit={submit}>
      {edit && <div className="profile-form-heading"><div><h2>Thông tin cá nhân</h2><p>Thông tin này được sử dụng khi bạn đặt vé tại CineMax.</p></div>
        {member.tenDangNhap && <div className="profile-username"><span>Tên đăng nhập</span><strong>{member.tenDangNhap}</strong></div>}</div>}
      <fieldset disabled={busy} className={edit ? 'profile-fields' : undefined}>
        {register && <label className="field">Tên đăng nhập<input name="tenDangNhap" autoComplete="username" maxLength="50" required /></label>}
        {(register || edit) && <>
          <label className="field">Họ tên<input name="hoTen" autoComplete="name" maxLength="100" defaultValue={member?.hoTen} required /></label>
          <label className="field">Số điện thoại<input type="tel" name="dienThoai" autoComplete="tel" pattern="0[0-9]{9}" maxLength="10" defaultValue={member?.dienThoai} required /></label>
        </>}
        {!password && <label className={'field' + (edit ? ' profile-wide' : '')}>Email<input type="email" name="email" autoComplete="email" maxLength="100" required value={email}
          onChange={e => { setEmail(e.target.value); setNow(Date.now()); setMessage(''); }} /></label>}
        {needOtp && <div className="otp-group">
          <button className="btn-action btn-ghost" type="button" onClick={send} disabled={seconds > 0}>{seconds > 0 ? 'Gửi lại sau ' + seconds + ' giây' : 'Gửi mã qua email'}</button>
          <label className="field">Mã xác minh · 5 phút<input key={key} inputMode="numeric" autoComplete="one-time-code" name="otp" pattern="[0-9]{6}" maxLength="6" required /></label>
        </div>}
        {register && <label className="field">Liên kết phiếu vãng lai đã thanh toán (tùy chọn)<input name="maDatVe" placeholder="PD-123 trên trình duyệt này" maxLength="20" /></label>}
        {member && <label className={'field' + (edit ? ' profile-wide' : '')}>Mật khẩu hiện tại<input type="password" name={edit ? 'matKhau' : 'matKhauCu'} autoComplete="current-password" maxLength="100" required /></label>}
        {!edit && <>
          <label className="field">Mật khẩu mới · 8 đến 100 ký tự<input type="password" name={register ? 'matKhau' : 'matKhauMoi'} autoComplete="new-password" minLength="8" maxLength="100" required /></label>
          <label className="field">Nhập lại mật khẩu mới<input type="password" name="xacNhan" autoComplete="new-password" maxLength="100" required /></label>
        </>}
      </fieldset>
      {member && <small>Sau khi lưu, bạn cần đăng nhập lại trên các thiết bị.</small>}
      <p role="status">{message}</p>
      <div className="dialog-actions">
        <Link className={'btn-action ' + (edit ? 'cinema-cta profile-secondary' : 'btn-ghost')} to={edit ? '/doi-mat-khau' : password ? '/ho-so' : '/dang-nhap'}>{edit ? 'Đổi mật khẩu' : password ? 'Quay lại hồ sơ' : 'Đăng nhập'}</Link>
        <button className={'btn-action btn-primary' + (edit ? ' cinema-cta' : '')} disabled={busy}>{busy && edit ? 'Đang lưu…' : register ? 'Tạo tài khoản' : 'Lưu thay đổi'}</button>
      </div>
    </form>
  </section>;
}

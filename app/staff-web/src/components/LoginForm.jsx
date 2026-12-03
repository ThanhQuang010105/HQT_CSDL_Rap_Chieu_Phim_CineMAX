import React, { useState } from 'react';
import { login } from '../api/auth';

const inputBase = 'h-12 w-full rounded-lg border border-line bg-white text-sm text-ink outline-none transition-shadow placeholder:text-muted/80 ';
const inputFocus = 'focus:border-brand focus:ring-2 focus:ring-brand/20';

// Màn hình đăng nhập nhân viên (ALL1 trong BaoCaoMau_2). onSuccess(user) nhận thông tin phiên từ API.
export default function LoginForm({ onSuccess }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      onSuccess(await login(String(data.get('username')).trim(), String(data.get('password'))));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
    <div className="mb-6 flex items-center gap-[14px]">
      <span className="grid h-11 w-11 place-items-center rounded-[10px] bg-brand text-[26px] font-bold leading-none text-white">C</span>
      <span className="text-[32px] font-bold leading-none tracking-tight text-ink">CineMax</span>
    </div>

    <form onSubmit={submit} noValidate className="w-full max-w-[480px] rounded-xl border border-line bg-white p-8 sm:px-10 sm:pb-[37px] sm:pt-10">
      <h1 className="mb-10 text-[28px] font-bold leading-tight tracking-tight text-ink">Đăng nhập</h1>

      <label htmlFor="username" className="mb-[10px] block text-sm font-bold text-ink">Tên đăng nhập</label>
      <input id="username" name="username" type="text" autoFocus autoComplete="username" spellCheck={false}
        autoCapitalize="none" placeholder="Nhập tên đăng nhập" required maxLength={50}
        className={inputBase + inputFocus + ' px-4'} />

      <label htmlFor="password" className="mb-[10px] mt-[43px] block text-sm font-bold text-ink">Mật khẩu</label>
      <div className={'flex h-12 w-full items-center rounded-lg border border-line bg-white transition-shadow focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20'}>
        <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password"
          placeholder="Nhập mật khẩu" required maxLength={100}
          className="h-full min-w-0 flex-1 rounded-l-lg bg-transparent px-4 text-sm text-ink outline-none placeholder:text-muted/80" />
        <button type="button" onClick={() => setShow(v => !v)} aria-pressed={show}
          className="my-2 flex h-8 w-[74px] shrink-0 items-center justify-center border-l border-line text-sm font-bold text-brand hover:text-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          {show ? 'Ẩn' : 'Hiện'}
        </button>
      </div>

      {error && <div role="alert" className="mt-[34px] flex items-center gap-3 rounded-lg bg-danger-soft px-4 py-[22px] text-sm text-danger">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="h-5 w-5 shrink-0" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5" /><circle cx="12" cy="16.5" r=".6" fill="currentColor" />
        </svg>
        <span>{error}</span>
      </div>}

      <button type="submit" disabled={busy}
        className={'h-[52px] w-full rounded-lg bg-brand text-sm font-bold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 ' + (error ? 'mt-[28px]' : 'mt-[46px]')}>
        {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </button>
      <p className="mt-[15px] text-center text-[13px] text-muted">Nhấn Enter để đăng nhập</p>
    </form>
  </div>;
}

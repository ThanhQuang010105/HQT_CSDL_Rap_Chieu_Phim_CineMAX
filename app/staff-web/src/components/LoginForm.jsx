import React, { useState } from 'react';
import { login } from '../api/auth';
import Icon from './Icon';

const inputShell = 'flex h-12 w-full items-center gap-3 rounded-lg border border-line bg-white pl-3 text-muted focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/[0.12] motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150';
const input = 'h-full min-w-0 flex-1 rounded-lg bg-transparent text-sm text-ink outline-none placeholder:text-muted';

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

  return <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-6 sm:px-8 sm:py-8">
    <div className="staff-login-panel grid w-full max-w-[64rem] overflow-hidden rounded-2xl border border-line bg-white shadow-panel md:min-h-[36rem] md:grid-cols-[44%_56%]">
      <section className="flex flex-col bg-navy px-6 py-6 text-white sm:px-10 md:py-10">
        <header>
          <img src="/cinemax-logo.svg" alt="CineMax" width="256" height="48" className="h-auto w-[160px] max-w-full md:w-[188px]" />
        </header>

        <div aria-hidden="true" className="hidden flex-1 items-center px-1 py-10 md:flex">
          <div className="mx-auto w-full max-w-[17rem]">
            <div className="grid aspect-[2/1] place-items-center rounded-xl border border-navy-line bg-navy-active">
              <svg viewBox="0 0 24 24" className="h-10 w-10 text-gold" fill="currentColor"><path d="M7 3.5 21 12 7 20.5z" /></svg>
            </div>
            <div className="mx-auto mt-6 grid w-4/5 grid-cols-6 gap-2.5">
              {Array.from({ length: 18 }, (_, index) => <div key={index} className="h-[18px] rounded-t-md rounded-b-sm bg-navy-line" />)}
            </div>
          </div>
        </div>

        <div className="hidden border-t border-navy-line pt-6 md:block">
          <h2 className="max-w-[19rem] text-2xl font-semibold leading-snug tracking-tight">Vận hành rạp chiếu phim trên một nền tảng.</h2>
          <p className="mt-3 text-[13px] leading-relaxed text-navy-text">Bán vé · Dịch vụ · Quản lý · Nhân sự</p>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-lg flex-col px-6 pb-6 pt-8 sm:px-10 md:px-12 md:pb-7 md:pt-12">
        <div className="flex flex-1 items-center">
          <form onSubmit={submit} noValidate aria-labelledby="login-title" aria-busy={busy} className="w-full">
            <h1 id="login-title" className="text-[28px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">Đăng nhập</h1>
            <p className="mb-7 mt-2 text-sm leading-relaxed text-muted">Dùng tài khoản nhân viên CineMax để tiếp tục.</p>

            <label htmlFor="username" className="mb-2 block text-sm font-medium text-ink">Tên đăng nhập</label>
            <div className={inputShell}>
              <Icon name="user" className="h-[18px] w-[18px]" />
              <input id="username" name="username" type="text" autoFocus autoComplete="username" spellCheck={false}
                autoCapitalize="none" placeholder="Nhập tên đăng nhập" required maxLength={50}
                className={input + ' pr-4'} />
            </div>

            <label htmlFor="password" className="mb-2 mt-5 block text-sm font-medium text-ink">Mật khẩu</label>
            <div className={inputShell}>
              <Icon name="lock" className="h-[18px] w-[18px]" />
              <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password"
                placeholder="Nhập mật khẩu" required maxLength={100}
                className={input} />
              <button type="button" onClick={() => setShow(v => !v)} aria-pressed={show} aria-controls="password"
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="mr-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand motion-safe:transition-colors motion-safe:duration-150">
                <Icon name={show ? 'eyeOff' : 'eye'} className="h-5 w-5" />
              </button>
            </div>

            {error && <div role="alert" className="staff-login-error mt-5 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-3 text-sm leading-6 text-danger">
              <Icon name="cancel" className="mt-0.5 h-5 w-5" />
              <span>{error}</span>
            </div>}

            <button type="submit" disabled={busy}
              className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-gold px-4 text-sm font-semibold text-brand enabled:hover:bg-gold-hover enabled:active:shadow-[inset_0_1px_2px_#181b2540] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:bg-surface motion-safe:transition-[background-color,box-shadow,transform] motion-safe:duration-150 motion-safe:enabled:active:translate-y-px">
              <Icon name={busy ? 'refresh' : 'login'} className={busy ? 'h-4 w-4 motion-safe:animate-spin' : 'h-4 w-4'} />
              {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>
        </div>
        <footer className="mt-8 text-center text-xs leading-5 text-muted">© {new Date().getFullYear()} CineMax</footer>
      </section>
    </div>
  </main>;
}

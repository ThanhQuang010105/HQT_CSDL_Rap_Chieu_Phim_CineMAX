import React, { useState } from 'react';
import { login } from '../api/auth';
import Icon from './Icon';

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

  return <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-6 sm:px-8 sm:py-10">
    <div className="grid w-full max-w-[1080px] overflow-hidden rounded-3xl border border-line bg-white shadow-[0_16px_64px_-24px_rgba(17,29,50,0.24)] md:min-h-[620px] md:grid-cols-[44%_56%]">
      <section className="relative isolate flex flex-col overflow-hidden bg-navy px-8 py-8 text-white sm:px-10 md:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-40 [background:repeating-linear-gradient(128deg,transparent,transparent_58px,rgba(174,187,208,0.08)_59px,transparent_60px)]" />
        <header>
          <img src="/cinemax-logo.svg" alt="CineMax" width="256" height="48" className="h-auto w-[232px] max-w-full" />
        </header>

        <div aria-hidden="true" className="mx-auto mb-6 mt-9 hidden w-full max-w-[300px] md:block">
          <div className="rounded-xl border-2 border-navy-line bg-[#1a2a43] p-3 shadow-lg">
            <div className="flex aspect-[2/1] items-center justify-center rounded bg-navy-active">
              <svg viewBox="0 0 48 48" className="h-14 w-14 text-[#d9aa52]" fill="currentColor"><path d="M12 6v36l30-18z" /></svg>
            </div>
          </div>
          <div className="mx-auto mt-6 grid w-[90%] grid-cols-6 gap-x-3 gap-y-3">
            {Array.from({ length: 18 }, (_, index) => <div key={index} className="h-[22px] rounded-t-[7px] bg-navy-line shadow-[inset_0_-6px_0_0_#26364f]" />)}
          </div>
        </div>

        <div className="mt-7 md:mt-auto">
          <h2 className="max-w-[340px] text-[23px] font-semibold leading-[1.5] tracking-tight sm:text-[26px]">Vận hành rạp chiếu phim trên một nền tảng.</h2>
          <p className="mt-3 text-[13px] leading-6 text-navy-text">Bán vé · Dịch vụ · Quản lý · Nhân sự</p>
        </div>
        <p className="mt-8 hidden text-xs leading-5 text-navy-text md:block">CineMax Cinema Management System</p>
      </section>

      <section className="flex flex-col px-6 pb-7 pt-9 sm:px-10 md:px-12 md:pt-16 lg:px-[76px]">
        <div className="flex flex-1 items-center">
          <form onSubmit={submit} noValidate aria-labelledby="login-title" className="w-full">
            <h1 id="login-title" className="text-[30px] font-bold leading-tight tracking-tight text-ink sm:text-[32px]">Đăng nhập</h1>
            <p className="mb-8 mt-2 text-sm leading-6 text-muted">Chào mừng bạn trở lại CineMax.</p>

            <label htmlFor="username" className="mb-2 block text-sm font-medium text-ink">Tên đăng nhập</label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted/70"><Icon name="user" className="h-5 w-5" /></span>
              <input id="username" name="username" type="text" autoFocus autoComplete="username" spellCheck={false}
                autoCapitalize="none" placeholder="Nhập tên đăng nhập" required maxLength={50}
                className={inputBase + inputFocus + ' pl-11 pr-4'} />
            </div>

            <label htmlFor="password" className="mb-2 mt-5 block text-sm font-medium text-ink">Mật khẩu</label>
            <div className="flex h-12 w-full items-center rounded-lg border border-line bg-white transition-shadow focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
              <span className="ml-3 flex items-center text-muted/70"><Icon name="lock" className="h-5 w-5" /></span>
              <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password"
                placeholder="Nhập mật khẩu" required maxLength={100}
                className="h-full min-w-0 flex-1 bg-transparent pl-3 text-sm text-ink outline-none placeholder:text-muted/80" />
              <button type="button" onClick={() => setShow(v => !v)} aria-pressed={show} aria-controls="password"
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="mr-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-canvas hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                <Icon name={show ? 'eyeOff' : 'eye'} className="h-5 w-5" />
              </button>
            </div>

            {error && <div role="alert" className="mt-5 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-3 text-sm leading-6 text-danger">
              <Icon name="cancel" className="mt-0.5 h-5 w-5" />
              <span>{error}</span>
            </div>}

            <button type="submit" disabled={busy}
              className="mt-7 h-[50px] w-full rounded-lg bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70">
              {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
            <p className="mt-6 text-center text-xs leading-5 text-muted">Dành cho nhân viên và quản lý CineMax</p>
          </form>
        </div>
        <footer className="mt-8 text-center text-xs leading-5 text-muted">© {new Date().getFullYear()} CineMax</footer>
      </section>
    </div>
  </main>;
}

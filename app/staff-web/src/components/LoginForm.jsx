import React, { useState } from 'react';
import { login } from '../api/auth';

export default function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await login(data.get('username'), data.get('password'));
      window.location.hash = '';
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="grid max-w-sm gap-4">
    <label>Mã người dùng<input className="mt-1 block w-full rounded border p-2" name="username" autoComplete="username" required /></label>
    <label>Mật khẩu<input className="mt-1 block w-full rounded border p-2" name="password" type="password" autoComplete="current-password" required /></label>
    <button disabled={busy} className="rounded bg-blue-700 p-2 text-white">Đăng nhập</button>
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </form>;
}

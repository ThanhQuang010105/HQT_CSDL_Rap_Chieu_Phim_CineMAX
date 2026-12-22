import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getCurrentCustomer, login, logout } from '../../api/auth';
import { changeCustomerSession, customerSessionExpiredEvent } from '../../api/customerFetch';
import { docTheUuDaiConHieuLuc } from '../../api/datVe';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import Dialog from '../../components/ui/Dialog';

const Session = createContext(null);

export function SessionProvider({ children }) {
  const [member, setMember] = useState(undefined);
  const [cards, setCards] = useState([]);
  const revision = useRef(0);
  const notify = useToast();
  const loggedIn = useRef(false);
  useEffect(() => { loggedIn.current = Boolean(member); }, [member]);
  useEffect(() => {
    const version = revision.current;
    const abort = new AbortController();
    getCurrentCustomer(abort.signal)
      .then(data => { if (revision.current === version && !abort.signal.aborted) setMember(data); })
      .catch(() => { if (revision.current === version && !abort.signal.aborted) setMember(null); });
    const expired = () => {
      if (!loggedIn.current) return;
      loggedIn.current = false;
      changeCustomerSession();
      revision.current++;
      setMember(null);
      setCards([]);
      notify('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    };
    window.addEventListener(customerSessionExpiredEvent, expired);
    return () => { abort.abort(); window.removeEventListener(customerSessionExpiredEvent, expired); };
  }, [notify]);
  useEffect(() => {
    if (!member) return;
    const abort = new AbortController();
    docTheUuDaiConHieuLuc(abort.signal).then(data => { if (!abort.signal.aborted) setCards(Array.isArray(data) ? data : []); })
      .catch(() => { if (!abort.signal.aborted) setCards([]); });
    return () => abort.abort();
  }, [member]);
  async function signIn(name, password) {
    const version = ++revision.current;
    const customer = await login(name, password);
    if (version === revision.current) { changeCustomerSession(); setCards([]); setMember(customer); }
  }
  async function signOut() {
    const version = ++revision.current;
    await logout();
    if (version === revision.current) { changeCustomerSession(); setMember(null); setCards([]); }
  }
  function expire(id) {
    if (id === member?.maKhachHang) {
      changeCustomerSession();
      revision.current++;
      setMember(null);
      setCards([]);
    }
  }
  return <Session.Provider value={{ member, cards, signIn, signOut, expire }}>{children}</Session.Provider>;
}

export function useSession() {
  return useContext(Session);
}

export function LoginDialog({ onClose }) {
  const { signIn } = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try { await signIn(fields.get('username').trim(), fields.get('password')); onClose(); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <Dialog title="Đăng nhập CineMax" onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={submit}>
      <p className="muted">Đăng nhập để áp dụng thẻ ưu đãi và xem lịch sử vé.</p>
      <label className="field">Tên đăng nhập<input required name="username" autoComplete="username" /></label>
      <label className="field">Mật khẩu<input required type="password" name="password" autoComplete="current-password" /></label>
      {error && <p role="alert" className="field-error">{error}</p>}
      <Link to="/quen-mat-khau" onClick={() => onClose(true)}>Quên mật khẩu?</Link>
      <div className="dialog-actions"><Link className="btn-action btn-ghost" to="/dang-ky" onClick={() => onClose(true)}>Đăng ký</Link><button className="btn-action btn-primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button></div>
    </form>
  </Dialog>;
}

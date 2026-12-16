import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import pages from './pages';
import LoginForm from './components/LoginForm';
import Card from './components/Card';
import AlertDialog from './components/ui/AlertDialog';
import ConfirmDialog from './components/ui/ConfirmDialog';
import Toast from './components/ui/Toast';
import { passwordChangedEvent } from './components/ChangePasswordDialog';
import AppShell from './layout/AppShell';
import { ROLES, homeOf } from './layout/roles';
import DemoPanel from './pages/demo/DemoPanel';
import { getMe, logout } from './api/auth';
import { staffSessionExpiredEvent } from './api/staffFetch';
import './styles.css';
import { ThemeProvider } from './theme/ThemeProvider';

const readRoute = () => location.hash.slice(1);

function useHashRoute(kiemTraRoiTrang) {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const navigate = () => {
      const nextRoute = readRoute();
      if (nextRoute === route) return;
      kiemTraRoiTrang(
        () => setRoute(readRoute()),
        () => history.replaceState(history.state, '', '#' + route),
      );
    };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, [route, kiemTraRoiTrang]);

  function chonTrang(event, nextRoute) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (nextRoute === route) return;
    kiemTraRoiTrang(() => {
      history.pushState(null, '', '#' + nextRoute);
      setRoute(nextRoute);
    });
  }
  return [route, chonTrang];
}

function Notice({ children }) {
  return <Card><p className="text-muted">{children}</p></Card>;
}

function App() {
  const [user, setUser] = useState(undefined); // undefined: đang kiểm tra phiên, null: chưa đăng nhập
  const [sessionError, setSessionError] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState('');
  const [logoutState, setLogoutState] = useState('idle');
  const [yeuCauRoiTrang, setYeuCauRoiTrang] = useState(null);
  const docBanNhap = useRef(null);
  const kiemTraRoiTrang = useCallback((tiepTuc, huy, nhanXacNhan = 'Rời trang') => {
    const banNhap = docBanNhap.current;
    if (!banNhap) {
      tiepTuc();
    } else if (banNhap.busy) {
      huy?.();
    } else {
      setYeuCauRoiTrang({ ...banNhap, tiepTuc, huy, nhanXacNhan });
    }
  }, []);
  const [routeWithQuery, chonTrang] = useHashRoute(kiemTraRoiTrang);
  const [route] = routeWithQuery.split('?');
  const role = user && ROLES[user.vaiTro];
  const page = pages.find(item => item.id === route);
  const Page = page?.component;

  useEffect(() => { getMe().then(setUser).catch(() => setSessionError(true)); }, []);
  useEffect(() => {
    const changed = () => {
      setUser(null);
      setSessionExpired(false);
      setYeuCauRoiTrang(null);
      docBanNhap.current = null;
      location.hash = '';
      setPasswordNotice('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
    };
    window.addEventListener(passwordChangedEvent, changed);
    return () => window.removeEventListener(passwordChangedEvent, changed);
  }, []);
  useEffect(() => {
    const hetPhien = () => setSessionExpired(true);
    window.addEventListener(staffSessionExpiredEvent, hetPhien);
    return () => window.removeEventListener(staffSessionExpiredEvent, hetPhien);
  }, []);

  // Đã đăng nhập mà chưa chọn trang: vào trang đầu tiên của vai trò.
  useEffect(() => {
    if (role && !route) location.replace('#' + homeOf(role));
  }, [role, route]);

  useEffect(() => {
    document.title = (user ? page?.title ?? 'CineMax' : 'Đăng nhập') + ' · CineMax';
  }, [user, page]);

  const handleLogin = me => {
    const next = ROLES[me.vaiTro];
    setUser(me);
    location.hash = next ? homeOf(next) : '';
  };
  const dangXuat = async () => {
    setLogoutState('pending');
    try {
      await logout();
      setSessionExpired(false);
      setUser(null);
      location.hash = '';
      setLogoutState('idle');
    } catch {
      setLogoutState('failed');
    }
  };
  const handleLogout = () => kiemTraRoiTrang(dangXuat, undefined, 'Đăng xuất');

  function dongCanhBaoRoiTrang() {
    yeuCauRoiTrang.huy?.();
    setYeuCauRoiTrang(null);
  }

  if (sessionError) return <main className="mx-auto max-w-lg p-6"><Card>
    <p role="alert">Chưa kiểm tra được phiên đăng nhập.</p>
    <button type="button" className="mt-3 text-brand underline" onClick={() => location.reload()}>Thử lại</button>
  </Card></main>;

  if (user === undefined) return <div className="min-h-screen" aria-busy="true" />;

  if (!user) {
    // Màn demo T1/T2 vẫn mở được khi chưa đăng nhập (dùng khi trình bày).
    if (page && route.startsWith('demo/')) {
      return <main className="mx-auto max-w-5xl p-6">
        <h1 className="mb-5 text-2xl font-bold">{page.title}</h1>
        <DemoPanel />
        <a href="#" className="mt-6 inline-block text-brand">Về trang đăng nhập</a>
      </main>;
    }
    return <><LoginForm onSuccess={handleLogin} />
      <Toast message={passwordNotice} onDismiss={() => setPasswordNotice('')} /></>;
  }

  if (logoutState !== 'idle') {
    const pending = logoutState === 'pending';
    return <main className="mx-auto max-w-lg p-6"><Card>
      <p role="status">{pending ? 'Đang đăng xuất…' : 'Chưa xác nhận được đăng xuất. Vui lòng thử lại trước khi rời quầy.'}</p>
      {!pending && <button type="button" className="mt-3 text-brand underline" onClick={handleLogout}>Thử lại</button>}
    </Card></main>;
  }

  if (!role) {
    return <main className="p-8"><Notice>Tài khoản chưa được gán vai trò hợp lệ. <button className="text-brand underline" onClick={handleLogout}>Đăng xuất</button></Notice></main>;
  }
  if (!route) return null; // đang chuyển tới trang chủ của vai trò

  const allowed = page && (role.pages.some(item => item.id === route) || route.startsWith('demo/'));
  const title = !page ? 'Không tìm thấy trang' : allowed ? page.title : 'Không có quyền truy cập';

  return <>
    <AppShell user={user} role={role} route={route} title={title}
      hidePageHeading={allowed && page.hidePageHeading} headerTitle={allowed ? page.headerTitle : undefined}
      stickyHeader={allowed && page.stickyHeader}
      onLogout={handleLogout} onNavigate={chonTrang}>
      {!page ? <Notice>Trang bạn mở không tồn tại.</Notice>
        : !allowed ? <Notice>Vai trò {user.tenVaiTro} không dùng chức năng này.</Notice>
        : route.startsWith('demo/') ? <DemoPanel />
        : Page ? <Page key={routeWithQuery} user={user} docBanNhap={docBanNhap} />
        : <Notice>Chức năng đang được phát triển.</Notice>}
    </AppShell>
    {yeuCauRoiTrang && (
      <ConfirmDialog open={!sessionExpired} tone="warning" title="Bạn có thay đổi chưa lưu"
        description={yeuCauRoiTrang.description}
        cancelLabel={yeuCauRoiTrang.cancelLabel} confirmLabel={yeuCauRoiTrang.nhanXacNhan}
        onDismiss={dongCanhBaoRoiTrang}
        onConfirm={() => { setYeuCauRoiTrang(null); yeuCauRoiTrang.tiepTuc(); }}>
        <div className="mt-4 flex items-start gap-3 rounded-lg border border-line bg-canvas p-3.5 text-sm">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
            aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-muted">
            <path d="M13.5 5.5H6a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5m-8-1 7-7a1.4 1.4 0 0 1 2 2l-7 7-3 .9z" />
          </svg>
          <div>
            <p className="font-semibold">{yeuCauRoiTrang.title}</p>
            <p className="mt-0.5 text-muted">{yeuCauRoiTrang.summary}</p>
          </div>
        </div>
      </ConfirmDialog>
    )}
    {sessionExpired && (
      <AlertDialog open tone="warning" title="Phiên đăng nhập đã hết"
        description={docBanNhap.current?.hasDraft
          ? 'Đăng nhập lại để tiếp tục. Bản nháp trên trang này sẽ bị bỏ khi bạn đăng nhập lại.'
          : 'Bạn cần đăng nhập lại để tiếp tục làm việc.'}
        actionLabel="Đăng nhập lại" onDismiss={() => setSessionExpired(false)}
        onAction={() => { setSessionExpired(false); setYeuCauRoiTrang(null); setUser(null); }} />
    )}
  </>;
}

createRoot(document.getElementById('root')).render(<ThemeProvider><App /></ThemeProvider>);

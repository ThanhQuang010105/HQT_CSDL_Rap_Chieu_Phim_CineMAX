import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import pages from './pages';
import LoginForm from './components/LoginForm';
import Card from './components/Card';
import AppShell from './layout/AppShell';
import { ROLES, homeOf } from './layout/roles';
import DemoPanel from './pages/demo/DemoPanel';
import { getMe, logout } from './api/auth';
import './styles.css';

const readRoute = () => location.hash.slice(1);

function useHashRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const navigate = () => setRoute(readRoute());
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  return route;
}

function Notice({ children }) {
  return <Card><p className="text-muted">{children}</p></Card>;
}

function App() {
  const [user, setUser] = useState(undefined); // undefined: đang kiểm tra phiên, null: chưa đăng nhập
  const [sessionError, setSessionError] = useState(false);
  const [logoutState, setLogoutState] = useState('idle');
  const route = useHashRoute();
  const role = user && ROLES[user.vaiTro];
  const page = pages.find(item => item.id === route);
  const Page = page?.component;

  useEffect(() => { getMe().then(setUser).catch(() => setSessionError(true)); }, []);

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
  const handleLogout = async () => {
    setLogoutState('pending');
    try {
      await logout();
      setUser(null);
      location.hash = '';
      setLogoutState('idle');
    } catch {
      setLogoutState('failed');
    }
  };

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
    return <LoginForm onSuccess={handleLogin} />;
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

  return <AppShell user={user} role={role} route={route} title={title}
    hidePageHeading={allowed && page.hidePageHeading} headerTitle={allowed ? page.headerTitle : undefined}
    onLogout={handleLogout}>
    {!page ? <Notice>Trang bạn mở không tồn tại.</Notice>
      : !allowed ? <Notice>Vai trò {user.tenVaiTro} không dùng chức năng này.</Notice>
      : route.startsWith('demo/') ? <DemoPanel />
      : Page ? <Page key={route} user={user} />
      : <Notice>Chức năng đang được phát triển.</Notice>}
  </AppShell>;
}

createRoot(document.getElementById('root')).render(<App />);

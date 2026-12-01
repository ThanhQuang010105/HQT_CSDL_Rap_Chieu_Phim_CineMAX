import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import pages from './pages';
import LoginForm from './components/LoginForm';
import DemoPanel from './pages/demo/DemoPanel';
import './styles.css';

function App() {
  const [route, setRoute] = useState(location.hash.slice(1));
  useEffect(() => {
    const navigate = () => setRoute(location.hash.slice(1));
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  const page = pages.find(item => item.id === route);
  const heading = route === 'login' ? 'Đăng nhập' : (page?.title || (route ? 'Không tìm thấy trang' : 'Quầy nhân viên'));
  return <>
    <header className="flex justify-between bg-slate-900 px-6 py-4 text-white"><a className="font-bold" href="#">CineMax</a><a href="#login">Đăng nhập</a></header>
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="mb-5 text-2xl font-bold">{heading}</h1>
      {route === 'login' ? <LoginForm /> : !route ?
        <nav className="grid gap-3 sm:grid-cols-2">{pages.map(item =>
          <a key={item.id} className="rounded border p-3 hover:bg-slate-50" href={'#' + item.id}>{item.title}</a>)}</nav>
        : route.startsWith('demo/') && page ? <DemoPanel /> : page && <p className="text-slate-600">Chức năng đang được phát triển.</p>}
      {route && <a href="#" className="mt-6 inline-block text-blue-700">Về trang chủ</a>}
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);

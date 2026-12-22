import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import { HeaderActionsContext } from './HeaderActions';
import { homeOf } from './roles';
import ThemeSwitcher from '../theme/ThemeSwitcher';

/* ---------- Tiện ích hiển thị ---------- */
const THU = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const two = n => String(n).padStart(2, '0');
export const formatNgay = d => `${THU[d.getDay()]}, ${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;

function useToday() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const sidebarPreference = 'cinemax.staff.sidebar.collapsed';

function readSidebarPreference() {
  try { return localStorage.getItem(sidebarPreference) === 'true'; }
  catch { return false; }
}

function MobileMenu({ onClose, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog id="staff-mobile-menu" ref={ref} aria-label="Menu nhân viên"
    className="staff-mobile-menu fixed inset-y-0 left-0 right-auto m-0 h-[100dvh] max-h-none max-w-none overflow-hidden bg-navy p-0 backdrop:bg-ink/40"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    {children}
  </dialog>;
}

/* ---------- Header + khung nội dung ---------- */
export default function AppShell({ user, role, route, title, hidePageHeading, headerTitle, stickyHeader, onLogout, onNavigate, children }) {
  const [openRoute, setOpenRoute] = useState(null);
  const [collapsed, setCollapsed] = useState(readSidebarPreference);
  if (openRoute !== null && openRoute !== route) setOpenRoute(null);
  const open = openRoute === route;
  const close = () => setOpenRoute(null);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = event => { if (event.matches) setOpenRoute(null); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(sidebarPreference, String(next)); }
    catch { /* The sidebar still works when storage is blocked. */ }
  }
  const [headerActions, setHeaderActions] = useState(null);
  const now = useToday();

  const tenRap = role.showCumRap && user.tenCumRap ? user.tenCumRap : 'CineMax';

  return <div className="staff-shell flex min-h-screen">
    <div className={'sticky top-0 hidden h-dvh shrink-0 overflow-hidden motion-safe:transition-[width] motion-safe:duration-200 md:block ' +
      (collapsed ? 'w-[72px]' : 'w-[216px]')}>
      <Sidebar user={user} role={role} route={route} collapsed={collapsed}
        onToggle={toggleSidebar} onLogout={onLogout} onNavigate={onNavigate} />
    </div>
    {open && <MobileMenu onClose={close}>
      <Sidebar user={user} role={role} route={route} onClose={close} onLogout={() => { close(); onLogout(); }} onNavigate={(event, id) => {
        onNavigate(event, id);
        if (event.defaultPrevented) close();
      }} />
    </MobileMenu>}

    <div className="flex min-w-0 flex-1 flex-col">
      <header data-pinned-staff-header={stickyHeader ? '' : undefined}
        className={`staff-topbar flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-4 md:px-8 ${stickyHeader ? 'sticky top-0 z-10' : ''}`}>
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={() => setOpenRoute(route)} aria-label="Mở menu"
            aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? 'staff-mobile-menu' : undefined}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand md:hidden">
            <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <div className="min-w-0 leading-tight">
            <p className={`truncate font-semibold text-ink ${headerTitle ? 'text-base' : 'text-sm'}`}>{headerTitle || tenRap}</p>
            <p className={`truncate text-[13px] text-muted ${headerTitle ? 'mt-0.5' : 'mt-[5px]'}`}>{headerTitle ? tenRap : role.headerSub}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <time dateTime={now.toISOString()} className="shrink-0 text-[13px] text-muted">{formatNgay(now)}</time>
          <ThemeSwitcher />
          <div ref={setHeaderActions} className="staff-header-actions empty:hidden" />
        </div>
      </header>

      <main className="staff-main flex-1 px-4 pb-10 pt-2 md:px-8">
        {!hidePageHeading && (
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-8 text-[13px] text-muted">
              <li><a href={'#' + homeOf(role)} onClick={event => onNavigate(event, homeOf(role))}
                className="text-brand hover:underline">{role.breadcrumb}</a></li>
              <li aria-current="page"><span aria-hidden="true" className="mr-2">/</span>{title}</li>
            </ol>
          </nav>
        )}
        <h1 className={hidePageHeading ? 'sr-only' : 'mb-3 mt-1 text-3xl font-bold leading-tight tracking-tight text-ink'}>{title}</h1>
        <HeaderActionsContext.Provider value={headerActions}>{children}</HeaderActionsContext.Provider>
      </main>
    </div>
  </div>;
}

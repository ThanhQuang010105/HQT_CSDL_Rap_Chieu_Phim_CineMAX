import React, { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { HeaderActionsContext } from './HeaderActions';
import { menuOf, homeOf } from './roles';

/* ---------- Tiện ích hiển thị ---------- */
const THU = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const two = n => String(n).padStart(2, '0');
export const formatNgay = d => `${THU[d.getDay()]}, ${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;

// Chữ viết tắt trong avatar: chữ cái đầu của hai từ cuối (tên đệm + tên), vd "Nguyễn Minh Anh" -> "MA".
export function initials(hoTen) {
  const words = hoTen.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  return words.slice(-2).map(w => Array.from(w)[0]).join('').toUpperCase() || '?';
}

function useToday() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/* ---------- Sidebar ---------- */
function Logo() {
  return <img src="/cinemax-logo.svg" alt="CineMax" width="160" height="30"
    className="block h-auto w-full max-w-[160px]" />;
}

function Sidebar({ user, role, route, onLogout, onNavigate }) {
  return <aside className="flex h-full w-[208px] flex-col bg-navy text-navy-text">
    <div className="px-6 pt-[26px]"><Logo /></div>

    <p className="px-6 pb-[18px] pt-[36px] text-xs font-bold uppercase tracking-[0.04em] text-navy-text">{role.section}</p>

    <nav aria-label={role.section} className="flex flex-col gap-1 px-3">
      {menuOf(role).map(item => {
        const active = item.id === route;
        return <a key={item.id} href={'#' + item.id} onClick={event => onNavigate(event, item.id)} aria-current={active ? 'page' : undefined}
          className={'relative flex min-h-11 items-center gap-[14px] rounded-lg py-2 pl-[14px] pr-3 text-sm leading-tight outline-none transition-colors focus-visible:ring-2 focus-visible:ring-navy-accent '
            + (active ? 'bg-navy-active font-semibold text-white' : 'hover:bg-navy-active/50 hover:text-white')}>
          {active && <span className="absolute inset-y-0 left-0 w-[3px] rounded-l-lg bg-navy-accent" />}
          <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
          <span>{item.title}</span>
        </a>;
      })}
    </nav>

    <div className="mt-auto px-6 pb-6">
      <div className="border-t border-navy-line pt-6">
        <div className="flex items-center gap-[10px]">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-line text-xs font-bold text-white" aria-hidden="true">{initials(user.hoTen)}</span>
          <div className="min-w-0 leading-tight">
            <p className="break-words text-[13px] font-semibold text-white">{user.hoTen}</p>
            <p className="mt-[3px] truncate text-[13px]">{user.tenVaiTro}</p>
          </div>
        </div>
        <button type="button" onClick={onLogout}
          className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-navy-line text-[13px] font-semibold transition-colors hover:bg-navy-active hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-accent">
          <Icon name="logout" className="h-4 w-4" />Đăng xuất
        </button>
      </div>
    </div>
  </aside>;
}

/* ---------- Header + khung nội dung ---------- */
export default function AppShell({ user, role, route, title, hidePageHeading, headerTitle, stickyHeader, onLogout, onNavigate, children }) {
  const [open, setOpen] = useState(false);
  const [headerActions, setHeaderActions] = useState(null);
  const now = useToday();
  const close = () => setOpen(false);
  useEffect(close, [route]);

  const tenRap = role.showCumRap && user.tenCumRap ? user.tenCumRap : 'CineMax';

  return <div className="flex min-h-screen">
    {/* Sidebar cố định từ màn hình md; nhỏ hơn thì trượt ra khi bấm nút menu */}
    <div className={'fixed inset-y-0 left-0 z-30 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 md:shrink-0 ' + (open ? 'translate-x-0' : '-translate-x-full')}>
      <Sidebar user={user} role={role} route={route} onLogout={onLogout} onNavigate={(event, id) => {
        onNavigate(event, id);
        if (id === route) close();
      }} />
    </div>
    {open && <div className="fixed inset-0 z-20 bg-ink/40 md:hidden" onClick={close} aria-hidden="true" />}

    <div className="flex min-w-0 flex-1 flex-col">
      <header data-pinned-staff-header={stickyHeader ? '' : undefined}
        className={`flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-4 md:px-8 ${stickyHeader ? 'sticky top-0 z-10' : ''}`}>
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={() => setOpen(true)} aria-label="Mở menu"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink md:hidden"><Icon name="menu" className="h-5 w-5" /></button>
          <div className="min-w-0 leading-tight">
            <p className={`truncate font-semibold text-ink ${headerTitle ? 'text-base' : 'text-sm'}`}>{headerTitle || tenRap}</p>
            <p className={`truncate text-[13px] text-muted ${headerTitle ? 'mt-0.5' : 'mt-[5px]'}`}>{headerTitle ? tenRap : role.headerSub}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <time dateTime={now.toISOString()} className="shrink-0 text-[13px] text-muted">{formatNgay(now)}</time>
          <div ref={setHeaderActions} className="staff-header-actions empty:hidden" />
        </div>
      </header>

      <main className="flex-1 px-4 pb-10 pt-2 md:px-8">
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

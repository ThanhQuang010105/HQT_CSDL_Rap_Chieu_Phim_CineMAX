import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import Tooltip from '../components/ui/Tooltip';
import { menuOf } from './roles';
import { sidebarIcons } from './sidebarIcons';

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold';
const interaction = 'rounded-lg transition-colors duration-150 motion-reduce:transition-none ' + focusRing;
const iconStyle = 'h-5 w-5 shrink-0';
const iconProps = { strokeWidth: 1.75, 'aria-hidden': true };
const iconButton = 'grid h-11 w-11 shrink-0 place-items-center text-sidebar-icon hover:bg-sidebar-active hover:text-white ' + interaction;

function initials(hoTen) {
  const words = hoTen.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  return words.slice(-2).map(w => Array.from(w)[0]).join('').toUpperCase() || '?';
}

export default function Sidebar({ user, role, route, collapsed = false, onToggle, onClose, onLogout, onNavigate }) {
  const [hint, setHint] = useState(null);
  const mobile = !!onClose;
  const profile = [user.hoTen, user.tenVaiTro].filter(Boolean).join(' · ');
  const ToggleIcon = mobile ? X : collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = mobile ? 'Đóng menu' : collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar';
  const itemLayout = 'flex h-11 items-center py-1 text-sm font-medium leading-tight ' +
    (collapsed ? 'justify-center px-2' : 'gap-3 px-2.5');
  const inactive = 'text-sidebar-text hover:bg-sidebar-active/70 hover:text-white';

  function showHint(event, label) {
    const { right, top, height } = event.currentTarget.getBoundingClientRect();
    setHint({ label, left: right + 8, top: top + height / 2 });
  }

  function hintEvents(label, enabled = collapsed) {
    if (!enabled) return {};
    return {
      onMouseEnter: event => showHint(event, label),
      onFocus: event => showHint(event, label),
      onMouseLeave: event => { if (document.activeElement !== event.currentTarget) setHint(null); },
      onBlur: event => { if (!event.currentTarget.matches(':hover')) setHint(null); },
      onKeyDown: event => { if (event.key === 'Escape') setHint(null); },
    };
  }

  return <aside className={'staff-sidebar flex h-full min-h-0 flex-col overflow-hidden bg-navy text-sidebar-text ' +
    (collapsed ? 'w-[72px]' : 'w-[216px]')}>
    <div className={'flex shrink-0 items-center gap-1 px-3 pb-3 pt-4 ' + (collapsed ? 'flex-col' : 'justify-between')}>
      {collapsed
        ? <img src="/cinemax-favicon.svg" alt="CineMax" width="32" height="32" className="mb-1 block h-8 w-8" />
        : <img src="/cinemax-logo.svg" alt="CineMax" width="160" height="30" className="block h-auto w-full min-w-0 max-w-[148px]" />}
      <button type="button" autoFocus={mobile} aria-label={toggleLabel}
        aria-expanded={mobile ? undefined : !collapsed} aria-controls={mobile ? undefined : 'staff-sidebar-menu'}
        className={iconButton} {...(mobile ? {} : hintEvents(toggleLabel, true))}
        onClick={() => { setHint(null); (onClose ?? onToggle)(); }}>
        <ToggleIcon className={iconStyle} {...iconProps} />
      </button>
    </div>
    {!collapsed && <p className="px-6 pb-3 pt-2 text-[11px] font-medium uppercase tracking-[0.06em]">{role.section}</p>}
    <nav id={mobile ? undefined : 'staff-sidebar-menu'} aria-label={role.section}
      className={'flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-1 ' + (collapsed ? 'staff-sidebar-rail' : '')}
      onScroll={() => setHint(null)}>
      {menuOf(role).map(item => {
        const active = item.id === route;
        const MenuIcon = sidebarIcons[item.id];
        return <a key={item.id} href={'#' + item.id} onClick={event => { setHint(null); onNavigate(event, item.id); }}
          aria-current={active ? 'page' : undefined} aria-label={collapsed ? item.title : undefined}
          {...hintEvents(item.title)}
          className={itemLayout + ' shrink-0 ' + interaction + ' ' + (active ? 'bg-sidebar-active text-white' : inactive)}>
          {MenuIcon && <MenuIcon className={iconStyle + (active ? ' text-gold' : ' text-sidebar-icon')} {...iconProps} />}
          {!collapsed && <span>{item.title}</span>}
        </a>;
      })}
    </nav>
    <div className={'shrink-0 px-3 pb-4 pt-3 ' + (collapsed ? '' : 'sm:pb-6')}>
      <div className="border-t border-navy-line pt-3">
        <div className={'flex min-h-11 items-center ' + (collapsed ? 'justify-center rounded-lg ' + focusRing : 'gap-3 px-3')}
          tabIndex={collapsed ? 0 : undefined} role={collapsed ? 'group' : undefined}
          aria-label={collapsed ? profile : undefined} {...hintEvents(profile)}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sidebar-active text-xs font-semibold text-white"
            aria-hidden="true">{initials(user.hoTen)}</span>
          {!collapsed && <div className="min-w-0 leading-tight">
            <p className="truncate text-[13px] font-semibold text-white" title={user.hoTen}>{user.hoTen}</p>
            <p className="mt-1 truncate text-[13px]" title={user.tenVaiTro}>{user.tenVaiTro}</p>
          </div>}
        </div>
        <button type="button" onClick={onLogout} aria-label={collapsed ? 'Đăng xuất' : undefined}
          {...hintEvents('Đăng xuất')}
          className={itemLayout + ' mt-1 w-full ' + interaction + ' ' + inactive}>
          <LogOut className={iconStyle + ' text-sidebar-icon'} {...iconProps} />
          {!collapsed && <span>Đăng xuất</span>}
        </button>
      </div>
    </div>
    {hint && createPortal(
      <Tooltip aria-hidden="true" className="pointer-events-none fixed z-40 max-w-[min(16rem,65vw)] border border-navy-line !shadow-none"
        style={{ left: hint.left, top: 'clamp(36px, ' + hint.top + 'px, calc(100dvh - 36px))', transform: 'translateY(-50%)' }}>
        {hint.label}
      </Tooltip>, document.body)}
  </aside>;
}

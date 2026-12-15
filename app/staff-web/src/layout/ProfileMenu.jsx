import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronsUpDown, KeyRound, LogOut } from 'lucide-react';
import ChangePasswordDialog from '../components/ChangePasswordDialog';

function initials(name) {
  return name.normalize('NFC').trim().split(/\s+/).filter(Boolean).slice(-2)
    .map(word => Array.from(word)[0]).join('').toUpperCase() || '?';
}

export default function ProfileMenu({ user, collapsed, onLogout }) {
  const [open, setOpen] = useState(false);
  const [changePassword, setChangePassword] = useState(false);
  const wrapper = useRef(null);
  const trigger = useRef(null);
  const menu = useRef(null);
  const id = useId();
  const close = () => { setOpen(false); trigger.current?.focus(); };
  useLayoutEffect(() => {
    if (!open) return;
    const element = menu.current;
    const position = () => {
      const box = trigger.current.getBoundingClientRect();
      element.style.left = Math.min(box.left, window.innerWidth - element.offsetWidth - 12) + 'px';
      element.style.bottom = (window.innerHeight - box.top + 8) + 'px';
    };
    element.showPopover();
    position();
    window.addEventListener('resize', position);
    return () => { element.hidePopover(); window.removeEventListener('resize', position); };
  }, [open, collapsed]);
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector('button')?.focus();
    const outside = event => { if (!wrapper.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  function keys(event) {
    if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); close(); }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const items = [...menu.current.querySelectorAll('button')];
      const current = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    }
  }
  const action = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-sidebar-text transition-colors duration-150 hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold';
  return <>
    <div ref={wrapper} className="relative" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button ref={trigger} type="button" aria-label={'Tài khoản ' + user.hoTen} aria-haspopup="menu"
        aria-expanded={open} aria-controls={open ? id : undefined} title={collapsed ? user.hoTen : undefined}
        onClick={() => setOpen(prev => !prev)}
        onKeyDown={event => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }}
        className={'flex min-h-12 w-full items-center rounded-lg py-2 text-left transition-colors duration-150 hover:bg-sidebar-active focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ' +
          (collapsed ? 'justify-center' : 'gap-3 px-2')}>
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sidebar-active text-xs font-semibold text-white">{initials(user.hoTen)}</span>
        {!collapsed && <>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-semibold text-white">{user.hoTen}</span>
            <span className="mt-1 block truncate text-xs text-sidebar-text">{user.tenVaiTro}</span>
          </span>
          <ChevronsUpDown size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sidebar-icon" />
        </>}
      </button>
      {open && <div ref={menu} popover="manual" id={id} role="menu" aria-label="Tài khoản cá nhân" onKeyDown={keys}
        className="fixed inset-auto m-0 w-[min(272px,calc(100vw-24px))] rounded-xl border-0 bg-[#2C303E] p-2 text-white shadow-lg motion-safe:animate-[profile-menu-in_150ms_ease-out]">
        <div className="mb-1 border-b border-white/10 px-3 pb-3 pt-2">
          <p className="truncate text-sm font-semibold">{user.hoTen}</p>
          <p className="mt-1 text-xs text-sidebar-text">{user.tenVaiTro}</p>
        </div>
        <button type="button" role="menuitem" className={action}
          onClick={() => { setOpen(false); setChangePassword(true); }}>
          <KeyRound size={18} strokeWidth={1.75} aria-hidden="true" />Đổi mật khẩu
        </button>
        <button type="button" role="menuitem" className={action} onClick={() => { close(); onLogout(); }}>
          <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />Đăng xuất
        </button>
      </div>}
    </div>
    {changePassword && <ChangePasswordDialog returnFocusRef={trigger} onClose={() => setChangePassword(false)} />}
  </>;
}

import React, { useEffect, useId, useRef } from 'react';
import './movieWorkspace.css';

export default function MoviePopover({ label, trigger, triggerClass, menu = false, children }) {
  const id = useId();
  const button = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    const element = panel.current;
    const anchor = button.current;
    function position() {
      if (!element.matches(':popover-open')) return;
      const bounds = anchor.getBoundingClientRect();
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      if (bounds.bottom <= 0 || bounds.top >= height) {
        element.hidePopover();
        return;
      }
      const gap = 6;
      const edge = 8;
      const below = height - bounds.bottom - edge - gap;
      const above = bounds.top - edge - gap;
      const flip = element.scrollHeight + 2 > below && above > below;
      element.style.maxHeight = Math.max(1, flip ? above : below) + 'px';
      const left = Math.min(width - element.offsetWidth - edge, bounds.right - element.offsetWidth);
      element.style.left = Math.max(edge, left) + 'px';
      element.style.top = (flip ? bounds.top - gap - element.offsetHeight : bounds.bottom + gap) + 'px';
    }
    function onToggle(event) {
      const open = event.newState === 'open';
      anchor.setAttribute('aria-expanded', String(open));
      if (!open) {
        stopPositioning();
        return;
      }
      position();
      window.addEventListener('resize', position);
      window.addEventListener('scroll', position, true);
      element.querySelector(menu ? '[role="menuitem"]' : 'select, input')?.focus({ preventScroll: true });
    }
    function stopPositioning() {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    }
    element.addEventListener('toggle', onToggle);
    return () => {
      element.removeEventListener('toggle', onToggle);
      stopPositioning();
    };
  }, [menu]);

  function keyDown(event) {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!menu || !keys.includes(event.key)) return;
    event.preventDefault();
    const items = [...panel.current.querySelectorAll('[role="menuitem"]')];
    const current = items.indexOf(document.activeElement);
    let next = 0;
    if (event.key === 'End') next = items.length - 1;
    if (event.key === 'ArrowDown') next = (current + 1) % items.length;
    if (event.key === 'ArrowUp') next = (current - 1 + items.length) % items.length;
    items[next]?.focus();
  }

  return <>
    <button type="button" ref={button} popoverTarget={id} aria-label={label} aria-expanded={false} aria-controls={id} title={label}
      aria-haspopup={menu ? 'menu' : 'dialog'} className={triggerClass}
      onKeyDown={event => {
        if (menu && event.key === 'ArrowDown') {
          event.preventDefault();
          panel.current.showPopover();
        }
      }}>{trigger}</button>
    <div ref={panel} id={id} popover="auto" role={menu ? 'menu' : 'dialog'} aria-label={label}
      className="movie-ui-popover" onKeyDown={keyDown}>
      {children(() => panel.current.hidePopover())}
    </div>
  </>;
}

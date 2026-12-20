import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LoginDialog, useSession } from '../features/auth/Session';
import { useBooking } from '../features/booking/BookingState';
import './customerHeader.css';
import CinemaPicker from './CinemaPicker';
import CustomerFooter from './CustomerFooter';

function HeaderSearch({ initialQuery, onSubmit }) {
  const [draft, setDraft] = useState(initialQuery);
  return <form className="header-search" role="search" aria-label="Tìm phim" onSubmit={onSubmit}>
    <label className="sr-only" htmlFor="home-movie-search">Tìm phim</label>
    <input id="home-movie-search" name="query" type="search" placeholder="Tìm tên phim"
      value={draft} onChange={event => setDraft(event.target.value)} />
    <button type="submit" aria-label="Tìm phim"><svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg></button>
  </form>;
}

export default function CustomerLayout() {
  const [loginOpen, setLoginOpen] = useState(false);
  const [error, setError] = useState('');
  const { member, signOut } = useSession();
  const { booking } = useBooking();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const details = useRef(null);
  const header = useRef(null);
  const main = useRef(null);
  const accountTrigger = useRef(null);
  const accountCloseTimer = useRef(null);
  const accountOpenedByHover = useRef(false);
  const bookingPages = /^\/(dat-ve|bap-nuoc-kem|thanh-toan|ve)\//;
  const step = ['dat-ve', 'bap-nuoc-kem', 'thanh-toan', 've'].indexOf(location.pathname.split('/')[1]);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (header.current) document.documentElement.style.setProperty('--customer-header-height', header.current.getBoundingClientRect().height + 'px');
    });
    if (header.current) observer.observe(header.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    clearTimeout(accountCloseTimer.current);
    if (details.current) details.current.open = false;
    accountOpenedByHover.current = false;
  }, [location.pathname, location.search]);
  useEffect(() => {
    function outside(event) {
      if (!details.current?.contains(event.target)) {
        clearTimeout(accountCloseTimer.current);
        if (details.current) details.current.open = false;
        accountOpenedByHover.current = false;
      }
    }
    document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('pointerdown', outside); clearTimeout(accountCloseTimer.current); };
  }, []);

  function closeMenu() {
    clearTimeout(accountCloseTimer.current);
    accountOpenedByHover.current = false;
    if (details.current) details.current.open = false;
  }
  function hoverAccount(event) {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(accountCloseTimer.current);
    if (details.current && !details.current.open) {
      details.current.open = true;
      accountOpenedByHover.current = true;
    }
  }
  function leaveAccount(event) {
    if (event.pointerType !== 'mouse') return;
    accountCloseTimer.current = setTimeout(() => {
      if (details.current?.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
      closeMenu();
    }, 180);
  }
  function search(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('query').trim();
    navigate(query ? '/?' + new URLSearchParams({ tim: query }) : '/');
  }
  async function logOut() {
    closeMenu();
    setError('');
    try { await signOut(); navigate('/'); }
    catch (failure) { setError(failure.message); }
  }

  return <>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <header className="masthead" ref={header}><div className="mast-inner">
      <Link className="wordmark" to="/" aria-label="CineMax · Trang chủ"><img className="brand-logo" src="/cinemax-logo.svg" alt="CineMax" width="160" height="30" /></Link>
      <nav className="main-nav" aria-label="Điều hướng chính">
        <NavLink className="nav-link quick-trigger header-booking-action" to="/#dat-ve-nhanh" end><svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><g transform="rotate(19 12 12)"><path d="M7 3h10v5a3 3 0 0 0 0 6v7H7v-7a3 3 0 0 0 0-6z"/><path d="M10 17h4m-4-2h4"/></g></svg>Đặt vé ngay</NavLink>
        <NavLink className="nav-link snack-trigger header-booking-action" to="/bap-nuoc"><svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h16l-2.8 13H6.8L4 9Zm5 3 1 8m5-8-1 8M5 9c0-2 1-3 3-3 0-2 2-3 4-2 2-1 4 0 4 2 2 0 3 1 3 3"/></svg>Đặt bắp nước</NavLink>
      </nav>
      <HeaderSearch key={params.get('tim') || ''} initialQuery={params.get('tim') || ''} onSubmit={search} />
      <div className="header-account"><details className="account-menu" id="account-menu" ref={details}
        onPointerEnter={hoverAccount} onPointerLeave={leaveAccount}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) closeMenu(); }}
        onKeyDown={event => { if (event.key === 'Escape') { closeMenu(); accountTrigger.current?.focus(); } }}>
        <summary className="account-trigger" id="account-trigger" ref={accountTrigger}
          onClick={event => { if (event.detail > 0 && accountOpenedByHover.current && details.current?.open) { event.preventDefault(); accountOpenedByHover.current = false; } }}>
          <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9" r="2.8" /><path d="M6.5 17a6 6 0 0 1 11 0" /></svg>
          {member ? <span id="user-logged-view"><span id="user-name-text">{member.hoTen}</span></span> : <span id="user-guest-view">Tài khoản</span>}
          <svg className="ico account-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </summary>
        <div className="account-dropdown">
          <div className="account-links">
            {(member || booking) && <Link id="nav-cart" className="nav-link" to="/gio-hang" onClick={closeMenu}>Giỏ hàng</Link>}
            {member ? <><Link id="nav-mytickets" className="nav-link" to="/ve-cua-toi" onClick={closeMenu}>Vé của tôi</Link>
              <Link className="nav-link" to="/ho-so" onClick={closeMenu}><svg className="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3Z"/></svg>Thông tin cá nhân</Link></>
              : <Link id="nav-guest-lookup" className="nav-link" to="/tra-cuu-ve" onClick={closeMenu}>Tra cứu vé</Link>}
          </div>
          {member ? <button className="account-signout" onClick={logOut}><svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H4v16h5m6-13 5 5-5 5m-7-5h12"/></svg>Đăng xuất</button>
            : <button className="account-signin" onClick={() => { closeMenu(); setLoginOpen(true); }}>Đăng nhập tài khoản</button>}
        </div>
      </details></div>
    </div>
      <nav className="header-cinema-nav" aria-label="Rạp và lịch chiếu">
        <CinemaPicker />
        <NavLink className="header-cinema-button" to="/lich-chieu">
          <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2" />
          </svg>
          Lịch chiếu
        </NavLink>
      </nav>
    </header>
    {bookingPages.test(location.pathname) && !/^\/(thanh-toan|ve)\//.test(location.pathname) && <nav className="stepper-bar visible" aria-label="Tiến độ đặt vé">
      {['Chọn ghế', 'Bắp nước', 'Thanh toán', 'Nhận vé'].map((name, index) => <React.Fragment key={name}>
        {index > 0 && <span className="step-divider" />}
        <span className={'step-item' + (index === step ? ' active' : '')} aria-current={index === step ? 'step' : undefined}><span className="step-num">{index + 1}</span>{name}</span>
      </React.Fragment>)}
    </nav>}
    <main id="main-content" className={location.pathname === '/bap-nuoc' ? 'standalone-concessions-main' : undefined} tabIndex={-1} ref={main}>
      {error && <p role="alert" className="field-error">{error}</p>}
      <Outlet />
    </main>
    <CustomerFooter />
    {loginOpen && <LoginDialog onClose={() => setLoginOpen(false)} />}
  </>;
}

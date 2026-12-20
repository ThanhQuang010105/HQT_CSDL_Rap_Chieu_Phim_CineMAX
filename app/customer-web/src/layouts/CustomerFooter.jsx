import React from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../features/auth/Session';
import './customerFooter.css';

export default function CustomerFooter() {
  const { member } = useSession();
  const groups = [
    ['Khám phá', [
      ['Phim đang chiếu', '/phim'], ['Phim sắp chiếu', '/phim-sap-chieu'],
      ['Hệ thống rạp', '/he-thong-rap'],
    ]],
    ['Hỗ trợ', [
      ['Hướng dẫn đặt vé', '/thong-tin/huong-dan-dat-ve'],
      ['Câu hỏi thường gặp', '/thong-tin/cau-hoi-thuong-gap'],
      ['Chính sách đặt vé', '/thong-tin/chinh-sach-dat-ve'],
    ]],
    ['Tài khoản', [
      ...(!member ? [['Đăng nhập / Đăng ký', '/dang-nhap']] : []),
      ['Lịch sử đặt vé', member ? '/ve-cua-toi' : '/tra-cuu-ve'],
      ['Thông tin cá nhân', member ? '/ho-so' : '/dang-nhap'],
    ]],
    ['Về dự án', [
      ['Giới thiệu CineMax', '/thong-tin/gioi-thieu'],
      ['Thông tin đồ án', '/thong-tin/do-an'],
      ['Nhóm thực hiện', '/thong-tin/nhom-thuc-hien'],
    ]],
  ];
  return <footer className="customer-footer" aria-label="Thông tin CineMax">
    <div className="customer-footer-inner">
      <div className="customer-footer-brand">
        <Link to="/" aria-label="CineMax · Về trang chủ"><img src="/cinemax-logo.svg" alt="CineMax" width="180" height="34" /></Link>
        <p className="customer-footer-slogan">Chạm cảm xúc, trọn thước phim</p>
        <div className="customer-footer-actions">
          <Link className="customer-footer-book cinema-cta" to="/#dat-ve-nhanh">Đặt vé</Link>
          <Link className="customer-footer-snacks cinema-cta" to="/bap-nuoc">Đặt bắp nước</Link>
        </div>
        <div className="customer-footer-socials" aria-label="Mạng xã hội">
          <svg role="img" aria-label="Facebook" viewBox="0 0 24 24"><path fill="currentColor" d="M24 12a12 12 0 1 0-13.875 11.855V15.47H7.078V12h3.047V9.356c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953h-1.513c-1.49 0-1.956.925-1.956 1.874V12h3.328l-.532 3.469h-2.796v8.386A12 12 0 0 0 24 12Z" /></svg>
          <svg role="img" aria-label="YouTube" viewBox="0 0 24 24"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" /></svg>
          <svg role="img" aria-label="TikTok" viewBox="0 0 28 28"><circle cx="14" cy="14" r="14" fill="currentColor" /><path className="customer-footer-icon-cutout" d="M16.5 5c.3 2.8 1.8 4.3 4.5 4.6v3.2a10 10 0 0 1-4.5-1.4v7a5.5 5.5 0 1 1-5-5.5v3.3a2.3 2.3 0 1 0 1.7 2.2V5Z" /></svg>
          <svg role="img" aria-label="Zalo" viewBox="0 0 28 28"><rect x="1" y="1" width="26" height="26" rx="4" fill="currentColor" /><path className="customer-footer-icon-cutout" d="M6 5h16v13H12l-5 4 1-4H6Z" fill="none" strokeWidth="1" /><text x="14" y="15" textAnchor="middle" className="customer-footer-icon-cutout" fontFamily="Arial, sans-serif" fontSize="8" fontWeight="700">Zalo</text></svg>
        </div>
        <p className="customer-footer-language">Ngôn ngữ:
          <span><svg role="img" aria-label="Tiếng Việt" viewBox="0 0 30 30"><circle cx="15" cy="15" r="15" fill="#ed001b" /><path fill="#ffeb00" d="m15 5 2.4 7.3h7.7l-6.2 4.5 2.4 7.3-6.3-4.5-6.3 4.5 2.4-7.3-6.2-4.5h7.7Z" /></svg>VN</span>
        </p>
      </div>
      <nav className="customer-footer-nav" aria-label="Liên kết cuối trang">
        {groups.map(([title, links], index) => <section key={title} aria-labelledby={'footer-group-' + index}>
          <h2 id={'footer-group-' + index}>{title}</h2>
          <ul>{links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}</ul>
        </section>)}
      </nav>
      <div className="customer-footer-bottom">
        <p>© {new Date().getFullYear()} CineMax <span aria-hidden="true">—</span> Student Project</p>
        <p>Website được phát triển phục vụ mục đích học tập và nghiên cứu.</p>
      </div>
    </div>
  </footer>;
}

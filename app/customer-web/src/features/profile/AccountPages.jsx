import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LoginDialog, useSession } from '../auth/Session';

export function LoginPage() {
  const { member } = useSession();
  const navigate = useNavigate();
  if (member) return <Navigate to="/ho-so" replace />;
  return <section className="view-panel active"><LoginDialog onClose={() => navigate('/', { replace: true })} /></section>;
}

export function Profile() {
  const { member } = useSession();
  if (member === undefined) return <section className="view-panel active"><p role="status">Đang kiểm tra phiên đăng nhập…</p></section>;
  if (!member) return <Navigate to="/dang-nhap" replace />;
  return <section className="view-panel active"><div className="surface">
    <h1>Hồ sơ khách hàng</h1><p>{member.hoTen}</p>
    {member.email && <p>{member.email}</p>}
    {(member.soDienThoai || member.dienThoai) && <p>{member.soDienThoai || member.dienThoai}</p>}
    <Link className="btn-action btn-primary" to="/ve-cua-toi">Vé của tôi</Link>
  </div></section>;
}

export function Registration() {
  return <section className="view-panel active"><div className="surface"><h1>Đăng ký tài khoản</h1>
    <p>Vui lòng liên hệ quầy CineMax để được hỗ trợ đăng ký tài khoản.</p>
    <Link className="btn-action btn-ghost" to="/dang-nhap">Đăng nhập</Link>
  </div></section>;
}

export function StandaloneConcessions() {
  return <section className="view-panel active"><div className="surface"><h1>Đặt bắp nước</h1>
    <p>Bạn có thể chọn sản phẩm và combo bắp nước sau khi giữ ghế cho suất chiếu.</p>
    <Link className="btn-action btn-primary" to="/">Chọn suất chiếu</Link>
  </div></section>;
}


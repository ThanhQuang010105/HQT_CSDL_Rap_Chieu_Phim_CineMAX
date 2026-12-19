import React, { useState } from 'react';
import { ArrowLeft, Pencil, UserRound } from 'lucide-react';
import { dialogSecondary } from '../../../components/ui/Dialog';
import { CinemaImage, CinemaMenu, CinemaSetupProgress } from './CinemaShared';
import CinemaActivityTimeline from './CinemaActivityTimeline';
import CinemaRooms from './CinemaRooms';

const displayDate = value => value ? new Date(value).toLocaleDateString('vi-VN') : 'Chưa cập nhật';
export default function CinemaDetailPage({ item, onBack, onEdit, onStatus, docBanNhap, onUpdated, initialTab = 'Tổng quan' }) {
  const [tab, setTab] = useState(initialTab);
  const staff = Array.isArray(item.nhanVien) ? item.nhanVien : [];
  const history = Array.isArray(item.lichSu) ? item.lichSu : [];
  return <>
    <button className={dialogSecondary + ' cinema-back-link'} onClick={onBack}><ArrowLeft size={16} className="mr-2" />Danh sách cụm rạp</button>
    <header className="cinema-detail-heading"><div><h1>{item.tenCumRap}</h1><p className="text-muted">{item.diaChi} · {item.thanhPho}</p></div>
      <div className="cinema-actions"><button className={dialogSecondary} onClick={() => onEdit(item)}><Pencil size={16} className="mr-2" />Chỉnh sửa</button>
        <CinemaMenu item={item} onEdit={onEdit} onStatus={onStatus} /></div></header>
    <nav className="cinema-tabs" aria-label="Thông tin cụm rạp">{['Tổng quan', 'Cơ sở vật chất', 'Nhân sự', 'Lịch sử hoạt động'].map(name =>
      <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => setTab(name)}>{name}</button>)}</nav>
    {tab === 'Tổng quan' && <div className="cinema-detail-grid"><section className="cinema-panel cinema-overview"><CinemaImage item={item} className="cinema-detail-image" />
      <h2>Địa chỉ và liên hệ</h2><dl className="cinema-facts">{[['Tỉnh / thành', item.thanhPho], ['Địa chỉ', item.diaChi],
        ['Điện thoại', item.dienThoai], ['Email', item.email], ['Ngày khai trương', displayDate(item.ngayKhaiTruong)]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd className={value == null || value === 'Chưa cập nhật' ? 'text-muted' : ''}>{value ?? 'Chưa cập nhật'}</dd></div>)}</dl>
      <h2 className="cinema-capacity-heading">Quy mô vận hành</h2><dl className="cinema-capacity">{[['Phòng chiếu', item.soPhong], ['Phòng sẵn sàng có ghế', item.soPhongSanSang],
        ['Tổng số ghế', item.soGhe], ['Nhân viên đang làm', item.soNhanVien]].map(([label, value]) => <div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl>
    </section><aside className="cinema-detail-aside" aria-label="Quản lý và vận hành">
      <section className="cinema-panel"><h2>Nhân viên quản lý</h2><div className="cinema-manager-profile"><span><UserRound size={20} aria-hidden="true" /></span><div>
        <p className={item.tenQuanLy ? 'font-medium' : 'text-muted'}>{item.tenQuanLy || 'Chưa phân công quản lý'}</p>
        {item.maQuanLy && <p className="text-xs text-muted">NV-{item.maQuanLy}</p>}</div></div>
        {item.maQuanLy && <p className={'cinema-manager-account ' + (item.quanLyHopLe ? 'text-success' : 'text-warning')}>{item.quanLyHopLe ? 'Tài khoản đang hoạt động' : 'Chưa có tài khoản hoạt động'}</p>}
        <button className={dialogSecondary + ' cinema-manager-edit'} onClick={() => onEdit(item)}>{item.maQuanLy ? 'Đổi quản lý' : 'Phân công quản lý'}</button>
      </section><CinemaSetupProgress item={item} onStatus={onStatus} />
    </aside></div>}
    {tab === 'Cơ sở vật chất' && <CinemaRooms item={item} docBanNhap={docBanNhap} onUpdated={onUpdated} />}
    {tab === 'Nhân sự' && <section className="cinema-panel"><h2>Nhân sự thuộc cụm rạp</h2>{staff.length ? <div className="cinema-table-wrap"><table><thead><tr><th>Nhân viên</th><th>Mã</th><th>Vai trò</th><th>Trạng thái</th></tr></thead><tbody>{staff.map(person =>
      <tr key={person.maNhanVien}><td>{person.hoTen}</td><td>NV-{person.maNhanVien}</td><td>{person.loaiNV}</td><td>{person.trangThai}</td></tr>)}</tbody></table></div> : <p className="cinema-empty">Chưa phân công nhân sự.</p>}</section>}
    {tab === 'Lịch sử hoạt động' && <section className="cinema-panel"><h2>Lịch sử thay đổi</h2><CinemaActivityTimeline entries={history} /></section>}
  </>;
}

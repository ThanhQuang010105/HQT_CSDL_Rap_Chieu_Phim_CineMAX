import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import SideDrawer from '../../../components/ui/SideDrawer';
import { ngayViet, maNhanVien } from './GiaoDienNhanSu';

function NhomKiemTra({ title, items, canhBao = false, renderItem }) {
  if (!items.length) return null;
  return <section>
    <h3 className={'border-b border-line pb-2 text-sm font-semibold ' + (canhBao ? 'text-amber-800' : 'text-danger')}>
      {title} ({items.length})
    </h3>
    <ul className="divide-y divide-line">{items.map(renderItem)}</ul>
  </section>;
}

function DongKiemTra({ hoTen, chiTiet, label, onClick }) {
  return <li className="flex items-center justify-between gap-3 py-2.5">
    <div className="min-w-0 text-sm">
      <p className="break-words font-medium">{hoTen}</p>
      {chiTiet && <p className="mt-0.5 text-xs text-muted">{chiTiet}</p>}
    </div>
    <button type="button" onClick={onClick} aria-label={label + ' · ' + hoTen + (chiTiet ? ' · ' + chiTiet : '')}
      className="flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-medium text-brand hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
      {label}<ArrowUpRight size={14} aria-hidden="true" />
    </button>
  </li>;
}

export default function KiemTraBangLuong({ bang, ky, canhBao, onMoTab, onNghi, onDismiss }) {
  const theoMaNV = new Map(bang.nhanVien.map(row => [row.maNhanVien, row]));
  const theoDon = new Map(bang.donNghi.map(item => [item.maDonNghiPhep, item]));
  const soCanXuLy = bang.nhanVien.filter(row => row.canXuLy).length;
  const thieuLuong = bang.nhanVien.filter(row => !row.hinhThucLuong || row.luongCoBan <= 0);
  const thieuHoaHong = bang.nhanVien.filter(row => row.hoaHongChuaChot);
  const nghiTrungCong = bang.gioNghi.filter(item => item.trungChamCong);
  const nhomCa = bang.caCanDoiChieu;

  function dongCa(ca) {
    return <DongKiemTra key={ca.maPhanCong} hoTen={theoMaNV.get(ca.maNhanVien)?.hoTen ?? maNhanVien(ca.maNhanVien)}
      chiTiet={ca.tenCa + ' · ' + ngayViet(ca.ngayLam)} label="Mở chấm công" onClick={() => onMoTab('Chấm công', ca)} />;
  }

  return <SideDrawer title="Kiểm tra trước khi chốt" subtitle={'Kỳ ' + ky.slice(5) + '/' + ky.slice(0, 4)}
    onDismiss={onDismiss} wide>
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
      <p className="text-sm text-muted">{soCanXuLy ? soCanXuLy + ' nhân viên cần xử lý trước khi chốt.' : 'Các dòng lương đã qua kiểm tra.'}</p>
      {bang.heSoTangCa == null && <p className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
        Cần quản trị viên thiết lập hệ số tăng ca hợp lệ trong Tham số.
      </p>}
      <NhomKiemTra title="Thiếu cấu hình lương" items={thieuLuong} renderItem={row =>
        <DongKiemTra key={row.maNhanVien} hoTen={row.hoTen} chiTiet={maNhanVien(row.maNhanVien)}
          label="Mở hồ sơ" onClick={() => onMoTab('Hồ sơ', { maNhanVien: row.maNhanVien })} />} />
      <NhomKiemTra title="Ca chưa xác nhận" items={nhomCa.filter(item => !item.trungGio)} renderItem={dongCa} />
      <NhomKiemTra title="Ca chấm công trùng giờ" items={nhomCa.filter(item => item.trungGio)} renderItem={dongCa} />
      <NhomKiemTra title="Giờ nghỉ trùng chấm công" items={nghiTrungCong} renderItem={item =>
        <DongKiemTra key={item.maDonNghiPhep + '/' + item.ngayNghi} hoTen={theoDon.get(item.maDonNghiPhep)?.hoTen}
          chiTiet={ngayViet(item.ngayNghi) + ' · ' + item.batDau.slice(11, 16) + ' – ' + item.ketThuc.slice(11, 16)}
          label="Mở giờ nghỉ" onClick={() => onNghi(item)} />} />
      <NhomKiemTra title="Hoa hồng chưa chốt" items={thieuHoaHong} renderItem={row =>
        <DongKiemTra key={row.maNhanVien} hoTen={row.hoTen} chiTiet={maNhanVien(row.maNhanVien)}
          label="Mở hoa hồng" onClick={() => onMoTab('Hoa hồng', { ky })} />} />
      {canhBao.length > 0 && <div className="space-y-2 rounded-lg bg-amber-50 px-3 py-3">
        <p className="text-sm text-amber-900">Đối chiếu các đơn nghỉ đã duyệt. Bạn có thể chốt nếu các đơn này là nghỉ không lương.</p>
        <NhomKiemTra title="Đơn nghỉ chưa ghi giờ hưởng lương" items={canhBao} canhBao renderItem={item =>
          <DongKiemTra key={item.maDonNghiPhep} hoTen={item.hoTen}
            chiTiet={ngayViet(item.ngayBatDau) + ' – ' + ngayViet(item.ngayKetThuc)}
            label="Mở đơn nghỉ" onClick={() => onNghi(item)} />} />
      </div>}
    </div>
  </SideDrawer>;
}

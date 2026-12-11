import React, { useState } from 'react';
import Icon from '../../components/Icon';
import { chuanHoaMaTraCuu, dinhDangTien, gioPhut, maHoaDon, maPhieuDat, ngayGio, ngayThang } from './banVe';
import { nutPhu } from './kieu';

const MAU_TRANG_THAI = {
  'Chờ thanh toán': 'bg-amber-50 text-amber-800',
  'Đã thanh toán': 'bg-emerald-50 text-emerald-800',
  'Đã hủy': 'bg-danger-soft text-danger',
  'Đã hủy vé': 'bg-amber-50 text-amber-800',
  'Hết hạn': 'bg-slate-100 text-slate-600',
  'Đã xuất': 'bg-emerald-50 text-emerald-800',
  'Chưa xuất': 'bg-amber-50 text-amber-800',
  'Chờ hoàn tiền': 'bg-amber-50 text-amber-800',
  'Đã hoàn tiền': 'bg-emerald-50 text-emerald-800',
  'Chờ duyệt': 'bg-amber-50 text-amber-800',
  'Đã duyệt': 'bg-emerald-50 text-emerald-800',
  'Từ chối': 'bg-danger-soft text-danger',
  'Đã thu hồi': 'bg-slate-100 text-slate-600',
};

export function NhanTrangThai({ children }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${MAU_TRANG_THAI[children] ?? 'bg-canvas text-muted'}`}>{children}</span>;
}

// Trạng thái hiển thị của phiếu: phiếu đặt hết hạn/hủy thì ưu tiên trạng thái phiếu đặt.
// Riêng hóa đơn đã thu tiền rồi mới hủy hết vé thì chỉ là "Đã hủy vé": hóa đơn và món kèm vẫn còn.
export const trangThaiPhieu = phieu => {
  if (phieu.trangThaiDatVe === 'Đã hủy' && phieu.trangThaiHoaDon === 'Đã thanh toán') return 'Đã hủy vé';
  return ['Hết hạn', 'Đã hủy'].includes(phieu.trangThaiDatVe) ? phieu.trangThaiDatVe : phieu.trangThaiHoaDon;
};

export const KIEU_PHIEU = {
  'Đã thanh toán': { mau: 'border-emerald-600 bg-emerald-50 text-emerald-800', icon: 'checkCircle' },
  'Chờ thanh toán': { mau: 'border-amber-500 bg-amber-50 text-amber-800', icon: 'warning' },
  'Đã hủy': { mau: 'border-danger bg-danger-soft text-danger', icon: 'cancel' },
  'Đã hủy vé': { mau: 'border-amber-500 bg-amber-50 text-amber-800', icon: 'ticket' },
  'Hết hạn': { mau: 'border-slate-500 bg-slate-100 text-slate-700', icon: 'warning' },
};

// Dải trạng thái lớn ở đầu kết quả tra cứu.
export function BangTrangThai({ phieu, soVeIn }) {
  const trangThai = trangThaiPhieu(phieu);
  const { mau, icon } = KIEU_PHIEU[trangThai] ?? KIEU_PHIEU['Hết hạn'];
  const daThu = phieu.trangThaiHoaDon === 'Đã thanh toán';
  const giaiThich = !daThu ? 'Chỉ in vé/hóa đơn của phiếu đã thanh toán.'
    : soVeIn === 0 ? 'Không còn vé có thể in. Bạn vẫn có thể in lại hóa đơn.'
      : 'Có thể in lại vé và hóa đơn.';
  return (
    <div role="status" className={`flex items-center gap-2 rounded-lg border-l-4 px-3 py-2 ${mau}`}>
      <Icon name={icon} className="h-5 w-5 shrink-0" />
      <div>
        <p className="text-sm font-bold uppercase">{trangThai}</p>
        <p className="text-xs">{giaiThich}</p>
      </div>
    </div>
  );
}

// Các màn phụ không có trên sidebar nên cần lối quay về màn Thanh toán.
export function NutQuayLai() {
  return (
    <a href="#quay/thu-ngan" className={`${nutPhu} mb-3 min-h-9`}>
      <Icon name="arrowRight" className="h-4 w-4 rotate-180" />Quay lại Thanh toán tại quầy
    </a>
  );
}

// Ô tra cứu HD-12 / PD-12 / 12.
export function OTraCuu({ onTraCuu, dangTim, id = 'ma-tra-cuu', nhan = 'Mã hóa đơn / phiếu đặt' }) {
  const [giaTri, setGiaTri] = useState('');
  const [loi, setLoi] = useState(null);
  function gui(event) {
    event.preventDefault();
    const ma = chuanHoaMaTraCuu(giaTri);
    if (!ma) { setLoi('Nhập dạng HD-12, PD-12 hoặc số hóa đơn.'); return; }
    setLoi(null);
    onTraCuu(ma);
  }
  return (
    <form onSubmit={gui}>
      <label htmlFor={id} className="text-sm font-semibold">{nhan}</label>
      <div className="mt-1 flex gap-2">
        <input id={id} value={giaTri} onChange={event => { setGiaTri(event.target.value); setLoi(null); }} placeholder="HD-12 hoặc PD-12"
          autoComplete="off" maxLength={14} aria-invalid={Boolean(loi)} aria-describedby={loi ? `${id}-loi` : undefined}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line px-3 text-sm uppercase focus:outline focus:outline-2 focus:outline-brand" />
        <button type="submit" className={nutPhu} disabled={dangTim}><Icon name="search" />{dangTim ? 'Đang tìm…' : 'Tra cứu'}</button>
      </div>
      {loi && <p id={`${id}-loi`} role="alert" className="mt-1 text-sm text-danger">{loi}</p>}
    </form>
  );
}

// Một ô thông tin: nhãn nhỏ ở trên, giá trị đậm ở dưới, dòng phụ (nếu có) màu nhạt.
function MucThongTin({ nhan, phu, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{nhan}</dt>
      <dd className="mt-1 break-words font-semibold leading-relaxed">{children}</dd>
      {phu && <dd className="break-words leading-relaxed text-muted">{phu}</dd>}
    </div>
  );
}

export function ThongTinSuat({ phieu }) {
  return (
    <div className="rounded-lg border border-line p-4 text-sm">
      <p className="text-lg font-bold leading-snug">
        {phieu.tenPhim}
        {phieu.gioiHanTuoi > 0 && <span className="ml-2 rounded bg-danger-soft px-1.5 py-0.5 align-middle text-xs font-bold text-danger">T{phieu.gioiHanTuoi}</span>}
      </p>
      <p className="mt-1.5 leading-relaxed">Suất <b>{gioPhut(phieu.thoiGianBatDau)}</b> ngày {ngayThang(phieu.thoiGianBatDau)} · {phieu.tenPhong}</p>
      <dl className="mt-4 grid gap-x-8 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
        <MucThongTin nhan="Khách hàng" phu={phieu.tenKhachHang && phieu.dienThoai}>{phieu.tenKhachHang ?? 'Khách vãng lai'}</MucThongTin>
        <MucThongTin nhan="Thẻ ưu đãi đã dùng">{phieu.tenLoaiThe ?? 'Không dùng'}</MucThongTin>
        <MucThongTin nhan="Mã hóa đơn · Mã phiếu đặt">{maHoaDon(phieu.maHoaDon)} · {maPhieuDat(phieu.maDatVe)}</MucThongTin>
        <MucThongTin nhan="Người lập phiếu" phu={ngayGio(phieu.ngayLap)}>{phieu.tenNhanVienLap}</MucThongTin>
      </dl>
    </div>
  );
}

export function BangVeMon({ hoSo }) {
  const { phieu, ve, mon } = hoSo;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[24rem] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="py-2 font-semibold">Mục</th><th className="py-2 font-semibold">Trạng thái</th>
            <th className="py-2 text-right font-semibold">Giá</th><th className="py-2 text-right font-semibold">Giảm</th>
            <th className="py-2 text-right font-semibold">Thành tiền</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {ve.map(v => (
            <tr key={v.maVe}>
              <td className="py-2">Vé ghế <b>{v.tenGhe}</b> <span className="text-xs text-muted">{v.loaiGhe}</span>{v.loaiUuDai && <span className="block text-xs text-emerald-700">Ưu đãi {v.loaiUuDai}</span>}</td>
              <td className="py-2"><NhanTrangThai>{v.trangThai}</NhanTrangThai></td>
              <td className="py-2 text-right tabular-nums">{dinhDangTien(v.giaVeApDung)}</td>
              <td className="py-2 text-right tabular-nums text-emerald-700">{Number(v.tienGiam) ? `−${dinhDangTien(v.tienGiam)}` : '—'}</td>
              <td className="py-2 text-right font-semibold tabular-nums">{dinhDangTien(v.tienThucTra)}</td>
            </tr>
          ))}
          {mon.map(m => (
            <tr key={m.maChiTiet}>
              <td className="py-2">{m.tenMon} × {m.soLuong}{m.laCombo && <span className="ml-1 text-xs text-muted">combo</span>}</td>
              <td className="py-2"><NhanTrangThai>{m.trangThaiDon}</NhanTrangThai></td>
              <td className="py-2 text-right tabular-nums">{dinhDangTien(m.donGia)}</td>
              <td className="py-2 text-right">—</td>
              <td className="py-2 text-right font-semibold tabular-nums">{dinhDangTien(m.thanhTien)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-line">
          <tr><td colSpan={4} className="pt-2 text-right text-muted">Tạm tính</td><td className="pt-2 text-right tabular-nums">{dinhDangTien(phieu.tongTienGoc)}</td></tr>
          {Number(phieu.tongGiam) > 0 && <tr><td colSpan={4} className="text-right text-emerald-700">Ưu đãi vé</td><td className="text-right tabular-nums text-emerald-700">−{dinhDangTien(phieu.tongGiam)}</td></tr>}
          <tr><td colSpan={4} className="pt-1 text-right text-base font-bold">Tổng thanh toán</td><td className="pt-1 text-right text-base font-bold tabular-nums text-brand">{dinhDangTien(phieu.tongThanhToan)}</td></tr>
        </tfoot>
      </table>
    </div>
  );
}

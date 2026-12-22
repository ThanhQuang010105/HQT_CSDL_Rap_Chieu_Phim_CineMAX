import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { dinhDangTien, ghiChuVeSuCo, gioPhut, maHoaDon, maPhieuDat, monChoGiao, ngayGio, ngayThang } from './banVe';
import { KIEU_PHIEU, trangThaiPhieu } from './PhieuVe';

const tenPhuongThuc = pt => (pt === 'QR' ? 'Chuyển khoản QR' : pt ?? '—');

function Dong({ nhan, giaTri }) {
  return (
    <p className="flex justify-between gap-3">
      <span className="shrink-0 text-muted">{nhan}</span><span className="text-right font-medium tabular-nums">{giaTri}</span>
    </p>
  );
}

// Một dòng vé / món. Mục đã hủy: gạch ngang và ghi rõ "Đã hủy".
// Vé mất hiệu lực do sự cố (ghiChu): chỉ gạch tên ghế, số tiền khách đã trả vẫn để rõ.
function DongHang({ ten, chiTiet, tien, daHuy, ghiChu }) {
  const gach = daHuy ? 'text-muted line-through' : '';
  return (
    <li className="flex items-start justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <p className={`text-sm font-semibold ${ghiChu ? 'text-muted line-through' : gach}`}>{ten}</p>
        {ghiChu && <p className="font-bold text-danger">{ghiChu}</p>}
        <p className="text-muted">{chiTiet}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-semibold tabular-nums ${gach}`}>{tien}</p>
        {daHuy && <p className="text-[10px] font-bold uppercase text-danger">Đã hủy</p>}
      </div>
    </li>
  );
}

function NhomHang({ tieuDe, children }) {
  return (
    <section className="mt-3">
      <h4 className="border-b border-line pb-1 text-[11px] font-bold uppercase tracking-wider text-muted">{tieuDe}</h4>
      <ul className="divide-y divide-dashed divide-line">{children}</ul>
    </section>
  );
}

// Hóa đơn bán vé (+ món kèm). Dùng chung cho màn hình và bản in.
export function HoaDonVe({ hoSo, tienKhachDua, tienThoi }) {
  const { phieu, ve, mon } = hoSo;
  const tienMon = mon.reduce((tong, m) => tong + Number(m.thanhTien), 0);
  const trangThai = trangThaiPhieu(phieu);
  const conVe = ve.some(v => v.trangThai === 'Đã xuất');
  const nhanTong = phieu.thoiGianThanhToan ? 'Tổng thanh toán'
    : trangThai === 'Chờ thanh toán' ? 'Cần thanh toán' : 'Giá trị phiếu (không thu)';
  return (
    <article className="text-xs">
      <header className="text-center">
        <p className="text-sm font-extrabold uppercase tracking-widest">{phieu.tenCumRap}</p>
        <h3 className="mt-1 text-xl font-bold">Hóa đơn {maHoaDon(phieu.maHoaDon)}</h3>
        <p className="text-muted">{maPhieuDat(phieu.maDatVe)} · Lập {ngayGio(phieu.ngayLap)}</p>
        {phieu.thoiGianThanhToan && <p className="text-muted">Thu tiền {ngayGio(phieu.thoiGianThanhToan)}</p>}
        <p className={`mt-2 inline-block rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${(KIEU_PHIEU[trangThai] ?? KIEU_PHIEU['Hết hạn']).mau}`}>{trangThai}</p>
      </header>

      <div className="mt-3 rounded-lg border border-line p-3">
        <p className="text-base font-bold">{phieu.tenPhim}</p>
        <p className="mb-2 font-semibold">{gioPhut(phieu.thoiGianBatDau)} · {ngayThang(phieu.thoiGianBatDau)} · {phieu.tenPhong}</p>
        <div className="space-y-0.5 border-t border-dashed border-line pt-2">
          <Dong nhan="Khách" giaTri={phieu.tenKhachHang ? `${phieu.tenKhachHang} · ${phieu.dienThoai}` : 'Khách vãng lai'} />
          {phieu.tenLoaiThe && <Dong nhan="Thẻ ưu đãi" giaTri={phieu.tenLoaiThe} />}
          <Dong nhan="Nhân viên" giaTri={phieu.tenNhanVienThu ?? phieu.tenNhanVienLap} />
        </div>
      </div>

      <NhomHang tieuDe={`Vé xem phim (${ve.length})`}>
        {ve.map(v => (
          <DongHang key={v.maVe} daHuy={v.trangThai === 'Đã hủy'} ghiChu={ghiChuVeSuCo(v, phieu)} ten={`Ghế ${v.tenGhe}`} tien={dinhDangTien(v.tienThucTra)}
            chiTiet={Number(v.tienGiam)
              ? `${v.loaiGhe} · ${dinhDangTien(v.giaVeApDung)} − ${dinhDangTien(v.tienGiam)}${v.loaiUuDai ? ` (${v.loaiUuDai})` : ''}`
              : v.loaiGhe} />
        ))}
      </NhomHang>
      {mon.length > 0 && (
        <NhomHang tieuDe="Bắp nước, món kèm">
          {mon.map(m => (
            <DongHang key={m.maChiTiet} daHuy={m.trangThaiDon === 'Đã hủy'} ten={m.tenMon} tien={dinhDangTien(m.thanhTien)}
              chiTiet={`${m.soLuong} × ${dinhDangTien(m.donGia)}`} />
          ))}
        </NhomHang>
      )}

      <div className="mt-2 space-y-0.5 border-t border-line pt-2">
        <Dong nhan="Tạm tính" giaTri={dinhDangTien(phieu.tongTienGoc)} />
        {tienMon > 0 && <Dong nhan="Trong đó món kèm" giaTri={dinhDangTien(tienMon)} />}
        {Number(phieu.tongGiam) > 0 && <Dong nhan="Ưu đãi vé" giaTri={`−${dinhDangTien(phieu.tongGiam)}`} />}
      </div>
      <p className="mt-2 flex items-center justify-between gap-3 border-y-2 border-ink py-2 font-bold">
        <span className="text-sm uppercase">{nhanTong}</span>
        <span className="whitespace-nowrap text-xl tabular-nums">{dinhDangTien(phieu.tongThanhToan)}</span>
      </p>
      <div className="mt-2 space-y-0.5">
        {phieu.phuongThuc && <Dong nhan="Phương thức" giaTri={tenPhuongThuc(phieu.phuongThuc)} />}
        {phieu.maGiaoDich && <Dong nhan="Mã giao dịch" giaTri={phieu.maGiaoDich} />}
        {tienKhachDua != null && <Dong nhan="Khách đưa" giaTri={dinhDangTien(tienKhachDua)} />}
        {tienThoi != null && <Dong nhan="Tiền thối" giaTri={dinhDangTien(tienThoi)} />}
      </div>
      {monChoGiao(mon).length > 0 && (
        <p className="mt-3 text-center text-xs font-bold">Dùng mã hóa đơn này để nhận món tại quầy dịch vụ.</p>
      )}
      {trangThai === 'Đã thanh toán' && conVe && (
        <p className="mt-3 text-center text-[11px] text-muted">Cảm ơn quý khách! Vé đã mua có thể hủy tại quầy trước giờ chiếu (có phí theo quy định).</p>
      )}
    </article>
  );
}

// Một vé in (mỗi ghế một vé).
export function TheVe({ phieu, ve }) {
  return (
    <article className="rounded-lg border border-dashed border-slate-400 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold uppercase">{phieu.tenCumRap}</p>
          <p className="mt-1 text-sm font-bold">{phieu.tenPhim}</p>
          {phieu.gioiHanTuoi > 0 && <p className="text-muted">T{phieu.gioiHanTuoi}</p>}
        </div>
        <p className="rounded bg-ink px-2 py-1 text-center text-white">
          <span className="block text-[10px] uppercase">Ghế</span>
          <span className="block text-lg font-bold leading-none">{ve.tenGhe}</span>
        </p>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <p><span className="block text-muted">Phòng</span>{phieu.tenPhong}</p>
        <p><span className="block text-muted">Giờ</span>{gioPhut(phieu.thoiGianBatDau)}</p>
        <p><span className="block text-muted">Ngày</span>{ngayThang(phieu.thoiGianBatDau)}</p>
      </div>
      <div className="mt-2 flex justify-between border-t border-dashed border-slate-300 pt-2">
        <span>Vé #{ve.maVe} · {ve.loaiGhe} · {maHoaDon(phieu.maHoaDon)}</span>
        <span className="font-bold tabular-nums">{dinhDangTien(ve.tienThucTra)}</span>
      </div>
    </article>
  );
}

// Vùng in: chỉ hiện khi in (CSS #quay-in). cheDo: 'hoa-don' | 've' | 'ca-hai'.
export default function VungIn({ hoSo, cheDo, tienKhachDua, tienThoi }) {
  if (!hoSo || !cheDo) return null;
  const veIn = hoSo.ve.filter(v => v.trangThai === 'Đã xuất');
  return createPortal(
    <section id="quay-in" data-che-do={cheDo}>
      {cheDo !== 've' && <HoaDonVe hoSo={hoSo} tienKhachDua={tienKhachDua} tienThoi={tienThoi} />}
      {cheDo !== 'hoa-don' && (
        <div className={cheDo === 'ca-hai' ? 'quay-in-trang-moi space-y-3' : 'space-y-3'}>
          {veIn.map(v => <TheVe key={v.maVe} phieu={hoSo.phieu} ve={v} />)}
        </div>
      )}
    </section>,
    document.body,
  );
}

// In: đặt chế độ -> vùng in được dựng -> gọi window.print() -> xong thì gỡ vùng in.
export function useInPhieu() {
  const [cheDo, setCheDo] = useState(null);
  useEffect(() => {
    if (!cheDo) return undefined;
    const xong = () => setCheDo(null);
    window.addEventListener('afterprint', xong, { once: true });
    const hen = window.setTimeout(() => window.print(), 60);
    return () => {
      window.clearTimeout(hen);
      window.removeEventListener('afterprint', xong);
    };
  }, [cheDo]);
  return [cheDo, setCheDo];
}

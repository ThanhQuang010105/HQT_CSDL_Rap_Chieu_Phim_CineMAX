import React, { useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import InlineError from '../../../components/ui/InlineError';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { BangNhanSu, NhanTrangThai, cot, dong, maNhanVien, ngayViet, oNhap } from './GiaoDienNhanSu';
import { gioVietNam } from './ngayPhanCa';

const headers = [
  ['nhanVien', 'Nhân viên'], ['gioVao', 'Giờ vào thực tế'], ['gioRa', 'Giờ ra thực tế'],
  ['phutNghi', 'Phút nghỉ'], ['tong', 'Giờ làm'], ['trangThai', 'Trạng thái'],
];

function hienThiThoiDiem(value) {
  return value ? value.slice(11, 16) + ' ' + ngayViet(value) : '—';
}

function thoiLuong(soGiay) {
  if (soGiay == null) return '—';
  const gio = Math.floor(soGiay / 3600);
  const phut = Math.floor((soGiay % 3600) / 60);
  const giay = soGiay % 60;
  return gio + ' giờ ' + phut + ' phút' + (giay ? ' ' + giay + ' giây' : '');
}

function tachGio(value) {
  const gio = value?.slice(11, 19) ?? '';
  return gio.length === 8 && gio.endsWith(':00') ? gio.slice(0, 5) : gio;
}

function giaTriHienCo(item) {
  return { gioVaoThucTe: tachGio(item.gioVaoThucTe), gioRaThucTe: tachGio(item.gioRaThucTe),
    soPhutNghiThucTe: String(item.soPhutNghiThucTe ?? 0) };
}

function ganNgayChoGio(gio, item, mocCa, gioDaLuu) {
  if (!gio) return '';
  if (gio === tachGio(gioDaLuu)) return gioDaLuu;
  const ngayBatDau = item.batDau.slice(0, 10);
  const ngayKetThuc = item.ketThuc.slice(0, 10);
  const cungNgay = ngayBatDau + 'T' + gio;
  if (ngayKetThuc === ngayBatDau) return cungNgay;

  // Với ca qua đêm, gắn ngày theo mốc vào hoặc ra gần nhất trong lịch ca.
  const homSau = ngayKetThuc + 'T' + gio;
  const moc = gioVietNam(mocCa).getTime();
  return Math.abs(gioVietNam(homSau).getTime() - moc) < Math.abs(gioVietNam(cungNgay).getTime() - moc)
    ? homSau : cungNgay;
}

function thoiDiemThucTe(gio, item) {
  return {
    gioVaoThucTe: ganNgayChoGio(gio.gioVaoThucTe, item, item.batDau, item.gioVaoThucTe),
    gioRaThucTe: ganNgayChoGio(gio.gioRaThucTe, item, item.ketThuc, item.gioRaThucTe),
  };
}

function tinhGio(gio, item) {
  const { gioVaoThucTe, gioRaThucTe } = thoiDiemThucTe(gio, item);
  if (!gioVaoThucTe || !gioRaThucTe || gio.soPhutNghiThucTe === '') return { loi: 'Nhập đủ giờ vào, giờ ra và phút nghỉ.' };

  const vao = gioVietNam(gioVaoThucTe).getTime();
  const ra = gioVietNam(gioRaThucTe).getTime();
  const phut = Number(gio.soPhutNghiThucTe);
  if (!Number.isFinite(vao) || !Number.isFinite(ra) || ra <= vao) return { loi: 'Giờ ra phải sau giờ vào.' };
  if (ra > Date.now()) return { loi: 'Giờ ra không được ở tương lai.' };
  if (vao >= gioVietNam(item.ketThuc).getTime() || ra <= gioVietNam(item.batDau).getTime())
    return { loi: 'Giờ thực tế phải có phần trùng với ca theo lịch.' };
  const soGiay = (ra - vao) / 1000 - phut * 60;
  if (!Number.isInteger(phut) || phut < 0 || phut > 32767 || soGiay <= 0)
    return { loi: 'Phút nghỉ phải là số nguyên từ 0 và nhỏ hơn thời lượng thực tế.' };
  return { soGiay };
}

export default function FormChamCong({ danhSach, ngay, docBanNhap, onSaved, onReload, maPhanCongDoiChieu }) {
  const [nhap, setNhap] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [xungDot, setXungDot] = useState(false);
  const danhSachNhap = danhSach.filter(item => item.coTheXacNhan && nhap[item.maPhanCong]);
  const coLoi = danhSachNhap.some(item => tinhGio(nhap[item.maPhanCong], item).loi);
  const ca = danhSach[0];
  const coTheNhap = danhSach.some(item => item.coTheXacNhan);
  const coTheDien = danhSach.some(item => item.coTheXacNhan && !nhap[item.maPhanCong]
    && !item.gioVaoThucTe && !item.gioRaThucTe);

  useUnsavedChanges(docBanNhap, { hasDraft: danhSachNhap.length > 0, busy, title: 'Chấm công chưa lưu',
    description: 'Giờ chấm công chưa lưu của ca đang xem sẽ bị bỏ.', cancelLabel: 'Tiếp tục nhập' });

  function doi(item, name, value) {
    setNhap(current => {
      const initial = giaTriHienCo(item);
      const next = { ...current, [item.maPhanCong]: { ...(current[item.maPhanCong] ?? initial), [name]: value } };
      if (Object.keys(initial).every(key => next[item.maPhanCong][key] === initial[key])) delete next[item.maPhanCong];
      return next;
    });
  }

  function dienTheoLich() {
    setNhap(current => {
      const next = { ...current };
      for (const item of danhSach) {
        if (item.coTheXacNhan && !current[item.maPhanCong] && !item.gioVaoThucTe && !item.gioRaThucTe) {
          next[item.maPhanCong] = { gioVaoThucTe: tachGio(item.batDau), gioRaThucTe: tachGio(item.ketThuc),
            soPhutNghiThucTe: String(item.soPhutNghiTheoLich) };
        }
      }
      return next;
    });
  }

  function boDong(maPhanCong) {
    setNhap(current => {
      const next = { ...current };
      delete next[maPhanCong];
      return next;
    });
  }

  async function luu(event) {
    event.preventDefault();
    if (!danhSachNhap.length || coLoi || busy || xungDot) return;
    setBusy(true);
    setError('');
    try {
      await goiNhanSu(duongDanNhanSu('cham-cong/' + ngay + '/' + ca.maCa), {
        method: 'PUT',
        body: { danhSach: danhSachNhap.map(item => {
          const gio = nhap[item.maPhanCong];
          return { maPhanCong: item.maPhanCong,
            gioThucTe: { ...thoiDiemThucTe(gio, item), soPhutNghiThucTe: Number(gio.soPhutNghiThucTe) } };
        }) },
      });
      onSaved(danhSachNhap.length);
    } catch (err) {
      const itemLoi = danhSach.find(item => item.maPhanCong === err.maPhanCong);
      setError((itemLoi ? itemLoi.hoTen + ' · ' : '') + err.message);
      setXungDot(['CA_DA_XAC_NHAN', 'PHAN_CONG_DA_HUY', 'KHONG_TIM_THAY_PHAN_CONG'].includes(err.maKetQua));
    } finally {
      setBusy(false);
    }
  }

  function oGio(item, gio, name, label, type, extra) {
    return <input type={type} aria-label={label + ' ' + item.hoTen} value={gio[name]} disabled={busy || xungDot}
      onChange={event => doi(item, name, event.target.value)} className={oNhap + (type === 'number' ? ' min-w-20' : ' min-w-28')}
      {...extra} />;
  }

  function oNhapGio(item, gio, name, label, thoiDiem) {
    return <>
      {oGio(item, gio, name, label, 'time', { step: gio[name].length === 8 ? 1 : 60 })}
      {thoiDiem && thoiDiem.slice(0, 10) !== ngay &&
        <span className="mt-1 block text-xs text-muted">{ngayViet(thoiDiem)}</span>}
    </>;
  }

  return <form className="overflow-hidden rounded-xl border border-line bg-white" onSubmit={luu}>
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <h3 className="text-base font-semibold">{ca.tenCa}</h3>
        {coTheNhap && <p className="mt-1 text-sm text-muted">Nhập giờ Việt Nam. Ngày được lấy theo ca đã chọn.</p>}
      </div>
      {coTheNhap && <button type="button" className={kieuNutPhu} disabled={busy || xungDot || !coTheDien}
        onClick={dienTheoLich}>Điền giờ theo lịch</button>}
    </div>
    <BangNhanSu headers={headers} data={{ loading: false }} label={'Chấm công ' + ca.tenCa}>
      {danhSach.map(item => {
        const draft = nhap[item.maPhanCong];
        const gio = draft ?? giaTriHienCo(item);
        const thoiDiem = thoiDiemThucTe(gio, item);
        const { loi, soGiay } = draft ? tinhGio(draft, item) : {};
        const trangThai = item.thoiGianXacNhan ? 'Hoàn thành'
          : item.trangThai === 'Hủy' ? 'Đã hủy' : item.coTheXacNhan ? 'Chờ xác nhận' : 'Chờ hết ca';
        const dangDoiChieu = maPhanCongDoiChieu === item.maPhanCong;
        return <tr key={item.maPhanCong} className={dong + (dangDoiChieu ? ' bg-amber-50' : '')}>
          <td className={cot + ' min-w-36'}><strong className="font-medium">{item.hoTen}</strong>
            <span className="block text-xs text-muted">{maNhanVien(item.maNhanVien)}{dangDoiChieu && ' · Đang đối chiếu lương'}</span></td>
          <td className={cot + ' whitespace-nowrap'}>{item.coTheXacNhan
            ? oNhapGio(item, gio, 'gioVaoThucTe', 'Giờ vào', thoiDiem.gioVaoThucTe)
            : hienThiThoiDiem(item.gioVaoThucTe)}</td>
          <td className={cot + ' whitespace-nowrap'}>{item.coTheXacNhan
            ? oNhapGio(item, gio, 'gioRaThucTe', 'Giờ ra', thoiDiem.gioRaThucTe)
            : hienThiThoiDiem(item.gioRaThucTe)}</td>
          <td className={cot}>{item.coTheXacNhan
            ? oGio(item, gio, 'soPhutNghiThucTe', 'Phút nghỉ', 'number', { step: 1, min: 0, max: 32767 })
            : item.soPhutNghiThucTe ?? '—'}</td>
          <td className={cot + ' min-w-28'}>
            {loi ? <span className="block text-xs text-danger">{loi}</span> : <strong className="whitespace-nowrap font-semibold">
              {thoiLuong(soGiay ?? item.soGiayLamThucTe)}
            </strong>}
          </td>
          <td className={cot}><NhanTrangThai value={trangThai} />
            {draft && <button type="button" disabled={busy || xungDot} onClick={() => boDong(item.maPhanCong)}
              aria-label={'Bỏ giờ đã nhập cho ' + item.hoTen}
              className="mt-1 block min-h-9 whitespace-nowrap rounded text-xs text-muted hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50">
              Bỏ giờ đã nhập
            </button>}
            {item.thoiGianXacNhan && <span className="mt-1 block text-xs text-muted">
              {item.tenNguoiXacNhan} · {hienThiThoiDiem(item.thoiGianXacNhan)}
            </span>}</td>
        </tr>;
      })}
    </BangNhanSu>
    {error && <div className="px-4 pt-3"><InlineError>{error}</InlineError></div>}
    {coTheNhap && <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-4">
      <span className="text-sm text-muted" aria-live="polite">{danhSachNhap.length} nhân viên sẽ xác nhận</span>
      {xungDot ? <button type="button" className={kieuNutPhu} onClick={onReload}>Bỏ bản nháp và tải lại</button>
        : <button type="submit" className={kieuNutChinh} disabled={!danhSachNhap.length || coLoi || busy}>
          {busy ? 'Đang xác nhận…' : 'Xác nhận chấm công'}
        </button>}
    </footer>}
  </form>;
}

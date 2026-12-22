import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import InlineError from '../../../components/ui/InlineError';
import SkeletonDanhMuc from '../danh-muc/SkeletonDanhMuc';
import { boDau, kieuNutPhu } from '../kho/giaoDienKho';
import { TimNhanVien, maNhanVien, oNhap } from './GiaoDienNhanSu';
import { gioLuong, tienLuong, vanDeDongLuong } from './duLieuBangLuong';

const cot = [
  ['nhanVien', 'Nhân viên'], ['mucLuong', 'Mức lương', '7.9rem'], ['gioLam', 'Giờ làm', '4.4rem'],
  ['gioNghi', 'Giờ nghỉ hưởng lương', '5.7rem'], ['gioTangCa', 'Giờ tăng ca', '4.9rem'],
  ['tienLuong', 'Lương theo công', '7.2rem'], ['tienTangCa', 'Tiền tăng ca', '7rem'],
  ['hoaHong', 'Hoa hồng đã chốt', '7rem'], ['trangThai', 'Trạng thái', '8.3rem'], ['tong', 'Tổng dự tính'],
];
const kichThuocTrang = [10, 20, 50, 100];
const hinhThucLuong = [
  { id: '', ten: 'Mọi hình thức lương', khop: () => true },
  { id: 'thang', ten: 'Theo tháng', khop: row => row.hinhThucLuong === 'Theo tháng' },
  { id: 'gio', ten: 'Theo giờ', khop: row => row.hinhThucLuong === 'Theo giờ' },
  { id: 'thieu', ten: 'Thiếu thiết lập', khop: row => !row.hinhThucLuong },
];
const trangThaiLuong = [
  { id: '', ten: 'Mọi trạng thái', khop: () => true },
  { id: 'daTinh', ten: 'Đã tính lương', khop: row => row.tongDuTinh != null },
  { id: 'chuaTinh', ten: 'Chưa tính lương', khop: row => row.tongDuTinh == null },
  { id: 'canXuLy', ten: 'Cần xử lý', khop: row => row.canXuLy },
  { id: 'chuaXacNhan', ten: 'Ca chưa xác nhận', khop: row => row.soCaChuaXacNhan > 0 },
  { id: 'trungGio', ten: 'Chấm công trùng giờ', khop: row => row.trungGioLam },
  { id: 'nghiTrungCong', ten: 'Giờ nghỉ trùng công', khop: row => row.nghiTrungCong },
  { id: 'hoaHong', ten: 'Hoa hồng chưa chốt', khop: row => row.hoaHongChuaChot },
  { id: 'doiChieuNghi', ten: 'Đơn nghỉ cần đối chiếu', khop: (_row, canhBao) => canhBao },
];

function BoLoc({ label, options, rows, canDoiChieu, value, onChange }) {
  return <select aria-label={label} className={oNhap + ' sm:w-auto'} value={value} onChange={e => onChange(e.target.value)}>
    {options.map(option => <option key={option.id} value={option.id}>
      {option.ten} ({rows.filter(row => option.khop(row, canDoiChieu.has(row.maNhanVien))).length})
    </option>)}
  </select>;
}

function DongLuong({ row, canhBao, daChot }) {
  const vanDe = vanDeDongLuong(row, canhBao);
  const trangThai = vanDe[0] ?? (daChot ? 'Đã chốt' : row.tongDuTinh == null ? 'Chưa tính' : 'Đã tính');
  const ma = maNhanVien(row.maNhanVien);
  const chuaXacNhan = row.soCaChuaXacNhan > 0 ? `${row.soCaChuaXacNhan} ca chưa xác nhận` : '';
  const luongGio = row.hinhThucLuong === 'Theo giờ';
  const luongThang = row.hinhThucLuong === 'Theo tháng';
  return <tr>
    <th scope="row">
      <span className="block truncate font-medium" title={row.hoTen}>{row.hoTen}</span>
      <span className="flex min-w-0 gap-1.5 text-xs font-normal text-muted">
        <span className="shrink-0">{ma}</span>
        {chuaXacNhan ? <span className="truncate font-medium text-danger" title={chuaXacNhan}>{chuaXacNhan}</span>
          : row.trangThaiNhanVien === 'Nghỉ việc' && <span>· Nghỉ việc</span>}
      </span>
    </th>
    <td>{row.hinhThucLuong ? <>
      {tienLuong(row.luongCoBan)}
      <span className="block text-xs text-muted">/{luongGio ? 'giờ' : 'tháng'}</span>
    </> : <span className="text-muted">Chưa thiết lập</span>}</td>
    <td>{gioLuong(row.soGiayLam)}</td>
    <td>{gioLuong(row.soGiayNghi)}</td>
    <td>{gioLuong(luongThang && !row.trungGioLam ? row.soGiayTangCa : null)}</td>
    <td>{tienLuong(row.tienLuong)}</td>
    <td>{tienLuong(luongThang ? row.tienTangCa : null)}</td>
    <td>{tienLuong(row.tienHoaHong)}</td>
    <td className="payroll-row-status">
      <span title={vanDe.join(' · ') || undefined}
        className={row.canXuLy ? 'font-medium text-danger' : canhBao ? 'font-medium text-amber-800' : 'text-muted'}>
        {trangThai}
        {vanDe.length > 1 && <span className="block text-xs">+{vanDe.length - 1} mục</span>}
      </span>
    </td>
    <td className="font-semibold">{tienLuong(row.tongDuTinh)}</td>
  </tr>;
}

export default function BangLuongDanhSach({ rows, canhBao, daChot, data, empty }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [hinhThuc, setHinhThuc] = useState('');
  const [trangThai, setTrangThai] = useState('');
  const [moiTrang, setMoiTrang] = useState(20);
  const [trang, setTrang] = useState(1);
  const scroll = useRef(null);
  const canDoiChieu = new Set(canhBao.map(item => item.maNhanVien));
  const tuKhoaChuan = boDau(tuKhoa.trim());
  const theoTuKhoa = rows.filter(row => boDau(`${maNhanVien(row.maNhanVien)} ${row.maNhanVien} ${row.hoTen}`).includes(tuKhoaChuan));
  const khopHinhThuc = hinhThucLuong.find(item => item.id === hinhThuc).khop;
  const khopTrangThai = trangThaiLuong.find(item => item.id === trangThai).khop;
  const theoHinhThuc = theoTuKhoa.filter(khopHinhThuc);
  const theoTrangThai = theoTuKhoa.filter(row => khopTrangThai(row, canDoiChieu.has(row.maNhanVien)));
  const ketQua = theoTrangThai.filter(khopHinhThuc);
  const soTrang = Math.max(1, Math.ceil(ketQua.length / moiTrang));
  const trangHienTai = Math.min(trang, soTrang);
  const dau = (trangHienTai - 1) * moiTrang;
  const cuoi = Math.min(dau + moiTrang, ketQua.length);
  const coBoLoc = tuKhoa || hinhThuc || trangThai;

  function doiTrang(next) {
    setTrang(next);
    if (scroll.current) scroll.current.scrollTop = 0;
  }

  function loc(setter, value) {
    setter(value);
    doiTrang(1);
  }

  return <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-white">
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2">
      <TimNhanVien value={tuKhoa} onChange={value => loc(setTuKhoa, value)} />
      <BoLoc label="Hình thức lương" options={hinhThucLuong} rows={theoTrangThai} canDoiChieu={canDoiChieu}
        value={hinhThuc} onChange={value => loc(setHinhThuc, value)} />
      <BoLoc label="Trạng thái tính lương" options={trangThaiLuong} rows={theoHinhThuc} canDoiChieu={canDoiChieu}
        value={trangThai} onChange={value => loc(setTrangThai, value)} />
    </div>
    {data.error && <div className="shrink-0 p-3"><InlineError>{data.error}</InlineError></div>}
    <div ref={scroll} role="region" aria-label="Danh sách lương nhân viên" tabIndex={0} aria-busy={data.loading}
      className="payroll-table-scroll min-h-0 min-w-0 flex-1 overflow-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
      <table className="payroll-table w-full table-fixed border-separate border-spacing-0 text-sm tabular-nums">
        <caption className="sr-only">Bảng lương theo kỳ</caption>
        <colgroup>{cot.map(([key, , width]) => <col key={key} style={{ width }} />)}</colgroup>
        <thead><tr>{cot.map(([key, title]) =>
          <th key={key} scope="col">{key === 'tong' && daChot ? 'Tổng đã chốt' : title}</th>)}</tr></thead>
        <tbody>
          {data.loading ? <SkeletonDanhMuc cot={cot.map(([key]) => key)} soDong={5} />
            : ketQua.length ? ketQua.slice(dau, cuoi).map(row =>
              <DongLuong key={row.maNhanVien} row={row} canhBao={canDoiChieu.has(row.maNhanVien)} daChot={daChot} />)
              : !data.error && <tr className="payroll-table-empty">
                <td colSpan={cot.length}>{rows.length && coBoLoc ? 'Không tìm thấy nhân viên phù hợp.' : empty}</td>
              </tr>}
        </tbody>
      </table>
    </div>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line px-3 py-1 text-sm">
      <p className="text-muted tabular-nums" role="status">
        {data.loading ? 'Đang tải…' : ketQua.length ? `${dau + 1}–${cuoi} / ${ketQua.length} kết quả` : '0 kết quả'}
      </p>
      <nav aria-label="Phân trang bảng lương" className="flex flex-wrap items-center gap-1.5">
        <label className="flex items-center gap-2 whitespace-nowrap text-xs text-muted">Dòng/trang
          <select className={oNhap + ' !w-auto'} value={moiTrang} onChange={e => loc(setMoiTrang, Number(e.target.value))}>
            {kichThuocTrang.map(size => <option key={size}>{size}</option>)}
          </select>
        </label>
        <button type="button" className={kieuNutPhu + ' !w-11 !px-0 disabled:opacity-50'} aria-label="Trang trước"
          disabled={trangHienTai === 1} onClick={() => doiTrang(trangHienTai - 1)}>
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <span className="whitespace-nowrap px-1 text-xs tabular-nums">Trang {trangHienTai}/{soTrang}</span>
        <button type="button" className={kieuNutPhu + ' !w-11 !px-0 disabled:opacity-50'} aria-label="Trang sau"
          disabled={trangHienTai === soTrang} onClick={() => doiTrang(trangHienTai + 1)}>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </nav>
    </div>
  </div>;
}

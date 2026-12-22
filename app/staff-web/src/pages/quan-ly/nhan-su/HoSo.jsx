import React, { useCallback, useState } from 'react';
import { duongDanNhanSu } from '../../../api/nhanSu';
import Icon from '../../../components/Icon';
import Toast from '../../../components/ui/Toast';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { BangNhanSu, NhanTrangThai, TimNhanVien, cot, dong, loaiNhanVien, maNhanVien, oNhap } from './GiaoDienNhanSu';
import HoSoDrawer from './HoSoDrawer';
import { CauHinhViTri } from './CauHinhPhanCa';
import useDuLieuNhanSu from './useDuLieuNhanSu';

const headers = [['ma', 'Mã NV'], ['ten', 'Họ tên'], ['loai', 'Loại nhân viên'], ['chucVu', 'Chức vụ'],
  ['cheDo', 'Chế độ làm việc'], ['trangThai', 'Trạng thái'], ['thaoTac', 'Thao tác']];

export default function HoSo({ docBanNhap, batDau }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [loaiNV, setLoaiNV] = useState('');
  const [trangThai, setTrangThai] = useState('');
  const [selection, setSelection] = useState(batDau?.maNhanVien ?? null);
  const [cauHinh, setCauHinh] = useState(null);
  const [toast, setToast] = useState('');
  const dismiss = useCallback(() => setToast(''), []);
  const ds = useDuLieuNhanSu(duongDanNhanSu('nhan-vien', { tuKhoa: tuKhoa.trim(), loaiNV, trangThai }));

  return <section className="overflow-hidden rounded-xl border border-line bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <h2 className="text-lg font-semibold">Hồ sơ nhân viên</h2>
      <button type="button" className={kieuNutChinh + ' gap-2'} onClick={() => setSelection(0)}><Icon name="plus" />Thêm nhân viên</button>
    </div>
    <div className="flex flex-wrap items-end gap-2 px-4 pb-4">
      <TimNhanVien value={tuKhoa} onChange={setTuKhoa} />
      <select aria-label="Loại nhân viên" className={oNhap + ' sm:w-auto'} value={loaiNV} onChange={e => setLoaiNV(e.target.value)}>
        <option value="">Tất cả loại nhân viên</option>{loaiNhanVien.map(v => <option key={v}>{v}</option>)}
      </select>
      <select aria-label="Trạng thái làm việc" className={oNhap + ' sm:w-auto'} value={trangThai} onChange={e => setTrangThai(e.target.value)}>
        <option value="">Tất cả trạng thái</option><option>Đang làm</option><option>Nghỉ việc</option>
      </select>
    </div>
    <BangNhanSu headers={headers} label="Danh sách hồ sơ nhân viên" data={ds} empty="Không tìm thấy nhân viên phù hợp.">
      {ds.data?.length ? ds.data.map(nv => <tr key={nv.maNhanVien} className={dong}>
        <td className={cot + ' whitespace-nowrap text-muted'}>{maNhanVien(nv.maNhanVien)}</td>
        <td className={cot + ' min-w-36 font-medium'}>{nv.hoTen}</td>
        <td className={cot}>{nv.loaiNV}</td><td className={cot}>{nv.chucVu ?? '—'}</td>
        <td className={cot + ' whitespace-nowrap'}>
          {nv.loaiHinhLamViec || nv.hinhThucLuong
            ? <>{nv.loaiHinhLamViec ?? '—'}<span className="block text-xs text-muted">{nv.hinhThucLuong ?? 'Chưa thiết lập lương'}</span></>
            : <span className="text-muted">Chưa thiết lập</span>}
        </td>
        <td className={cot}><NhanTrangThai value={nv.trangThai} /></td>
        <td className={cot}><div className="flex flex-wrap gap-2"><button type="button" aria-label={'Sửa hồ sơ ' + nv.hoTen}
          className={kieuNutPhu} onClick={() => setSelection(nv.maNhanVien)}>Sửa</button>
          <button type="button" className={kieuNutPhu} aria-label={'Vị trí của ' + nv.hoTen} onClick={() => setCauHinh(nv)}>Vị trí</button></div></td>
      </tr>) : null}
    </BangNhanSu>
    {ds.data && <p aria-live="polite" className="border-t border-line px-4 py-3 text-sm text-muted">{ds.data.length} nhân viên</p>}
    {selection !== null && <HoSoDrawer key={selection} id={selection} docBanNhap={docBanNhap} close={() => setSelection(null)}
      saved={() => { setSelection(null); ds.reload(); setToast(selection ? 'Đã lưu hồ sơ nhân viên.' : 'Đã thêm hồ sơ nhân viên.'); }} />}
    <Toast message={toast} onDismiss={dismiss} />
    {cauHinh && <CauHinhViTri nhanVien={cauHinh} docBanNhap={docBanNhap} close={() => setCauHinh(null)}
      done={() => { setCauHinh(null); setToast('Đã cập nhật vị trí làm việc.'); }} />}
  </section>;
}

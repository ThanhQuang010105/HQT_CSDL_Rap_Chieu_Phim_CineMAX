import React, { useState } from 'react';
import { duongDanNhanSu, goiNhanSu } from '../../../api/nhanSu';
import Icon from '../../../components/Icon';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import TruongNhap from '../danh-muc/TruongNhap';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { loaiNhanVien, maNhanVien, oNhap } from './GiaoDienNhanSu';
import { ChonViTriNhanVien } from './CauHinhPhanCa';
import useDuLieuNhanSu from './useDuLieuNhanSu';

const rong = { hoTen: '', ngaySinh: '', gioiTinh: '', cmndCccd: '', dienThoai: '', diaChi: '', loaiNV: '', chucVu: '',
  loaiHinhLamViec: '', hinhThucLuong: '', luongCoBan: '', trangThai: 'Đang làm' };
const truongLuong = new Set(['loaiHinhLamViec', 'hinhThucLuong']);
const nhanLuong = { 'Theo tháng': 'Lương cơ bản (đ/tháng)', 'Theo giờ': 'Đơn giá (đ/giờ)' };
const fields = [
  ['hoTen', 'Họ và tên', { required: true, maxLength: 100 }, true],
  ['ngaySinh', 'Ngày sinh', { required: true, type: 'date' }],
  ['gioiTinh', 'Giới tính', { options: ['Nam', 'Nữ', 'Khác'], required: true }],
  ['cmndCccd', 'CMND / CCCD', { required: true, pattern: '[0-9]{9}([0-9]{3})?', inputMode: 'numeric', maxLength: 12 }],
  ['dienThoai', 'Điện thoại', { required: true, type: 'tel', pattern: '0[0-9]{9}', maxLength: 10 }],
  ['diaChi', 'Địa chỉ', { maxLength: 200 }, true],
  ['loaiNV', 'Loại nhân viên', { options: loaiNhanVien, required: true }],
  ['chucVu', 'Chức vụ', { maxLength: 50 }],
  ['loaiHinhLamViec', 'Loại hình làm việc', { options: ['Full-time', 'Part-time'] }],
  ['trangThai', 'Trạng thái làm việc', { options: ['Đang làm', 'Nghỉ việc'], required: true }],
  ['hinhThucLuong', 'Hình thức lương', { options: ['Theo tháng', 'Theo giờ'] }],
  ['luongCoBan', 'Lương cơ bản (đ)', { required: true, type: 'number', min: 0.01, step: 0.01 }],
];

export default function HoSoDrawer({ id, docBanNhap, close, saved }) {
  const url = duongDanNhanSu(id ? 'nhan-vien/' + id : 'nhan-vien');
  const detail = useDuLieuNhanSu(id ? url : null);
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(null);
  const baseline = id ? detail.data : rong;
  const values = { ...baseline, ...draft };
  const khoaLuong = Boolean(id) && baseline?.coTheSuaLuong === false;
  const danhMucViTri = useDuLieuNhanSu(!id && values.loaiNV ? duongDanNhanSu('nhan-vien/vi-tri', { loaiNV: values.loaiNV }) : null);
  const dirty = Boolean(baseline && Object.keys(draft).some(key => String(draft[key]) !== String(baseline[key] ?? '')));
  const viTriDaChon = draft.viTri ?? danhMucViTri.data?.viTri.map(v => v.maViTri) ?? [];
  const luuDuoc = !busy && dirty && (id || danhMucViTri.data);
  const sapNghiViec = Boolean(id) && baseline?.trangThai === 'Đang làm' && values.trangThai === 'Nghỉ việc';

  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Hồ sơ nhân viên',
    description: 'Thông tin hồ sơ đang chỉnh sửa sẽ bị bỏ nếu rời trang.', cancelLabel: 'Tiếp tục nhập' });

  function dismiss() {
    if (dirty) setConfirm(true);
    else close();
  }

  async function save(event) {
    event.preventDefault();
    if (!luuDuoc) return;
    setBusy(true);
    setError(null);
    try {
      const body = { ...values, hoTen: values.hoTen.trim(), luongCoBan: Number(values.luongCoBan),
        loaiHinhLamViec: values.loaiHinhLamViec || null, hinhThucLuong: values.hinhThucLuong || null };
      if (!id) body.viTri = viTriDaChon;
      await goiNhanSu(url, { method: id ? 'PUT' : 'POST', body });
      saved();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <SideDrawer title={id ? 'Chỉnh sửa hồ sơ' : 'Thêm nhân viên'} subtitle={id ? maNhanVien(id) : undefined}
      busy={busy} onDismiss={dismiss}>
      {detail.loading && <p role="status" className="p-6 text-sm text-muted">Đang tải hồ sơ…</p>}
      {detail.error && <div className="space-y-3 p-6"><InlineError>{detail.error}</InlineError>
        <button type="button" className={kieuNutPhu} onClick={detail.reload}>Thử lại</button></div>}
      {baseline && <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
        <fieldset disabled={busy} className="grid content-start gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {khoaLuong && <p className="text-sm text-muted sm:col-span-2">Chỉ quản trị viên được sửa mức lương, hình thức lương hoặc loại hình làm việc của quản lý.</p>}
          {fields.map(([name, label, attrs, wide]) => {
            const { options, ...props } = attrs;
            const fieldId = 'ho-so-' + name;
            const fieldError = name === 'cmndCccd' && error?.maKetQua === 'CCCD_DA_TON_TAI' ? error.message : undefined;
            const hienCanhBao = name === 'trangThai' && sapNghiViec;
            const laTruongLuong = truongLuong.has(name);
            const nhan = name === 'luongCoBan' ? nhanLuong[values.hinhThucLuong] ?? label : label;
            const binding = { id: fieldId, className: oNhap, value: values[name] ?? '',
              disabled: khoaLuong && (truongLuong.has(name) || name === 'luongCoBan' || name === 'loaiNV'),
              onChange: e => {
                const value = e.target.value;
                setDraft(current => {
                  const next = { ...current, [name]: value };
                  if (!id && name === 'loaiNV') next.viTri = undefined;
                  if (name === 'hinhThucLuong')
                    next.luongCoBan = value === baseline.hinhThucLuong ? baseline.luongCoBan : '';
                  return next;
                });
                setError(null);
              } };
            return <div key={name} className={wide ? 'sm:col-span-2' : ''}>
              <TruongNhap name={fieldId} label={nhan} error={fieldError}>
                {options ? <select {...binding} required={props.required || (laTruongLuong && !id)}
                  aria-describedby={hienCanhBao ? fieldId + '-mo-ta' : undefined}>
                  <option value="" disabled={laTruongLuong && (!id || Boolean(baseline[name]))}>
                    {laTruongLuong && id ? 'Chưa thiết lập' : 'Chọn ' + label.toLocaleLowerCase('vi-VN')}
                  </option>
                  {options.filter(option => name !== 'loaiNV' || option !== 'Quản lý' || baseline.loaiNV === 'Quản lý').map(option => <option key={option}>{option}</option>)}
                </select> : <input {...props} {...binding} aria-invalid={Boolean(fieldError)} aria-describedby={fieldError ? fieldId + '-loi' : undefined} />}
              </TruongNhap>
              {hienCanhBao && <p id={fieldId + '-mo-ta'} role="status" className="mt-1 text-xs text-amber-800">
                Khi lưu, hệ thống sẽ hủy ca đang trực và các ca sắp tới của nhân viên này.
              </p>}
            </div>;
          })}
          {!id && values.loaiNV && <div className="border-t border-line pt-3 sm:col-span-2">
            {danhMucViTri.loading && <p role="status" className="text-sm text-muted">Đang tải vị trí…</p>}
            {danhMucViTri.error && <InlineError>{danhMucViTri.error} <button type="button" className="underline" onClick={danhMucViTri.reload}>Thử lại</button></InlineError>}
            {danhMucViTri.data && <ChonViTriNhanVien danhSach={danhMucViTri.data.viTri} daChon={viTriDaChon}
              onChange={viTri => { setDraft(current => ({ ...current, viTri })); setError(null); }} />}
          </div>}
          {error && error.maKetQua !== 'CCCD_DA_TON_TAI' && <div className="sm:col-span-2"><InlineError>{error.message}</InlineError></div>}
        </fieldset>
        <div className="mt-auto flex shrink-0 justify-end gap-2 border-t border-line px-6 py-4">
          <button type="button" className={kieuNutPhu} disabled={busy} onClick={dismiss}>Hủy</button>
          <button type="submit" className={kieuNutChinh + ' gap-2'} disabled={!luuDuoc}><Icon name="save" />{busy ? 'Đang lưu…' : 'Lưu hồ sơ'}</button>
        </div>
      </form>}
    </SideDrawer>
    <ConfirmDialog open={confirm} title="Bỏ thay đổi hồ sơ?" tone="warning"
      description="Những thông tin chưa lưu sẽ bị bỏ." confirmLabel="Bỏ thay đổi" cancelLabel="Tiếp tục nhập"
      onConfirm={close} onDismiss={() => setConfirm(false)} />
  </>;
}

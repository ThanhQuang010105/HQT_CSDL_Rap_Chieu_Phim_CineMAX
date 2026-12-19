import React, { useRef, useState } from 'react';
import SideDrawer from '../../../components/ui/SideDrawer';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import TruongNhap from '../../quan-ly/danh-muc/TruongNhap';
import { goiTaiKhoan, taoHoSoQuanLy } from '../../../api/taiKhoanNhanVien';
import { hoSoQuanLyRong, kiemTraHoSoQuanLy } from './managerProfile';
import '../cum-rap/cinema.css';

export default function ManagerProfileDrawer({ docBanNhap, onCreated, onDismiss }) {
  const [values, setValues] = useState({ ...hoSoQuanLyRong });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [creationKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(hoSoQuanLyRong);
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Hồ sơ quản lý chưa lưu', description: 'Các thông tin hồ sơ đang nhập sẽ bị bỏ.' });
  function dismiss() { if (!busy) { if (dirty) setDiscard(true); else onDismiss(); } }
  const fields = [
    ['hoTen', 'Họ và tên *', { maxLength: 100 }], ['ngaySinh', 'Ngày sinh *', { type: 'date' }],
    ['gioiTinh', 'Giới tính *', { options: ['Nam', 'Nữ', 'Khác'] }], ['cmndCccd', 'CMND / CCCD *', { maxLength: 12, inputMode: 'numeric' }],
    ['dienThoai', 'Điện thoại *', { type: 'tel', maxLength: 10 }], ['diaChi', 'Địa chỉ', { maxLength: 200 }],
    ['chucVu', 'Chức vụ', { maxLength: 50 }], ['loaiHinhLamViec', 'Loại hình làm việc', { options: ['Full-time', 'Part-time'] }],
    ['hinhThucLuong', 'Hình thức lương', { options: ['Theo tháng', 'Theo giờ'] }],
    ['luongCoBan', values.hinhThucLuong === 'Theo giờ' ? 'Đơn giá (đ/giờ) *' : 'Lương cơ bản (đ/tháng) *', { type: 'number', min: '0.01', step: '0.01' }],
  ];
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    const issues = kiemTraHoSoQuanLy(values);
    setErrors(issues);
    if (Object.keys(issues).length) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const result = await taoHoSoQuanLy({ ...values, hoTen: values.hoTen.trim(), luongCoBan: Number(values.luongCoBan),
        diaChi: values.diaChi || null, chucVu: values.chucVu || null, khoaTao: creationKey });
      const profile = (await goiTaiKhoan()).find(person => person.maNhanVien === result.maNhanVien);
      if (!profile) throw new Error('Hồ sơ đã lưu nhưng chưa tải được. Hãy thử lại để tiếp tục với cùng hồ sơ.');
      onCreated(profile);
    } catch (failure) {
      setError(failure.message);
      const issues = {};
      for (const [key, messages] of Object.entries(failure.fields ?? {})) issues[key[0].toLowerCase() + key.slice(1)] = messages.join(' ');
      if (failure.maKetQua === 'CCCD_DA_TON_TAI') issues.cmndCccd = failure.message;
      setErrors(issues);
    } finally { lock.current = false; setBusy(false); }
  }
  return <SideDrawer title="Thêm hồ sơ quản lý" subtitle="Bước 1 · Lưu hồ sơ, sau đó cấp tài khoản" widthClass="max-w-[620px]" busy={busy} onDismiss={dismiss}>
    <form className="cinema-form" noValidate onSubmit={submit}>
      <div className="cinema-form-body space-y-4">
        {error && <InlineError>{error}</InlineError>}
        <p className="rounded-lg bg-canvas p-3 text-xs text-muted">Hồ sơ mới thuộc vai trò <strong className="text-ink">Quản lý</strong>, trạng thái Đang làm. Chưa gán rạp và chưa có tài khoản đăng nhập.</p>
        <fieldset disabled={busy} className="cinema-form-columns">
          {fields.map(([name, label, options]) => {
            const { options: choices, ...attrs } = options;
            const id = 'manager-profile-' + name;
            const input = { id, name, value: values[name], ...attrs, className: 'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink',
              'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? id + '-loi' : undefined,
              onChange: e => { setValues({ ...values, [name]: e.target.value }); setErrors({ ...errors, [name]: '' }); },
              onBlur: () => setErrors(old => ({ ...old, [name]: kiemTraHoSoQuanLy(values)[name] })) };
            return <TruongNhap key={name} name={id} label={label} error={errors[name]}>{choices
              ? <select {...input}>{!values[name] && <option value="">Chọn</option>}{choices.map(choice => <option key={choice}>{choice}</option>)}</select>
              : <input {...input} />}</TruongNhap>;
          })}
        </fieldset>
      </div>
      <footer className="cinema-form-footer"><button type="button" className={dialogSecondary} disabled={busy} onClick={dismiss}>Hủy</button>
        <button className={dialogPrimary} disabled={busy}>{busy ? 'Đang tạo hồ sơ…' : 'Tạo hồ sơ và tiếp tục'}</button></footer>
    </form>
    <ConfirmDialog open={discard} title="Bỏ hồ sơ đang nhập?" confirmLabel="Bỏ thay đổi" onDismiss={() => setDiscard(false)} onConfirm={onDismiss} />
  </SideDrawer>;
}

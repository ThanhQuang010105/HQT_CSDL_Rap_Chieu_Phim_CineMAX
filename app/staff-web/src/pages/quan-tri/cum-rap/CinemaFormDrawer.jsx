import React, { useRef, useState } from 'react';
import SideDrawer from '../../../components/ui/SideDrawer';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import TaiAnhDanhMuc from '../../quan-ly/danh-muc/TaiAnhDanhMuc';
import { docChiTietCumRap, luuCumRap, taiAnhCumRap, xoaAnhCumRap } from '../../../api/cumRap';
import { goiTaiKhoan } from '../../../api/taiKhoanNhanVien';
import ManagerOnboardingDrawer from '../tai-khoan/ManagerOnboardingDrawer';
import { Plus } from 'lucide-react';

const initial = item => ({ tenCumRap: item?.tenCumRap ?? '', thanhPho: item?.thanhPho ?? '', diaChi: item?.diaChi ?? '',
  dienThoai: item?.dienThoai ?? '', email: item?.email ?? '', ngayKhaiTruong: item?.ngayKhaiTruong?.slice(0, 10) ?? '', maQuanLy: item?.maQuanLy ?? '' });
function validation(form) {
  const errors = {};
  for (const key of ['tenCumRap', 'thanhPho', 'diaChi']) if (!form[key].trim()) errors[key] = 'Vui lòng nhập thông tin này.';
  if (form.dienThoai && !/^0\d{9,10}$/.test(form.dienThoai)) errors.dienThoai = 'Nhập số điện thoại bắt đầu bằng 0, gồm 10–11 số.';
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Email không hợp lệ.';
  return errors;
}
export default function CinemaFormDrawer({ item, managers, onDismiss, onSaved, docBanNhap }) {
  const [persisted, setPersisted] = useState(item);
  const [form, setForm] = useState(() => initial(item));
  const [baseline, setBaseline] = useState(() => initial(item));
  const [file, setFile] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [discard, setDiscard] = useState(false);
  const [managerOptions, setManagerOptions] = useState(managers);
  const [managerFlow, setManagerFlow] = useState(null);
  const [managerNotice, setManagerNotice] = useState('');
  const [managerLoading, setManagerLoading] = useState(false);
  const managerDraft = useRef(null);
  const lock = useRef(false);
  const [creationKey] = useState(() => crypto.randomUUID());
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline) || !!file || removeImage;
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy: busy || !!managerFlow || managerLoading, title: 'Cụm rạp chưa lưu', description: 'Các thay đổi chưa lưu sẽ bị bỏ.' });
  const dismiss = () => { if (!busy && !managerLoading && !managerFlow) { if (dirty) setDiscard(true); else onDismiss(); } };
  function bind(name, maxLength) {
    return { name, value: form[name], maxLength, 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? name + '-error' : undefined,
      onChange: e => { setForm({ ...form, [name]: e.target.value }); setErrors({ ...errors, [name]: '' }); },
      onBlur: () => setErrors(previous => ({ ...previous, [name]: validation(form)[name] })) };
  }
  const field = (name, label, type = 'text', maxLength) => <div className="cinema-field"><label htmlFor={'cinema-field-' + name}>{label}</label>
    <input id={'cinema-field-' + name} {...bind(name, maxLength)} type={type} />{errors[name] && <span role="alert" id={name + '-error'}>{errors[name]}</span>}</div>;
  async function save(event) {
    event.preventDefault();
    if (lock.current || managerLoading || managerFlow) return;
    const nextErrors = validation(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    lock.current = true; setBusy(true); setError('');
    let saved = persisted;
    let metadataSaved = false;
    try {
      const data = { ...form, dienThoai: form.dienThoai || null, email: form.email || null,
        ngayKhaiTruong: form.ngayKhaiTruong || null, maQuanLy: form.maQuanLy ? Number(form.maQuanLy) : null, phienBan: saved?.phienBan, khoaTao: creationKey };
      const result = await luuCumRap(saved?.maCumRap, data);
      saved = { ...saved, maCumRap: result.maCumRap };
      setPersisted(saved);
      metadataSaved = true;
      saved = await docChiTietCumRap(result.maCumRap);
      setPersisted(saved); setBaseline({ ...form });
      if (Object.keys(form).some(key => String(initial(saved)[key] ?? '').trim() !== String(form[key] ?? '').trim()))
        throw new Error('Rạp đã có thông tin khác với bản nhập. Đã tải lại dữ liệu hiện tại; hãy kiểm tra trước khi lưu tiếp.');
      // Persist the cinema first; an image retry uses the same ID instead of creating a second cinema.
      if (file) { setProgress(0); await taiAnhCumRap(saved, file, setProgress); }
      else if (removeImage && saved.objectKey) await xoaAnhCumRap(saved);
      onSaved(saved.maCumRap, true, 'Đã lưu cụm rạp.');
    } catch (failure) {
      if (metadataSaved && saved?.maCumRap) {
        try {
          const current = await docChiTietCumRap(saved.maCumRap);
          setPersisted(current); setForm(initial(current)); setBaseline(initial(current));
          if (failure.status === 409) setRemoveImage(false);
        } catch { /* Keep the last confirmed version. */ }
      }
      setError(failure.message + (saved && !item ? ' Cụm rạp đã được tạo; có thể thử lưu ảnh lại tại đây.' : ''));
      const fields = {};
      for (const [key, values] of Object.entries(failure.fields ?? {})) fields[key[0].toLowerCase() + key.slice(1)] = values.join(' ');
      setErrors(fields);
      if (metadataSaved && saved) onSaved(saved.maCumRap, false);
    } finally { lock.current = false; setBusy(false); setProgress(null); }
  }
  const selectedManager = managerOptions.find(person => String(person.maNhanVien) === String(form.maQuanLy));
  async function openManagerAccount() {
    if (managerLoading || !selectedManager) return;
    setManagerLoading(true); setError('');
    try {
      const profile = (await goiTaiKhoan()).find(person => person.maNhanVien === selectedManager.maNhanVien);
      if (!profile) throw new Error('Không tìm thấy hồ sơ quản lý. Hãy tải lại cụm rạp.');
      setManagerFlow({ profile });
    } catch (failure) { setError(failure.message); }
    finally { setManagerLoading(false); }
  }
  return <SideDrawer title={persisted ? 'Chỉnh sửa cụm rạp' : 'Thêm cụm rạp'} subtitle="Thông tin chuỗi rạp CineMax" widthClass="max-w-[620px]" busy={busy || !!managerFlow || managerLoading} onDismiss={dismiss}>
    <form className="cinema-form" noValidate onSubmit={save}>
      <div className="cinema-form-body">
        {error && <InlineError>{error}</InlineError>}
        <fieldset disabled={busy}><legend>Thông tin chung</legend>
          {field('tenCumRap', 'Tên cụm rạp *', 'text', 100)}
          {field('ngayKhaiTruong', 'Ngày dự kiến khai trương', 'date')}
        </fieldset>
        <fieldset disabled={busy}><legend>Địa chỉ và liên hệ</legend>
          {field('thanhPho', 'Tỉnh / thành phố *', 'text', 30)}
          {field('diaChi', 'Địa chỉ cụ thể *', 'text', 200)}
          <div className="cinema-form-columns">{field('dienThoai', 'Số điện thoại', 'tel', 11)}{field('email', 'Email liên hệ', 'email', 254)}</div>
        </fieldset>
        <fieldset disabled={busy}><legend>Ảnh đại diện</legend>
          <TaiAnhDanhMuc widePreview item={!removeImage && persisted?.objectKey ? { maAnhDaiDien: true, objectKey: persisted.objectKey } : null}
            file={file} busy={busy} onUpload={value => { setFile(value); setRemoveImage(false); }} onRemove={() => setFile(null)} onRetry={event => event.currentTarget.form?.requestSubmit()} />
          {persisted?.objectKey && !removeImage && <button type="button" className="cinema-danger" onClick={() => { setRemoveImage(true); setFile(null); }}>Xóa ảnh đại diện</button>}
          {removeImage && <p className="text-muted text-sm">Ảnh sẽ được xóa khi lưu. <button type="button" className="underline" onClick={() => setRemoveImage(false)}>Hoàn tác</button></p>}
          <p className="text-xs text-muted">Ảnh ngang 16:9 · Khuyến nghị 1280 × 720 px. Ảnh được lưu khi gửi form.</p>
          {progress !== null && <div role="status">Đang tải ảnh {progress}%<progress aria-label="Tiến trình tải ảnh" max={100} value={progress} /></div>}
        </fieldset>
        <fieldset disabled={busy}><legend>Nhân viên quản lý</legend>
          <label className="cinema-field">Phân công quản lý<select {...bind('maQuanLy')}>
            <option value="">Chưa phân công — bổ sung sau</option>
            {managerOptions.filter(manager => !manager.maCumRapQuanLy || manager.maCumRapQuanLy === persisted?.maCumRap).map(manager =>
              <option key={manager.maNhanVien} value={manager.maNhanVien}>{manager.hoTen} · NV-{manager.maNhanVien}{manager.trangThaiTaiKhoan !== 'Hoạt động' ? ' · Chưa có tài khoản hoạt động' : ''}</option>)}
          </select></label><p className="text-xs text-muted">Quản lý có tài khoản hoạt động được đăng nhập và quản lý rạp đã phân công mà không cần chờ tới ca. Thay đổi phân công yêu cầu đăng nhập lại.</p>
          {!managerOptions.some(person => !person.maCumRapQuanLy || person.maCumRapQuanLy === persisted?.maCumRap) && <p className="text-xs text-muted">Chưa có quản lý phù hợp để phân công. Bạn có thể tạo hồ sơ mới ngay tại đây.</p>}
          <div className="flex flex-wrap gap-2"><button type="button" className={dialogSecondary + ' gap-2'} onClick={() => setManagerFlow({ profile: null })}><Plus size={16} />Thêm hồ sơ quản lý</button>
            {selectedManager && selectedManager.trangThaiTaiKhoan !== 'Hoạt động' && <button type="button" className={dialogSecondary} disabled={managerLoading} onClick={openManagerAccount}>
              {managerLoading ? 'Đang tải…' : selectedManager.trangThaiTaiKhoan === 'Chưa có tài khoản' ? 'Cấp tài khoản' : 'Quản lý tài khoản'}</button>}</div>
          {managerNotice && <p role="status" className="rounded-lg bg-canvas p-3 text-xs text-muted">{managerNotice}</p>}
        </fieldset>
        {!persisted && <p className="cinema-preparation">Trạng thái khởi tạo: <strong>Chuẩn bị vận hành</strong>. Kích hoạt sau khi hoàn tất thiết lập.</p>}
      </div>
      <footer className="cinema-form-footer"><button type="button" className={dialogSecondary} disabled={busy || managerLoading || !!managerFlow} onClick={dismiss}>Hủy</button>
        <button className={dialogPrimary} disabled={busy || managerLoading || !!managerFlow}>{busy ? 'Đang lưu…' : 'Lưu cụm rạp'}</button></footer>
    </form>
    <ConfirmDialog open={discard} title="Bỏ thay đổi chưa lưu?" confirmLabel="Bỏ thay đổi" onDismiss={() => setDiscard(false)} onConfirm={onDismiss} />
    {managerFlow && <ManagerOnboardingDrawer key={managerFlow.profile?.maNhanVien || 'new'} initialProfile={managerFlow.profile} docBanNhap={managerDraft}
      onDismiss={() => setManagerFlow(null)} onDone={profile => {
        setManagerOptions(old => [...old.filter(person => person.maNhanVien !== profile.maNhanVien), profile]);
        setForm(old => ({ ...old, maQuanLy: profile.maNhanVien })); setManagerFlow(null);
        setManagerNotice('Đã lưu hồ sơ ' + profile.hoTen + (profile.trangThaiTaiKhoan === 'Hoạt động' ? ' và tài khoản hoạt động.' : '; chưa cấp tài khoản.') + ' Chọn Lưu cụm rạp để hoàn tất phân công.');
      }} />}
  </SideDrawer>;
}

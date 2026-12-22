import React, { useRef, useState } from 'react';
import { capNhatKhachVangLaiPhieuDat } from '../../api/datVe';
import { loiThongTinNhanVe } from '../../utils/datVeHelpers';
import { useBooking } from '../booking/BookingState';

export default function GuestContact({ booking, contact, saveContact, title = 'Thông tin nhận vé', editable, editing, setEditing, onSaved }) {
  const phieu = booking?.phieu ?? contact;
  const { active, put, runExclusive } = useBooking();
  const saved = !editing && phieu.maKhachHang > 0 && phieu.tenKhachHang && phieu.dienThoai;
  const [draft, setDraft] = useState({ name: phieu.tenKhachHang ?? '', phone: phieu.dienThoai ?? '', email: phieu.email ?? '' });
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const nameInput = useRef(null);
  const phoneInput = useRef(null);
  const emailInput = useRef(null);

  async function submit(event) {
    event.preventDefault();
    const id = phieu.maDatVe;
    if (busy || !editable || (!saveContact && !active(id, null))) return;
    const data = { hoTen: draft.name.trim(), dienThoai: draft.phone.trim(), email: draft.email.trim() || null };
    const validation = loiThongTinNhanVe(data);
    setErrors(validation);
    setFeedback('');
    const field = Object.keys(validation)[0];
    if (field) {
      ({ name: nameInput, phone: phoneInput, email: emailInput })[field].current?.focus();
      return;
    }
    setBusy(true);
    try {
      if (saveContact) {
        if (await saveContact(data) !== false) { setEditing(false); onSaved(); }
        return;
      }
      await runExclusive(async () => {
        const result = await capNhatKhachVangLaiPhieuDat(id, {
          hoTenKhachVangLai: data.hoTen, dienThoaiKhachVangLai: data.dienThoai, emailKhachVangLai: data.email,
        });
        if (!active(id, null)) return;
        const update = result?.phieuDat;
        if (result?.maKetQua !== 'OK' || update?.maDatVe !== id || !(update.maKhachHang > 0)
          || update.trangThaiPhieu !== 'Đang giữ chỗ' || update.trangThaiHoaDon !== 'Chờ thanh toán'
          || update.dienThoai !== data.dienThoai || update.tenKhachHang !== data.hoTen)
          throw new Error('Chưa xác nhận được thông tin nhận vé. Vui lòng kiểm tra lại.');
        if (put({ ...update, email: data.email }, null)) { setEditing(false); onSaved(); }
      });
    } catch (failure) { if (saveContact || active(id, null)) setFeedback(failure.message); }
    finally { setBusy(false); }
  }

  return <div id="guest-contact-form">
    <h2>{title}</h2>
    <form id="guest-contact-editor" noValidate hidden={Boolean(saved)} onSubmit={submit}>
      {[['name', 'Họ và tên', 'text', 'name', nameInput], ['phone', 'Số điện thoại', 'tel', 'tel', phoneInput],
        ['email', 'Email (không bắt buộc)', 'email', 'email', emailInput]].map(([key, text, type, auto, input]) =>
        <React.Fragment key={key}><label className="field">{text}<input ref={input} id={'guest-' + key} type={type} autoComplete={auto} maxLength={100}
          value={draft[key]} placeholder={text} aria-required={key !== 'email'} readOnly={!editable || busy} aria-invalid={Boolean(errors[key])} aria-describedby={'guest-' + key + '-error'}
          onChange={e => setDraft(values => ({ ...values, [key]: e.target.value }))} /></label>
          <p className="field-error" id={'guest-' + key + '-error'} role="alert">{errors[key]}</p></React.Fragment>)}
      <p className="field-error" id="guest-save-error" role="alert">{feedback}</p>
      <button id="guest-save" className="btn-action btn-primary cinema-cta" disabled={!editable || busy}>{busy ? 'Đang lưu…' : 'Tiếp tục'}</button>
    </form>
    <div id="guest-contact-saved" hidden={!saved}><div role="status"><strong>{phieu.tenKhachHang}</strong><div id="guest-saved-phone">{phieu.dienThoai}</div>
      <div>{phieu.email}</div></div>
      <button id="guest-edit" className="btn-action btn-ghost" disabled={!editable} onClick={() => { setEditing(true); requestAnimationFrame(() => nameInput.current?.focus()); }}>Sửa thông tin</button>
    </div>
  </div>;
}

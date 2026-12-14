import { capNhatKhachVangLaiPhieuDat } from '../api/datVe.js';
import { loiThongTinNhanVe } from './datVeHelpers.js';

export function ganThongTinNhanVe(bridge) {
  const form = document.getElementById('guest-contact-editor');
  const summary = document.getElementById('guest-contact-saved');
  const saveButton = document.getElementById('guest-save');
  const editButton = document.getElementById('guest-edit');
  const feedback = document.getElementById('guest-save-error');
  const fields = {
    name: document.getElementById('guest-name'),
    phone: document.getElementById('guest-phone'),
    email: document.getElementById('guest-email'),
  };
  let saved = null;
  let saving = false;
  let version = 0;

  function render(canEdit) {
    form.hidden = Boolean(saved);
    summary.hidden = !saved;
    saveButton.disabled = !canEdit || saving;
    editButton.disabled = !canEdit;
    for (const field of Object.values(fields)) field.readOnly = !canEdit || saving;
  }

  function showErrors(errors) {
    for (const [key, field] of Object.entries(fields)) {
      document.getElementById(field.id + '-error').textContent = errors[key] || '';
      field.setAttribute('aria-invalid', String(Boolean(errors[key])));
    }
  }

  function reset() {
    version++;
    saved = null;
    saving = false;
    form.reset();
    showErrors({});
    feedback.textContent = '';
    saveButton.textContent = 'Lưu thông tin';
    for (const key of Object.keys(fields)) document.getElementById('guest-saved-' + key).textContent = '';
  }

  editButton.addEventListener('click', () => {
    saved = null;
    bridge.renderPaymentState();
    fields.name.focus();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || saved || bridge.isLoggedIn || !bridge.hasLiveHold() || saveButton.disabled) return;
    if (!bridge.bookingDemo && !bridge.liveBookingId) return;
    const contact = {
      hoTen: fields.name.value.trim(),
      dienThoai: fields.phone.value.trim(),
      email: fields.email.value.trim() || null,
    };
    feedback.textContent = '';
    const errors = loiThongTinNhanVe(contact);
    showErrors(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      fields[firstInvalid].focus();
      return;
    }

    const id = bridge.liveBookingId;
    const request = ++version;
    const isCurrent = () => version === request && bridge.liveBookingId === id && !bridge.isLoggedIn;
    saving = true;
    saveButton.textContent = 'Đang lưu…';
    bridge.renderPaymentState();
    try {
      if (!bridge.bookingDemo) {
        const result = await capNhatKhachVangLaiPhieuDat(id, {
          hoTenKhachVangLai: contact.hoTen,
          dienThoaiKhachVangLai: contact.dienThoai,
          emailKhachVangLai: contact.email,
        });
        if (!isCurrent() || !bridge.hasLiveHold()) return;
        const booking = result?.phieuDat;
        if (result?.maKetQua !== 'OK' || booking?.maDatVe !== id || !(booking.maKhachHang > 0)
          || booking.trangThaiPhieu !== 'Đang giữ chỗ' || booking.trangThaiHoaDon !== 'Chờ thanh toán'
          || booking.dienThoai !== contact.dienThoai || booking.tenKhachHang !== contact.hoTen) {
          throw new Error('Chưa xác nhận được thông tin nhận vé. Vui lòng kiểm tra lại.');
        }
        bridge.completeLiveGuestAttach(booking);
      }
      if (!bridge.hasLiveHold()) return;
      saved = contact;
      document.getElementById('guest-saved-name').textContent = '✓ ' + contact.hoTen;
      document.getElementById('guest-saved-phone').textContent = contact.dienThoai;
      document.getElementById('guest-saved-email').textContent = contact.email || '';
    } catch (error) {
      if (isCurrent()) feedback.textContent = error.message || 'Không thể lưu thông tin nhận vé.';
    } finally {
      if (isCurrent()) {
        saving = false;
        saveButton.textContent = 'Lưu thông tin';
        bridge.renderPaymentState();
        if (saved) document.getElementById('booking-payment').focus();
      }
    }
  });

  return { render, reset, get saved() { return saved; } };
}

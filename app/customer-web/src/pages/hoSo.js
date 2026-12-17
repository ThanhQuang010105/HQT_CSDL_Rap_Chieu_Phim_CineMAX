import { docMaPhieu } from './maPhieu.js';
import { getCurrentCustomer } from '../api/auth.js';
import { goiKhach } from '../api/khach.js';

const choGuiLai = new Map();
const titles = {
  'dang-ky': 'Đăng ký thành viên',
  'ho-so': 'Cập nhật hồ sơ',
  'doi-mat-khau': 'Đổi mật khẩu',
  'quen-mat-khau': 'Đặt lại mật khẩu',
};
const base = 'auth/khach-hang/';

export function ganHoSo(bridge) {
  const menu = document.querySelector('#account-menu .account-links');
  const links = document.createElement('span');
  links.hidden = true;
  for (const mode of ['ho-so', 'doi-mat-khau']) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-link';
    btn.textContent = titles[mode];
    btn.onclick = async () => {
      document.getElementById('account-menu').open = false;
      try {
        const kh = await getCurrentCustomer();
        if (kh && bridge.isLoggedIn) moHoSo(bridge, mode, kh);
        else if (!kh && bridge.isLoggedIn) bridge.expireSession();
      } catch (err) { bridge.showToast(err.message); }
    };
    links.append(btn);
  }
  menu.append(links);
  bridge.resetCustomerViews = state => {
    links.hidden = !state;
    if (document.querySelector('.ho-so-khach')) bridge.closeSystemModal();
  };
}

export function moHoSo(bridge, mode, kh) {
  const dangKy = mode === 'dang-ky';
  const sua = mode === 'ho-so';
  const doi = mode === 'doi-mat-khau';
  const canEmail = !doi;
  const htmlContent = `<form class="ho-so-khach">
    ${dangKy ? '<label class="field">Tên đăng nhập<input name="tenDangNhap" autocomplete="username" maxlength="50" required></label>' : ''}
    ${dangKy || sua ? `
      <label class="field">Họ tên<input name="hoTen" autocomplete="name" maxlength="100" required></label>
      <label class="field">Số điện thoại<input type="tel" name="dienThoai" autocomplete="tel" pattern="0[0-9]{9}" maxlength="10" required></label>` : ''}
    ${canEmail ? `<label class="field">Email<input type="email" name="email" autocomplete="email" maxlength="100" required></label>
      <div class="otp-group">
        <button class="btn-action btn-ghost" type="button">Gửi mã qua email</button>
        <label class="field">Mã xác minh · 5 phút<input inputmode="numeric" autocomplete="one-time-code" name="otp" pattern="[0-9]{6}" maxlength="6"></label>
      </div>` : ''}
    ${dangKy ? '<label class="field">Liên kết phiếu vãng lai đã trả tiền (tùy chọn)<input name="maDatVe" placeholder="PD-123 hoặc 123 trên trình duyệt này" maxlength="20"></label>' : ''}
    ${sua || doi ? `<label class="field">Mật khẩu hiện tại<input type="password" name="${sua ? 'matKhau' : 'matKhauCu'}" autocomplete="current-password" maxlength="100" required></label>` : ''}
    ${!sua ? `<label class="field">Mật khẩu mới · 8 đến 100 ký tự<input type="password" name="${dangKy ? 'matKhau' : 'matKhauMoi'}" autocomplete="new-password" minlength="8" maxlength="100" required></label>
      <label class="field">Nhập lại mật khẩu mới<input type="password" name="xacNhan" autocomplete="new-password" maxlength="100" required></label>` : ''}
    ${kh ? '<small>Sau khi lưu, bạn cần đăng nhập lại trên các thiết bị.</small>' : ''}
    <p role="status" aria-live="polite"></p>
  </form>`;
  bridge.showSystemModal({
    eyebrow: 'TÀI KHOẢN KHÁCH HÀNG', title: titles[mode], htmlContent,
    confirmText: dangKy ? 'Tạo tài khoản' : 'Lưu thay đổi', cancelText: 'Đóng',
    onConfirm: () => form.requestSubmit(),
  });
  const form = document.querySelector('.ho-so-khach');
  const status = form.querySelector('[role=status]');
  const fields = form.elements;
  if (sua) for (const key of ['hoTen', 'dienThoai', 'email']) fields[key].value = kh[key] || '';
  if (canEmail) {
    const group = form.querySelector('.otp-group');
    const btn = group.querySelector('button');
    const label = btn.textContent;
    const key = () => mode + '/' + fields.email.value.trim().toLowerCase();
    let sending = false;
    let timer;
    function update() {
      clearTimeout(timer);
      const seconds = Math.ceil(((choGuiLai.get(key()) || 0) - Date.now()) / 1000);
      btn.disabled = sending || seconds > 0;
      btn.textContent = seconds > 0 ? 'Gửi lại sau ' + seconds + ' giây' : label;
      if (seconds > 0 && form.isConnected && !group.hidden) timer = setTimeout(update, 1000);
    }
    const sync = () => {
      group.hidden = sua && fields.email.value.trim().toLowerCase() === kh.email?.toLowerCase();
      fields.otp.required = !group.hidden;
      fields.otp.disabled = group.hidden;
      fields.otp.value = '';
      update();
    };
    fields.email.oninput = sync;
    sync();
    btn.onclick = async () => {
      if (!fields.email.reportValidity()) return;
      const target = key();
      sending = true;
      update();
      try {
        const res = await goiKhach(base + 'otp', { mucDich: mode, email: fields.email.value });
        choGuiLai.set(target, Date.now() + 60000);
        if (target === key()) status.textContent = res.message;
      } catch (err) { if (target === key()) status.textContent = err.message; }
      finally {
        sending = false;
        update();
        if (form.isConnected) status.scrollIntoView({ block: 'nearest' });
      }
    };
  }
  let busy = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(form));
    if (data.maDatVe?.trim()) {
      data.maDatVe = docMaPhieu(data.maDatVe);
      if (!data.maDatVe) {
        status.textContent = 'Mã phiếu không hợp lệ. Hãy nhập PD-123 hoặc 123.';
        fields.maDatVe.focus();
        return;
      }
    } else delete data.maDatVe;
    if (kh) data.maKhachHang = kh.maKhachHang;
    if (data.xacNhan && data.xacNhan !== (data.matKhauMoi || data.matKhau)) {
      status.textContent = 'Mật khẩu nhập lại chưa trùng khớp.';
      status.scrollIntoView({ block: 'nearest' });
      return;
    }
    busy = true;
    status.textContent = 'Đang xử lý…';
    try {
      await goiKhach(base + mode, data, sua ? 'PUT' : 'POST');
      if (kh) {
        bridge.clearBooking();
        bridge.setPrivilegeCards([]);
        bridge.applyLogin(false);
        bridge.openHome();
      } else if (!form.isConnected) return;
      bridge.closeSystemModal();
      bridge.openLoginModal();
      bridge.showToast(dangKy ? 'Đăng ký thành công. Mời bạn đăng nhập.' : 'Đã lưu thay đổi. Mời bạn đăng nhập lại.');
    } catch (err) {
      status.textContent = err.message;
      status.scrollIntoView({ block: 'nearest' });
    } finally { busy = false; }
  };
  form.querySelector('input').focus();
}

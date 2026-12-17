import { docMaPhieu } from './maPhieu.js';
import { goiKhach } from '../api/khach.js';
import { dinhDangTien } from './datVeHelpers.js';

function ve(box, ds) {
  box.replaceChildren();
  if (!ds.length) box.textContent = 'Chưa có giao dịch trễ được tiếp nhận hoàn.';
  for (const row of ds) {
    const entry = document.createElement('article');
    const header = document.createElement('strong');
    header.textContent = 'PD-' + row.maDatVe + ' · ' + row.trangThai;
    entry.append(header);
    const add = text => {
      const line = document.createElement('p');
      line.textContent = text;
      entry.append(line);
    };
    add(dinhDangTien(row.soTienDaThu) + ' · ' + row.phuongThuc + ' · ' + row.maGiaoDich);
    for (const [label, time] of [['Tiếp nhận', row.thoiGianTiepNhan], ['Duyệt', row.thoiGianDuyet], ['Hoàn', row.thoiGianHoan]]) {
      if (time) add(label + ' · ' + time.replace('T', ' '));
    }
    box.append(entry);
  }
}

export function ganHoanTre(bridge) {
  const history = document.getElementById('member-late-refunds');
  history.className = 'hoan-tre';
  history.innerHTML = '<h2>Lịch sử hoàn tiền</h2><p>Khoản thu trễ được hoàn về giao dịch gốc, gồm cả tiền món đã thu.</p><div role="status"></div>';
  const member = history.querySelector('[role=status]');
  const form = document.createElement('form');
  form.className = 'surface hoan-tre';
  form.innerHTML = `<h2>Tra cứu hoàn tiền giao dịch trễ</h2>
    <p>Dùng trình duyệt đã thanh toán trong vòng 30 ngày. Nếu mất cookie, hãy liên hệ quầy để xác minh.</p>
    <label class="field">Mã phiếu<input name="phieu" placeholder="PD-123" required></label>
    <label class="field">Số điện thoại đặt vé<input type="tel" name="sdt" pattern="0[0-9]{9}" required></label>
    <button class="btn-action btn-ghost">Tra cứu hoàn tiền</button><div role="status"></div>`;
  document.getElementById('view-guest-lookup').append(form);
  const guest = form.querySelector('[role=status]');
  let version = 0;
  const reset = bridge.resetIssuedBookings;
  bridge.resetIssuedBookings = () => {
    ++version;
    member.replaceChildren();
    guest.replaceChildren();
    form.reset();
    reset();
  };
  async function doc(box, path, data) {
    const req = ++version;
    box.textContent = 'Đang tra cứu…';
    try {
      const rows = await goiKhach(path, data);
      if (req === version) ve(box, rows);
    } catch (err) {
      if (req === version) box.textContent = err.status === 403
        ? 'Không tìm thấy khoản hoàn có thể xem từ phiên này. Kiểm tra mã phiếu, số điện thoại hoặc liên hệ quầy.'
        : err.message;
    }
  }
  const load = bridge.loadIssuedBookings;
  bridge.loadIssuedBookings = () => {
    const result = load();
    doc(member, 'datve/hoan-tre');
    return result;
  };
  form.oninput = () => { ++version; guest.replaceChildren(); };
  form.onsubmit = event => {
    event.preventDefault();
    const raw = docMaPhieu(form.elements.phieu.value);
    if (!raw) { guest.textContent = 'Mã phiếu không hợp lệ.'; return; }
    doc(guest, 'datve/hoan-tre/' + raw, { dienThoai: form.elements.sdt.value });
  };
}

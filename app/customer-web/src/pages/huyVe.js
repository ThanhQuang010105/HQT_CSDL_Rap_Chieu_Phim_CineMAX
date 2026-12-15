import { docChiTietPhieuDat } from '../api/datVe.js';
import { guiHuyVe } from '../api/huyVe.js';
import { veDaSanSang } from './thanhToanController.js';

export function coTheXemLichSu(phieu, id) {
  if (phieu?.maDatVe !== id || phieu?.kenhDat !== 'Online' || !Array.isArray(phieu.danhSachVe)) return false;
  if (veDaSanSang(phieu, id)) return true;
  const coVeHieuLuc = phieu.danhSachVe.some(v => v.trangThai === 'Đã xuất');
  const coSuCo = phieu.danhSachVe.some(v => v.trangThai === 'Chờ hoàn tiền/Đổi suất');
  if (coSuCo && coVeHieuLuc) return false;
  const trangThai = coVeHieuLuc ? 'Đã thanh toán' : coSuCo ? 'Chờ hoàn tiền/Đổi suất' : 'Đã hủy';
  return phieu.trangThaiPhieu === trangThai && Boolean(phieu.thanhToan?.phuongThuc)
    && (!phieu.donDichVu || ['Đã thanh toán', 'Đã giao'].includes(phieu.donDichVu.trangThai))
    && phieu.trangThaiHoaDon === 'Đã thanh toán' && phieu.thanhToan?.maThanhToan > 0
    && phieu.thanhToan.soTien > 0 && phieu.thanhToan.soTien === phieu.tongThanhToan
    && phieu.danhSachVe.some(ve => ve.hoanTien?.maHoanTien > 0)
    && phieu.danhSachVe.every(ve => ve.maVe > 0 && (ve.trangThai === 'Đã xuất'
      || (['Đã hủy', 'Chờ hoàn tiền/Đổi suất'].includes(ve.trangThai) && ve.hoanTien?.maHoanTien > 0)));
}

function tao(tag, text, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}

function noiNhan(phuongThuc) {
  return phuongThuc === 'Tiền mặt'
    ? 'Mang hóa đơn đến quầy bán vé để nhận tiền mặt.'
    : `Tiền được hoàn về nguồn thanh toán ban đầu (${phuongThuc}). Bạn không cần nhập tài khoản nhận tiền.`;
}

function hienLichSu(root, phieu, money) {
  const daHuy = phieu.danhSachVe.filter(v => v.hoanTien);
  if (!daHuy.length) return;
  root.append(tao('h2', 'Kết quả hủy vé'));
  for (const ve of daHuy) {
    const h = ve.hoanTien;
    const ketQua = h.tienHoan === 0 ? 'Không phát sinh tiền hoàn' : h.trangThai;
    const box = tao('article', '', 'payment-demo-panel');
    box.append(tao('strong', `Ghế ${ve.maGheHienThi} · VE-${ve.maVe} · ${h.loaiHuy}`),
      tao('p', `Thực trả ${money(ve.tienThucTra)} · Phí ${money(h.tienPhat)} · Hoàn ${money(h.tienHoan)}`),
      tao('strong', ketQua, 'status-pill'));
    if (h.tienHoan > 0 && h.trangThai === 'Chờ hoàn tiền') box.append(tao('p', noiNhan(phieu.thanhToan.phuongThuc)));
    if (h.thoiGianHoan && h.tienHoan > 0)
      box.append(tao('p', 'Đã hoàn lúc ' + new Date(h.thoiGianHoan).toLocaleString('vi-VN'), 'muted'));
    root.append(box);
  }
}

function hienBaoGia(box, ketQua, ds, phieu, money) {
  const dong = ketQua.danhSachVe;
  const chon = phieu.danhSachVe.filter(v => ds.includes(v.maVe));
  if (!ketQua.maBaoGia || !Array.isArray(dong) || dong.length !== ds.length ||
      !chon.every(v => dong.some(d => d.maVe === v.maVe && d.tienThucTra === v.tienThucTra
        && d.tienHoan >= 0 && d.tienPhat >= 0 && d.tienHoan + d.tienPhat === d.tienThucTra)))
    throw new Error('Không đối chiếu được chi tiết vé. Hãy tải lại phiếu.');
  box.replaceChildren(tao('h3', 'Kiểm tra trước khi hủy'));
  let tong = 0;
  for (const d of dong) {
    const ve = chon.find(v => v.maVe === d.maVe);
    box.append(tao('p', `Ghế ${ve.maGheHienThi} · ${d.loaiHuy} · Thực trả ${money(d.tienThucTra)} · Phí ${money(d.tienPhat)} · Hoàn ${money(d.tienHoan)}`));
    tong += d.tienHoan;
  }
  box.append(tao('strong', 'Tổng tiền hoàn ' + money(tong)));
  if (tong === 0) {
    const canhBao = tao('p', 'Hủy vé sẽ trả lại ghế. Bạn không được hoàn tiền.');
    canhBao.setAttribute('role', 'alert');
    box.append(canhBao);
  } else box.append(tao('p', noiNhan(ketQua.phuongThuc)));
  return tong;
}

export function ganHuyVe(bridge) {
  const root = document.getElementById('live-cancellation');
  const mo = document.getElementById('live-cancel-open');
  const money = bridge.money;
  let version = 0;
  bridge.resetTicketCancellation = () => {
    version++;
    mo.hidden = root.hidden = true;
    mo.onclick = null;
    root.replaceChildren();
  };

  bridge.showTicketCancellation = (phieu, origin) => {
    bridge.resetTicketCancellation();
    if (phieu.kenhDat !== 'Online' || !coTheXemLichSu(phieu, phieu.maDatVe)) return;
    const session = version;
    const member = Boolean(bridge.isLoggedIn);
    const active = () => version === session && member === Boolean(bridge.isLoggedIn)
      && document.getElementById('flow-step-4').classList.contains('active');
    const id = phieu.maDatVe;
    const status = tao('p', '', 'payment-note');
    status.setAttribute('role', 'status');
    const reload = tao('button', 'Cập nhật trạng thái', 'btn-action btn-ghost');
    const load = async () => {
      reload.disabled = true;
      try {
        const fresh = await docChiTietPhieuDat(id, undefined, member);
        if (!active()) return;
        if (!coTheXemLichSu(fresh, id)) throw new Error('Không đọc được lịch sử vé.');
        bridge.showIssuedBooking(fresh, origin);
      } catch (err) {
        if (active()) status.textContent = err.message || 'Hãy tra cứu lại phiếu.';
      } finally { reload.disabled = false; }
    };
    reload.onclick = load;
    hienLichSu(root, phieu, money);
    root.hidden = !phieu.danhSachVe.some(v => v.hoanTien);
    const ve = phieu.danhSachVe.filter(v => v.trangThai === 'Đã xuất' && v.coTheHuy && !v.hoanTien);
    if (!ve.length && phieu.danhSachVe.some(v => v.trangThai === 'Đã xuất')) {
      root.hidden = false;
      status.textContent = 'Không còn vé đủ điều kiện hủy cho suất chiếu này.';
    }
    if (ve.length && phieu.trangThaiPhieu === 'Đã thanh toán') {
      const form = tao('div');
      const xem = tao('button', 'Xem phí và tiền hoàn', 'btn-action btn-ghost');
      const quote = tao('div', '', 'payment-demo-panel');
      const chot = tao('button', '', 'btn-action btn-primary');
      form.append(tao('h2', 'Chọn vé cần hủy'));
      if (phieu.donDichVu?.trangThai === 'Đã thanh toán')
        form.append(tao('p', 'Bắp nước đã mua vẫn được nhận bằng mã hóa đơn.'));
      let maBaoGia;
      const checks = ve.map(v => {
        const row = tao('label', '', 'cancel-item-row product-card');
        const cb = tao('input');
        cb.type = 'checkbox';
        cb.value = v.maVe;
        const ten = tao('span', `Ghế ${v.maGheHienThi} · VE-${v.maVe}`);
        ten.prepend(cb);
        row.append(ten, tao('strong', money(v.tienThucTra)));
        form.append(row);
        cb.onchange = reset;
        return cb;
      });
      function reset() {
        maBaoGia = undefined;
        xem.disabled = !checks.some(cb => cb.checked);
        quote.hidden = chot.hidden = true;
        status.textContent = '';
      }
      reset();
      const submit = async confirm => {
        if (!active() || (confirm && !maBaoGia)) return;
        const ids = checks.filter(cb => cb.checked).map(cb => Number(cb.value));
        if (!ids.length) return;
        const controls = [xem, chot, reload, ...checks];
        controls.forEach(c => { c.disabled = true; });
        status.textContent = confirm ? 'Đang xác nhận hủy…' : 'Đang kiểm tra vé…';
        try {
          const kq = await guiHuyVe(id, ids, member, confirm ? maBaoGia : undefined);
          if (!active()) return;
          if (confirm) {
            form.hidden = mo.hidden = true;
            document.getElementById('print-issued-ticket').hidden = true;
            status.textContent = 'Đã hủy vé. Đang cập nhật lịch sử…';
            bridge.refreshAfterCancellation(phieu.maSuatChieu);
            await load();
            return;
          }
          const tong = hienBaoGia(quote, kq, ids, phieu, money);
          maBaoGia = kq.maBaoGia;
          chot.textContent = tong ? 'Xác nhận hủy vé' : 'Hủy vé, không nhận tiền hoàn';
          quote.hidden = chot.hidden = false;
          status.textContent = '';
          quote.scrollIntoView({ block: 'nearest' });
        } catch (err) {
          if (!active()) return;
          reset();
          status.textContent = err.message || 'Không đọc được kết quả. Hãy cập nhật trạng thái.';
          if (confirm && err.maKetQua !== 'BAO_GIA_DA_THAY_DOI') {
            form.hidden = mo.hidden = true;
            document.getElementById('print-issued-ticket').hidden = true;
          }
        } finally {
          controls.forEach(c => { c.disabled = false; });
        }
      };
      xem.onclick = () => submit(false);
      chot.onclick = () => submit(true);
      form.append(xem, quote, chot);
      form.hidden = true;
      root.append(form);
      mo.hidden = false;
      mo.onclick = () => {
        root.hidden = form.hidden = false;
        root.focus();
        root.scrollIntoView({ block: 'nearest' });
      };
    }
    root.append(status, reload);
  };
}

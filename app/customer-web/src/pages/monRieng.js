import { coTheThem } from './gioMon.js';
import { goiKhach } from '../api/khach.js';
import { dinhDangTien } from './datVeHelpers.js';
import { urlAnhBanner } from './homeBanners.js';

export function ganMonRieng(bridge) {
  const view = document.getElementById('view-services');
  const back = view.querySelector('.view-back-bar');
  const root = document.createElement('div');
  view.replaceChildren(back, root);
  root.innerHTML = `
    <h1>Bắp nước &amp; combo</h1>
    <div class="surface mon-rieng">
      <p>Đặt món riêng trực tuyến tạm thời chưa mở. Bạn có thể mua tại quầy hoặc thêm món khi đặt vé. Giỏ này chưa giữ hàng.</p>
      <label class="field">Rạp nhận món<select id="rap-nhan-mon"></select></label>
      <p role="status"></p>
      <div class="mon-grid"></div>
      <strong aria-live="polite"></strong>
      <button class="btn-action btn-primary" disabled>Đặt món riêng</button>
    </div>`;
  const select = root.querySelector('select');
  const grid = root.querySelector('.mon-grid');
  const status = root.querySelector('[role=status]');
  const total = root.querySelector('strong');
  let version = 0;
  function loi(thuLai) {
    status.textContent = 'Chưa tải được danh mục. ';
    const button = document.createElement('button');
    button.className = 'btn-action btn-ghost';
    button.textContent = 'Thử lại';
    button.onclick = thuLai;
    status.append(button);
  }
  function ve(ds) {
    const quantities = ds.map(() => 0);
    const controls = [];
    const capNhat = () => {
      const allowed = coTheThem(ds, quantities);
      controls.forEach(({ minus, plus, output }, i) => {
        minus.disabled = !quantities[i];
        plus.disabled = !allowed[i];
        output.value = quantities[i];
      });
      total.textContent = 'Tạm tính · ' + dinhDangTien(ds.reduce((sum, mon, i) => sum + mon.donGia * quantities[i], 0));
    };
    ds.forEach((mon, i) => {
      const item = document.createElement('article');
      item.innerHTML = `<h3></h3><p></p><small></small><div>
        <button class="btn-action btn-ghost" type="button">−</button>
        <output>0</output><button class="btn-action btn-ghost" type="button">+</button></div>`;
      item.querySelector('h3').textContent = mon.ten;
      item.querySelector('p').textContent = dinhDangTien(mon.donGia) + ' · ' + (mon.soLuongCoTheBan > 0 ? 'Còn ' + mon.soLuongCoTheBan : 'Hết hàng');
      item.querySelector('small').textContent = mon.thanhPhan.map(p => p.soLuongCan + ' × ' + p.tenSanPham).join(', ');
      const src = urlAnhBanner(mon.objectKey);
      if (src) {
        const img = document.createElement('img');
        img.alt = ''; img.src = src; img.onerror = () => img.remove();
        item.prepend(img);
      }
      const [minus, plus] = item.querySelectorAll('button');
      minus.setAttribute('aria-label', 'Bớt ' + mon.ten);
      plus.setAttribute('aria-label', 'Thêm ' + mon.ten);
      const thayDoi = delta => {
        if (delta > 0 ? plus.disabled : minus.disabled) return;
        quantities[i] += delta;
        capNhat();
      };
      minus.onclick = () => thayDoi(-1);
      plus.onclick = () => thayDoi(1);
      controls.push({ minus, plus, output: item.querySelector('output') });
      grid.append(item);
    });
    capNhat();
  }
  select.onchange = async () => {
    const req = ++version;
    grid.replaceChildren();
    total.textContent = '';
    status.textContent = select.value ? 'Đang tải món…' : '';
    if (!select.value) return;
    try {
      const data = await goiKhach('datve/mon-rieng/rap/' + select.value);
      if (version !== req) return;
      status.textContent = data.danhSachMon.length ? '' : 'Rạp chưa có món để bán.';
      ve(data.danhSachMon);
    } catch { if (version === req) loi(select.onchange); }
  };
  bridge.openLiveServices = async () => {
    const req = ++version;
    select.replaceChildren(new Option('Chọn rạp', ''));
    grid.replaceChildren();
    total.textContent = '';
    status.textContent = 'Đang tải danh sách rạp…';
    try {
      const ds = await goiKhach('datve/mon-rieng/rap');
      if (version !== req) return;
      for (const r of ds) select.add(new Option(r.tenCumRap, r.maCumRap));
      status.textContent = ds.length ? '' : 'Chưa có rạp.';
    } catch { if (version === req) loi(bridge.openLiveServices); }
  };
}

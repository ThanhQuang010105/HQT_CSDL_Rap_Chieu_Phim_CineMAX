import { docChiTietPhieuDat } from '../api/datVe.js';
import { docDanhMucDichVuTheoSuat, themMonKemVeOnline } from '../api/dichVuKemVe.js';
import {
  dinhDangTien,
  dongBoSoLuongMonKhiTaiLaiMenu,
  taoDanhSachMonGuiApi,
  taoKhoaMucDichVu,
  tinhTamTinhMonVaHoaDon,
} from './datVeHelpers.js';

export function taoDieuPhoiDichVuKemVe(getBridge) {
  let phien = 0;
  let luotTaiMenu = 0;
  let danhMucHienTai = [];
  let soLuongTheoKhoa = new Map();
  let donDaChot = null;
  let tenCumRapMenu = '';
  let dangTaiMenu = false;
  let dangChotMon = false;

  function chuyenDonDichVuTuPhieu(phieuDat) {
    const don = phieuDat?.donDichVu;
    if (!don || !don.maDonHang) return null;

    return {
      maDonHang: don.maDonHang,
      maHoaDon: phieuDat.maHoaDon,
      trangThai: don.trangThai || 'Chờ thanh toán',
      tongTien: Number(don.tongTien) || 0,
      lines: (don.danhSachMon || []).map((m) => ({
        code: m.maSanPham != null ? `SP-${m.maSanPham}` : `CB-${m.maCombo}`,
        name: m.tenMon,
        price: Number(m.donGia) || 0,
        quantity: Number(m.soLuong) || 0,
      })),
    };
  }

  function renderTrangThaiMenu(bridge) {
    const container = document.getElementById('booking-menu');
    if (!container || !bridge?.liveBookingId) return;

    container.replaceChildren();

    if (donDaChot) {
      const note = document.createElement('p');
      note.className = 'hold-note';
      note.style.margin = '0 0 12px 0';
      note.textContent = `Đã chốt đơn bắp nước DH-${donDaChot.maDonHang} (${donDaChot.trangThai}) gắn hóa đơn HD-${donDaChot.maHoaDon}. Không thể sửa món trên cùng hóa đơn.`;
      container.appendChild(note);
    } else if (tenCumRapMenu) {
      const info = document.createElement('p');
      info.className = 'muted';
      info.style.margin = '0 0 10px 0';
      info.textContent = `Tồn kho trực tiếp tại ${tenCumRapMenu}:`;
      container.appendChild(info);
    }

    if (dangTaiMenu) {
      const loading = document.createElement('p');
      loading.className = 'muted';
      loading.textContent = 'Đang tải danh mục bắp nước tại rạp...';
      container.appendChild(loading);
      return;
    }

    if (!danhMucHienTai.length && !donDaChot) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Rạp này chưa mở bán món bắp nước nào. Bạn có thể bấm Thanh toán để tiếp tục với vé.';
      container.appendChild(empty);
      return;
    }

    if (donDaChot && !danhMucHienTai.length) {
      for (const item of donDaChot.lines) {
        const card = document.createElement('article');
        card.className = 'product-card';
        const infoDiv = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.textContent = item.name;
        const priceEl = document.createElement('strong');
        priceEl.textContent = `${dinhDangTien(item.price)} × ${item.quantity}`;
        infoDiv.append(h3, priceEl);
        card.append(infoDiv);
        container.appendChild(card);
      }
      return;
    }

    const locked = Boolean(donDaChot);
    const soLuongMapDaChot = new Map(
      (donDaChot?.lines || []).map((l) => [l.code, l.quantity]),
    );

    for (const muc of danhMucHienTai) {
      const key = taoKhoaMucDichVu(muc);
      const qty = locked ? (soLuongMapDaChot.get(key) || 0) : (soLuongTheoKhoa.get(key) || 0);
      const available = Math.max(0, Math.min(99, Number(muc.soLuongCoTheBan) || 0));

      const card = document.createElement('article');
      card.className = 'product-card';
      card.dataset.liveSnackKey = key;

      const infoDiv = document.createElement('div');
      const titleEl = document.createElement('h3');
      titleEl.textContent = muc.ten;

      const descEl = document.createElement('p');
      if (muc.thanhPhan?.length) {
        descEl.textContent = `Combo gồm: ${muc.thanhPhan.map((tp) => `${tp.soLuongCan} ${tp.tenSanPham}`).join(' + ')}`;
      } else {
        descEl.textContent = `${muc.loaiSanPham} · ĐVT: ${muc.donViTinh}`;
      }

      const priceEl = document.createElement('strong');
      priceEl.textContent = dinhDangTien(muc.donGia);

      const stockEl = document.createElement('p');
      stockEl.className = 'snack-stock';
      if (locked) {
        stockEl.textContent = qty > 0 ? 'Đã chốt kèm hóa đơn (đã trừ kho)' : 'Đơn món của phiếu đã được chốt';
      } else if (available === 0) {
        stockEl.textContent = 'Hết hàng tại rạp này';
      } else if (qty >= available) {
        stockEl.textContent = `Còn ${available} phần tại rạp (đã chọn tối đa)`;
      } else {
        stockEl.textContent = `Còn ${available} phần tại rạp`;
      }

      infoDiv.append(titleEl, descEl, priceEl, stockEl);

      const qtyWrap = document.createElement('div');
      qtyWrap.className = 'quantity';

      const btnMinus = document.createElement('button');
      btnMinus.type = 'button';
      btnMinus.className = 'qty-btn';
      btnMinus.textContent = '−';
      btnMinus.disabled = locked || qty <= 0;
      btnMinus.setAttribute('aria-label', `Bớt ${muc.ten}`);

      const outEl = document.createElement('output');
      outEl.textContent = String(qty);
      outEl.setAttribute('aria-label', `Số lượng ${muc.ten}`);

      const btnPlus = document.createElement('button');
      btnPlus.type = 'button';
      btnPlus.className = 'qty-btn';
      btnPlus.textContent = '+';
      btnPlus.disabled = locked || qty >= available;
      btnPlus.setAttribute('aria-label', `Thêm ${muc.ten}`);

      btnMinus.addEventListener('click', () => {
        if (locked || dangChotMon) return;
        const cur = soLuongTheoKhoa.get(key) || 0;
        const next = Math.max(0, cur - 1);
        if (next > 0) soLuongTheoKhoa.set(key, next);
        else soLuongTheoKhoa.delete(key);
        renderTrangThaiMenu(bridge);
        bridge.updateAllCalculations?.();
      });

      btnPlus.addEventListener('click', () => {
        if (locked || dangChotMon) return;
        const cur = soLuongTheoKhoa.get(key) || 0;
        const next = Math.min(available, cur + 1);
        if (next > 0) soLuongTheoKhoa.set(key, next);
        renderTrangThaiMenu(bridge);
        bridge.updateAllCalculations?.();
      });

      qtyWrap.append(btnMinus, outEl, btnPlus);
      card.append(infoDiv, qtyWrap);
      container.appendChild(card);
    }
  }

  async function taiMenuTheoSuat(maSuatChieu) {
    const bridge = getBridge();
    if (!bridge || !maSuatChieu) return;

    const phienGui = phien;
    const maDatVe = bridge.liveBookingId;
    const luotGui = ++luotTaiMenu;
    const conHieuLuc = () => phienGui === phien && maDatVe === getBridge()?.liveBookingId
      && maSuatChieu === getBridge()?.liveShowtimeId && luotGui === luotTaiMenu;
    dangTaiMenu = true;
    renderTrangThaiMenu(bridge);

    try {
      const res = await docDanhMucDichVuTheoSuat(maSuatChieu);
      if (!conHieuLuc()) return;
      tenCumRapMenu = res?.tenCumRap || '';
      danhMucHienTai = res?.danhSachMon || [];
      soLuongTheoKhoa = dongBoSoLuongMonKhiTaiLaiMenu(soLuongTheoKhoa, danhMucHienTai);
    } catch (err) {
      if (!conHieuLuc()) return;
      danhMucHienTai = [];
      bridge.showToast(err.message || 'Không thể tải danh mục bắp nước tại rạp.');
    } finally {
      if (conHieuLuc()) {
        dangTaiMenu = false;
        renderTrangThaiMenu(bridge);
        bridge.updateAllCalculations?.();
      }
    }
  }

  async function chotMonSangBuoc3() {
    const bridge = getBridge();
    if (!bridge || !bridge.liveBookingId || dangChotMon || dangTaiMenu) return;

    if (donDaChot) {
      bridge.proceedLiveToStep?.(3);
      return;
    }

    const danhSachMon = taoDanhSachMonGuiApi(danhMucHienTai, soLuongTheoKhoa);
    if (!danhSachMon.length) {
      bridge.proceedLiveToStep?.(3);
      return;
    }

    const phienGui = phien;
    const maDatVe = bridge.liveBookingId;
    const conHieuLuc = () => phienGui === phien && maDatVe === getBridge()?.liveBookingId;
    const btn = document.getElementById('step2-continue');
    const previousLabel = btn?.textContent || 'Thanh toán';
    dangChotMon = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Đang kiểm tra tồn kho...';
    }

    try {
      const ketQua = await themMonKemVeOnline(maDatVe, {
        danhSachMon,
        yeuCauDangNhap: Boolean(bridge.isLoggedIn),
      });

      if (!conHieuLuc() || ketQua?.phieuDat?.maDatVe !== maDatVe) return;
      donDaChot = chuyenDonDichVuTuPhieu(ketQua?.phieuDat);
      renderTrangThaiMenu(bridge);
      bridge.completeLiveSnacksCommit?.(ketQua?.phieuDat);
      bridge.refreshLiveShowtimes?.();
    } catch (err) {
      if (!conHieuLuc()) return;
      if (err.maKetQua === 'KHONG_DU_TON') {
        const chiTietHtml = err.chiTiet
          ? `<p style="margin:0 0 8px 0"><strong>Món thiếu tại rạp:</strong> ${bridge.escapeHtml(err.chiTiet)}</p>`
          : '';
        bridge.showSystemModal?.({
          eyebrow: 'KHÔNG ĐỦ TỒN KHO TẠI RẠP',
          title: 'Một số món bắp nước không đủ số lượng',
          htmlContent: `${chiTietHtml}<p style="margin:0">Ghế của bạn vẫn được giữ đến hạn ban đầu. Vui lòng điều chỉnh lại số lượng hoặc bỏ món thiếu trước khi tiếp tục.</p>`,
          confirmText: 'Điều chỉnh lại món',
          showCancel: false,
          onConfirm: () => {
            bridge.closeSystemModal?.();
          },
        });
        await taiMenuTheoSuat(bridge.liveShowtimeId);
        return;
      }

      if (err.maKetQua === 'DA_CO_MON_KEM') {
        try {
          const chiTiet = await docChiTietPhieuDat(maDatVe, undefined, Boolean(bridge.isLoggedIn));
          if (!conHieuLuc() || chiTiet?.maDatVe !== maDatVe) return;
          donDaChot = chuyenDonDichVuTuPhieu(chiTiet);
          renderTrangThaiMenu(bridge);
          bridge.completeLiveSnacksCommit?.(chiTiet);
          return;
        } catch {
          // Rơi xuống thông báo lỗi bên dưới nếu đọc lại thất bại
        }
      }

      if (!conHieuLuc()) return;
      bridge.showToast(err.message || 'Không thể chốt đơn bắp nước mua kèm.');
    } finally {
      if (conHieuLuc()) {
        dangChotMon = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = previousLabel;
        }
      }
    }
  }

  return {
    loadLiveBookingMenu: taiMenuTheoSuat,
    handleLiveCommitSnacks: chotMonSangBuoc3,
    renderLiveBookingMenuState() {
      const bridge = getBridge();
      if (bridge) renderTrangThaiMenu(bridge);
    },
    syncCommittedSnacks(phieuDat) {
      if (phieuDat?.maDatVe !== getBridge()?.liveBookingId) return;
      donDaChot = chuyenDonDichVuTuPhieu(phieuDat);
      const bridge = getBridge();
      if (bridge) renderTrangThaiMenu(bridge);
    },
    getLiveBookingSnackSummary() {
      const bridge = getBridge();
      if (!bridge?.liveBookingId) return null;

      if (donDaChot) {
        return {
          lines: donDaChot.lines,
          total: donDaChot.tongTien,
          hold: {
            code: `DH-${donDaChot.maDonHang}`,
            invoice: `HD-${donDaChot.maHoaDon}`,
          },
        };
      }

      const tamTinh = tinhTamTinhMonVaHoaDon(
        bridge.getLiveTicketPrice?.() || 0,
        danhMucHienTai,
        soLuongTheoKhoa,
      );
      return {
        lines: tamTinh.lines,
        total: tamTinh.tongTienMon,
        hold: null,
      };
    },
    resetLiveSnacks() {
      phien += 1;
      luotTaiMenu += 1;
      const btn = document.getElementById('step2-continue');
      if (btn) { btn.disabled = false; btn.textContent = 'Thanh toán'; }
      danhMucHienTai = [];
      soLuongTheoKhoa = new Map();
      donDaChot = null;
      tenCumRapMenu = '';
      dangTaiMenu = false;
      dangChotMon = false;
    },
  };
}

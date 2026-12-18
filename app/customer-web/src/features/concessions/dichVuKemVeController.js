import { docChiTietPhieuDat } from '../../api/datVe.js';
import { docDanhMucDichVuTheoSuat, themMonKemVeOnline } from '../../api/dichVuKemVe.js';
import {
  dongBoSoLuongMonKhiTaiLaiMenu,
  taoDanhSachMonGuiApi,
  taoKhoaMucDichVu,
  tinhTamTinhMonVaHoaDon,
} from '../../utils/datVeHelpers.js';

export function taoDieuPhoiDichVuKemVe(getOrder) {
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

  function renderTrangThaiMenu(order) {
    order.onMenuChange?.({
      menu: danhMucHienTai,
      quantities: new Map(soLuongTheoKhoa),
      committed: donDaChot,
      cinema: tenCumRapMenu,
      loading: dangTaiMenu,
      submitting: dangChotMon,
    });
  }

  function changeQuantity(key, delta) {
    const order = getOrder();
    if (!order?.liveBookingId || dangChotMon || dangTaiMenu || donDaChot) return;
    const item = danhMucHienTai.find(row => taoKhoaMucDichVu(row) === key);
    if (!item) return;
    const maximum = Math.max(0, Math.min(99, Number(item.soLuongCoTheBan) || 0));
    const next = Math.max(0, Math.min(maximum, (soLuongTheoKhoa.get(key) || 0) + delta));
    if (next > 0) soLuongTheoKhoa.set(key, next);
    else soLuongTheoKhoa.delete(key);
    renderTrangThaiMenu(order);
  }

  async function taiMenuTheoSuat(maSuatChieu) {
    const order = getOrder();
    if (!order || !maSuatChieu) return;

    const phienGui = phien;
    const maDatVe = order.liveBookingId;
    const luotGui = ++luotTaiMenu;
    const conHieuLuc = () => phienGui === phien && maDatVe === getOrder()?.liveBookingId
      && maSuatChieu === getOrder()?.liveShowtimeId && luotGui === luotTaiMenu;
    dangTaiMenu = true;
    renderTrangThaiMenu(order);

    try {
      const res = await docDanhMucDichVuTheoSuat(maSuatChieu);
      if (!conHieuLuc()) return;
      tenCumRapMenu = res?.tenCumRap || '';
      danhMucHienTai = res?.danhSachMon || [];
      soLuongTheoKhoa = dongBoSoLuongMonKhiTaiLaiMenu(soLuongTheoKhoa, danhMucHienTai);
    } catch (err) {
      if (!conHieuLuc()) return;
      danhMucHienTai = [];
      order.showToast(err.message || 'Không thể tải danh mục bắp nước tại rạp.');
    } finally {
      if (conHieuLuc()) {
        dangTaiMenu = false;
        renderTrangThaiMenu(order);
      }
    }
  }

  async function chotMonSangBuoc3() {
    const order = getOrder();
    if (!order || !order.liveBookingId || dangChotMon || dangTaiMenu) return;

    if (donDaChot) {
      order.proceedLiveToStep?.(3);
      return;
    }

    const danhSachMon = taoDanhSachMonGuiApi(danhMucHienTai, soLuongTheoKhoa);
    if (!danhSachMon.length) {
      order.proceedLiveToStep?.(3);
      return;
    }

    const phienGui = phien;
    const maDatVe = order.liveBookingId;
    const conHieuLuc = () => phienGui === phien && maDatVe === getOrder()?.liveBookingId;
    dangChotMon = true;
    renderTrangThaiMenu(order);

    try {
      const ketQua = await themMonKemVeOnline(maDatVe, {
        danhSachMon,
        yeuCauDangNhap: Boolean(order.isLoggedIn),
      });

      if (!conHieuLuc() || ketQua?.phieuDat?.maDatVe !== maDatVe) return;
      donDaChot = chuyenDonDichVuTuPhieu(ketQua?.phieuDat);
      renderTrangThaiMenu(order);
      order.completeLiveSnacksCommit?.(ketQua?.phieuDat);
      order.refreshLiveShowtimes?.();
    } catch (err) {
      if (!conHieuLuc()) return;
      if (err.maKetQua === 'KHONG_DU_TON') {
        order.showToast(err.chiTiet ? err.message + ' · ' + err.chiTiet : err.message);
        await taiMenuTheoSuat(order.liveShowtimeId);
        return;
      }

      if (err.maKetQua === 'DA_CO_MON_KEM') {
        try {
          const chiTiet = await docChiTietPhieuDat(maDatVe, undefined, Boolean(order.isLoggedIn));
          if (!conHieuLuc() || chiTiet?.maDatVe !== maDatVe) return;
          donDaChot = chuyenDonDichVuTuPhieu(chiTiet);
          renderTrangThaiMenu(order);
          order.completeLiveSnacksCommit?.(chiTiet);
          return;
        } catch {
          // Rơi xuống thông báo lỗi bên dưới nếu đọc lại thất bại
        }
      }

      if (!conHieuLuc()) return;
      order.showToast(err.message || 'Không thể chốt đơn bắp nước mua kèm.');
    } finally {
      if (conHieuLuc()) {
        dangChotMon = false;
        renderTrangThaiMenu(order);
      }
    }
  }

  return {
    changeQuantity,
    setDraft(quantities) { soLuongTheoKhoa = new Map(quantities); },
    loadLiveBookingMenu: taiMenuTheoSuat,
    handleLiveCommitSnacks: chotMonSangBuoc3,
    renderLiveBookingMenuState() {
      const order = getOrder();
      if (order) renderTrangThaiMenu(order);
    },
    syncCommittedSnacks(phieuDat) {
      if (phieuDat?.maDatVe !== getOrder()?.liveBookingId) return;
      donDaChot = chuyenDonDichVuTuPhieu(phieuDat);
      const order = getOrder();
      if (order) renderTrangThaiMenu(order);
    },
    getLiveBookingSnackSummary() {
      const order = getOrder();
      if (!order?.liveBookingId) return null;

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
        order.getLiveTicketPrice?.() || 0,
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
      danhMucHienTai = [];
      soLuongTheoKhoa = new Map();
      donDaChot = null;
      tenCumRapMenu = '';
      dangTaiMenu = false;
      dangChotMon = false;
    },
  };
}

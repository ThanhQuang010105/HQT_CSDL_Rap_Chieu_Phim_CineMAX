import './pages/khach.css';
import { ganGioPhieu, doiSoat } from './pages/phieuDangGiu.js';
import { taiPhim } from './pages/phimCongKhai.js';
import { ganMonRieng } from './pages/monRieng.js';
import { ganHoSo, moHoSo } from './pages/hoSo.js';
import { ganHoanTre } from './pages/hoanTre.js';
import { getCurrentCustomer, login, logout } from './api/auth.js';
import { ganBannerTrangChu } from './pages/homeBanners.js';
import { ganDatVeNhanh } from './pages/quickBooking.js';
import { changeCustomerSession, customerSessionExpiredEvent } from './api/customerFetch.js';
import {
  docDanhSachSuatMoBan,
  docSuatVaSoDoGhe,
  docTheUuDaiConHieuLuc,
  taoPhieuDat,
  huyPhieuOnline,
} from './api/datVe.js';
import {
  dinhDangTien,
  gomGheTheoHang,
} from './pages/datVeHelpers.js';
import { taoDieuPhoiHuyPhieu } from './pages/huyPhieuOnlineController.js';
import { taoDieuPhoiDichVuKemVe } from './pages/dichVuKemVeController.js';
import { ganThongTinNhanVe } from './pages/thongTinNhanVe.js';
import { ganTraCuuVe } from './pages/veDaXuat.js';
import { dongHoPhieu, taoDieuPhoiThanhToan } from './pages/thanhToanController.js';

let dangGuiPhieu = false;
let gioiHanVeHienTai = 6;
let suatChieuThat = [];
let loiLichChieu = false;
let lanTaiSuat = 0;
let capNhatDatVeNhanh;

const THU_VN = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function getBridge() {
  return window.__cinemaxBridge;
}

function layNgayIso(thoiGianBatDau) {
  return String(thoiGianBatDau || '').slice(0, 10);
}

function layGioPhut(thoiGianBatDau) {
  const s = String(thoiGianBatDau || '');
  const idx = s.indexOf('T');
  return idx >= 0 ? s.slice(idx + 1, idx + 6) : s.slice(11, 16);
}

function dinhDangNhanNgay(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const thu = THU_VN[dt.getDay()] || '';
  return `${thu} · ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

async function dongBoTheUuDai(khachHang) {
  const bridge = getBridge();
  if (!bridge) return;
  if (!khachHang) {
    bridge.setPrivilegeCards([]);
    return;
  }
  try {
    const the = await docTheUuDaiConHieuLuc();
    bridge.setPrivilegeCards(the);
  } catch {
    bridge.setPrivilegeCards([]);
  }
}

async function khoiPhucPhienKhachHang() {
  const bridge = getBridge();
  if (!bridge) return;
  try {
    const kh = await getCurrentCustomer();
    if (kh) {
      bridge.setMember(kh);
      bridge.applyLogin(true);
      await dongBoTheUuDai(kh);
    }
  } catch {
    // Chưa đăng nhập
  }
}

function moHopThoaiDangNhap() {
  const bridge = getBridge();
  if (!bridge) return;
  const menu = document.getElementById('account-menu');
  if (menu) menu.open = false;

  const htmlContent = `
    <div style="display:grid;gap:10px;margin-top:8px">
      <p class="muted" style="margin:0">Đăng nhập tài khoản thành viên để áp dụng thẻ ưu đãi và lưu lịch sử vé.</p>
      <label class="field">Tên đăng nhập
        <input id="api-login-username" type="text" autocomplete="username" placeholder="vd: kh.an01" />
      </label>
      <label class="field">Mật khẩu
        <input id="api-login-password" type="password" autocomplete="current-password" placeholder="Nhập mật khẩu" />
      </label>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        <button type="button" class="btn-action btn-ghost" style="min-height:34px;padding:4px 8px;font-size:12px" data-fill-user="kh.an01">kh.an01 (SV 15%)</button>
        <button type="button" class="btn-action btn-ghost" style="min-height:34px;padding:4px 8px;font-size:12px" data-fill-user="kh.binh02">kh.binh02 (TV 5%)</button>
        <button type="button" class="btn-action btn-ghost" style="min-height:34px;padding:4px 8px;font-size:12px" data-fill-user="kh.khoa03">kh.khoa03 (Bị khóa)</button>
      </div>
      <div>
        <button type="button" class="btn-action btn-ghost" data-mode="dang-ky">Đăng ký</button>
        <button type="button" class="btn-action btn-ghost" data-mode="quen-mat-khau">Quên mật khẩu</button>
      </div>
      <p id="api-login-error" class="field-error" role="alert" style="margin:0"></p>
    </div>
  `;

  bridge.showSystemModal({
    eyebrow: 'TÀI KHOẢN KHÁCH HÀNG',
    title: 'Đăng nhập CineMax',
    htmlContent,
    cancelText: 'Đóng',
    confirmText: 'Đăng nhập',
    onConfirm: async () => {
      const userEl = document.getElementById('api-login-username');
      const passEl = document.getElementById('api-login-password');
      const errEl = document.getElementById('api-login-error');
      const btnConfirm = document.getElementById('modal-btn-confirm');
      const tenDangNhap = userEl?.value.trim() || '';
      const matKhau = passEl?.value || '';

      if (!tenDangNhap || !matKhau) {
        if (errEl) errEl.textContent = 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.';
        return;
      }

      if (errEl) errEl.textContent = '';
      if (btnConfirm) btnConfirm.disabled = true;
      try {
        const kh = await login(tenDangNhap, matKhau);
        bridge.clearBooking?.();
        bridge.setMember(kh);
        bridge.closeSystemModal();
        bridge.applyLogin(true);
        await dongBoTheUuDai(kh);
        if (!bridge.isLoggedIn) return;
        bridge.openHome?.();
        bridge.showToast(`Xin chào ${kh.hoTen}! Đã đồng bộ thẻ ưu đãi từ hệ thống.`);
      } catch (err) {
        if (errEl) errEl.textContent = err.message || 'Đăng nhập thất bại.';
      } finally {
        if (btnConfirm) btnConfirm.disabled = false;
      }
    },
  });

  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.onclick = () => moHoSo(bridge, btn.dataset.mode);
  });
  document.querySelectorAll('[data-fill-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const userEl = document.getElementById('api-login-username');
      const passEl = document.getElementById('api-login-password');
      const errEl = document.getElementById('api-login-error');
      if (userEl) userEl.value = btn.getAttribute('data-fill-user') || '';
      if (passEl) passEl.value = 'CineMax@123';
      if (errEl) errEl.textContent = '';
    });
  });

  document.getElementById('api-login-username')?.focus();
}

async function dangXuatThat() {
  const bridge = getBridge();
  if (!bridge) return;
  try {
    await logout();
  } finally {
    bridge.clearBooking?.();
    bridge.setPrivilegeCards([]);
    bridge.applyLogin(false);
    bridge.showToast('Đã đăng xuất tài khoản.');
  }
}

function veSoDoGheThat(soDo, cacGheTrung = []) {
  const bridge = getBridge();
  const matrix = document.getElementById('seat-matrix');
  if (!bridge || !matrix) return;

  gioiHanVeHienTai = soDo.veToiDaMoiNgay || 6;
  matrix.replaceChildren();
  const cacHang = gomGheTheoHang(soDo.danhSachGhe || []);
  const tapTrung = new Set(cacGheTrung || []);
  const trangThaiMap = { 1: 'holding', 2: 'sold', 3: 'maintenance' };
  const nhanMap = { 1: 'đang giữ', 2: 'đã bán', 3: 'bảo trì' };

  for (const { hang, ghe } of cacHang) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'seat-row seat-row-live';

    const rowCode = document.createElement('span');
    rowCode.className = 'row-code';
    rowCode.textContent = hang;
    rowDiv.appendChild(rowCode);

    const cells = document.createElement('div');
    cells.className = 'seat-row-cells';

    for (const item of ghe) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seat';
      btn.dataset.liveSeat = '1';
      btn.dataset.maGhe = String(item.maGhe);
      btn.dataset.price = String(item.giaGhe);
      btn.dataset.loaiGhe = item.loaiGhe;
      btn.textContent = item.maGheHienThi;
      btn.title = `${item.maGheHienThi} (${item.loaiGhe}) · ${dinhDangTien(item.giaGhe)}`;

      if (item.loaiGhe === 'VIP') btn.classList.add('vip');
      if (item.loaiGhe === 'Đôi') btn.classList.add('couple');
      if (tapTrung.has(item.maGheHienThi)) btn.classList.add('conflict');

      const stClass = trangThaiMap[item.trangThaiGhe];
      if (stClass) {
        btn.classList.add(stClass);
        btn.disabled = true;
      } else if (!soDo.dangMoBan) {
        btn.disabled = true;
      }

      btn.setAttribute(
        'aria-label',
        [item.maGheHienThi, item.loaiGhe, dinhDangTien(item.giaGhe), nhanMap[item.trangThaiGhe]]
          .filter(Boolean)
          .join(', '),
      );

      if (!btn.disabled) {
        btn.addEventListener('click', () => {
          btn.classList.remove('conflict');
          if (!btn.classList.contains('selected') && bridge.getSelectedSeats().length >= gioiHanVeHienTai) {
            bridge.showToast(`Mỗi khách được đặt tối đa ${gioiHanVeHienTai} vé Online cho mỗi ngày chiếu (1 ghế Đôi tính 1 vé).`);
            return;
          }
          btn.classList.toggle('selected');
          bridge.updateSeats();
        });
      }

      cells.appendChild(btn);
    }

    rowDiv.appendChild(cells);
    matrix.appendChild(rowDiv);
  }

  bridge.updateSeats();
}

async function moSuatChieuThat(maSuatChieu, daXacNhan = false) {
  const bridge = getBridge();
  if (!bridge) return;
  if (bridge.reconciling) {
    bridge.showToast(bridge.reconciliationNotice);
    return;
  }
  if (bridge.liveBookingId && !daXacNhan) {
    bridge.showSystemModal({
      title: 'Đổi suất chiếu?',
      htmlContent: '<p>Phiếu đang giữ sẽ được hủy trên hệ thống, trả ghế và hoàn kho món kèm trước khi đổi suất.</p>',
      confirmText: 'Hủy phiếu và đổi suất', cancelText: 'Giữ phiếu hiện tại', showCancel: true,
      onConfirm: async () => {
        bridge.closeSystemModal();
        if (await bridge.handleLiveCancel()) await moSuatChieuThat(maSuatChieu, true);
      },
    });
    return;
  }
  try {
    const soDo = await docSuatVaSoDoGhe(maSuatChieu);
    if (!soDo.dangMoBan) {
      bridge.showToast(`Suất chiếu hiện không còn mở bán (${soDo.maKetQua}).`);
      return;
    }
    veSoDoGheThat(soDo);
    bridge.enterLiveShowtime(soDo);
  } catch (err) {
    bridge.showToast(err.message || 'Không thể tải sơ đồ ghế của suất chiếu.');
  }
}

let daGanSuKienBoLoc = false;

function tachTheLoai(chuoi) {
  return String(chuoi || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

function capNhatSelectKhuVuc(selectEl, placeholder = 'Tất cả khu vực') {
  const bridge = getBridge();
  if (!bridge || !selectEl) return;
  const dsKhuVuc = Array.from(new Set(suatChieuThat.map((s) => s.thanhPho).filter(Boolean))).sort();
  bridge.fillSelect(
    selectEl,
    placeholder,
    dsKhuVuc.map((tp) => ({ value: tp, label: tp })),
  );
}

function capNhatSelectRapTheoKhuVuc(selectEl, khuVuc, placeholder = 'Tất cả rạp') {
  const bridge = getBridge();
  if (!bridge || !selectEl) return;
  const rapMap = new Map();
  for (const s of suatChieuThat) {
    if (khuVuc && s.thanhPho !== khuVuc) continue;
    rapMap.set(String(s.maCumRap), `${s.tenCumRap}${khuVuc ? '' : ` (${s.thanhPho})`}`);
  }
  const options = Array.from(rapMap.entries()).map(([value, label]) => ({ value, label }));
  bridge.fillSelect(selectEl, placeholder, options);
}

function napBoLocTrangChu() {
  const bridge = getBridge();
  if (!bridge) return;

  const cityEl = document.getElementById('home-filter-city');
  const cinemaEl = document.getElementById('home-filter-cinema');
  const dateEl = document.getElementById('home-filter-date');
  const genreEl = document.getElementById('home-filter-genre');
  const detailCityEl = document.getElementById('movie-detail-city');
  const detailCinemaEl = document.getElementById('movie-detail-cinema');

  capNhatSelectKhuVuc(cityEl, 'Tất cả khu vực');
  capNhatSelectRapTheoKhuVuc(cinemaEl, cityEl?.value || '', 'Tất cả rạp');

  const ngaySet = Array.from(new Set(suatChieuThat.map((s) => layNgayIso(s.thoiGianBatDau)))).sort();
  bridge.fillSelect(
    dateEl,
    'Tất cả ngày',
    ngaySet.map((value) => ({ value, label: dinhDangNhanNgay(value) })),
  );

  const theLoaiSet = new Set();
  for (const s of suatChieuThat) {
    for (const g of tachTheLoai(s.theLoai)) theLoaiSet.add(g);
  }
  document.querySelectorAll('.movie-card').forEach((card) => {
    for (const g of tachTheLoai(card.getAttribute('data-genre'))) theLoaiSet.add(g);
  });
  bridge.fillSelect(
    genreEl,
    'Tất cả thể loại',
    Array.from(theLoaiSet)
      .sort((a, b) => a.localeCompare(b, 'vi'))
      .map((g) => ({ value: g, label: g })),
  );

  // Đồng bộ danh sách Khu vực & Cụm rạp thật cho màn hình Chi tiết phim
  capNhatSelectKhuVuc(detailCityEl, 'Tất cả khu vực');
  capNhatSelectRapTheoKhuVuc(detailCinemaEl, detailCityEl?.value || '', 'Tất cả rạp');

  if (!daGanSuKienBoLoc) {
    daGanSuKienBoLoc = true;
    cityEl?.addEventListener('change', () => {
      capNhatSelectRapTheoKhuVuc(cinemaEl, cityEl.value, 'Tất cả rạp');
      apDungBoLocTrangChu();
    });
    cinemaEl?.addEventListener('change', () => {
      if (cinemaEl.value) {
        const mau = suatChieuThat.find((s) => String(s.maCumRap) === cinemaEl.value);
        if (mau && cityEl && !cityEl.value) {
          cityEl.value = mau.thanhPho;
          capNhatSelectRapTheoKhuVuc(cinemaEl, cityEl.value, 'Tất cả rạp');
          cinemaEl.value = String(mau.maCumRap);
        }
      }
      apDungBoLocTrangChu();
    });
    dateEl?.addEventListener('change', apDungBoLocTrangChu);
    genreEl?.addEventListener('change', apDungBoLocTrangChu);
  }

  apDungBoLocTrangChu();
}

function apDungBoLocTrangChu() {
  const bridge = getBridge();
  if (!bridge) return false;

  const keyword = (document.getElementById('home-movie-search')?.value || '').trim().toLowerCase();
  const city = document.getElementById('home-filter-city')?.value || '';
  const cinema = document.getElementById('home-filter-cinema')?.value || '';
  const date = document.getElementById('home-filter-date')?.value || '';
  const genre = (document.getElementById('home-filter-genre')?.value || '').toLowerCase();

  const coLocSuat = Boolean(city || cinema || date);
  const phimCoSuatKhop = new Set();
  if (coLocSuat) {
    for (const s of suatChieuThat) {
      if (city && s.thanhPho !== city) continue;
      if (cinema && String(s.maCumRap) !== cinema) continue;
      if (date && layNgayIso(s.thoiGianBatDau) !== date) continue;
      phimCoSuatKhop.add(s.maPhim);
    }
  }

  const movieCards = document.querySelectorAll('.movie-card');
  const phimDangBan = new Set(suatChieuThat.map(s => s.maPhim));
  let visibleCount = 0;

  movieCards.forEach((card) => {
    const title = card.getAttribute('data-title') || '';
    const button = card.querySelector('button');
    if (button) button.textContent = phimDangBan.has(Number(card.dataset.maPhim)) ? 'Đặt vé' : 'Chi tiết';
    const cardGenre = (card.getAttribute('data-genre') || '').toLowerCase();
    const matchKeyword = !keyword || title.toLowerCase().includes(keyword);
    const matchGenre = !genre || cardGenre.includes(genre);
    const matchSchedule = !coLocSuat || phimCoSuatKhop.has(Number(card.dataset.maPhim));

    if (matchKeyword && matchGenre && matchSchedule) {
      card.style.display = 'flex';
      visibleCount += 1;
    } else {
      card.style.display = 'none';
    }
  });

  const coBatKyLoc = Boolean(keyword || city || cinema || date || genre);
  const countEl = document.getElementById('home-filter-count');
  if (countEl) {
    countEl.textContent = coBatKyLoc
      ? `${visibleCount}/${movieCards.length} phim phù hợp`
      : `${movieCards.length} phim`;
  }
  const resetBtn = document.getElementById('home-filter-reset');
  if (resetBtn) resetBtn.hidden = !coBatKyLoc;

  const track = document.getElementById('film-carousel-track');
  if (track) track.scrollLeft = 0;
  bridge.syncFilmCarousel?.();

  const noAlert = document.getElementById('no-movies-alert');
  if (noAlert) noAlert.style.display = movieCards.length && visibleCount === 0 ? 'block' : 'none';
  return true;
}

function xoaBoLocTrangChu() {
  for (const id of ['home-filter-city', 'home-filter-cinema', 'home-filter-date', 'home-filter-genre']) {
    const el = document.getElementById(id);
    if (el) el.value = '';
  }
  capNhatSelectRapTheoKhuVuc(document.getElementById('home-filter-cinema'), '', 'Tất cả rạp');
  apDungBoLocTrangChu();
}

function capNhatGoiYChiTietPhim() {
  const hintEl = document.getElementById('movie-detail-filter-hint');
  if (!hintEl || !suatChieuThat.length) return;

  const city = document.getElementById('movie-detail-city')?.value || '';
  const cinemaEl = document.getElementById('movie-detail-cinema');
  const cinema = cinemaEl?.value || '';
  const cinemaLabel = cinema ? cinemaEl.selectedOptions[0]?.textContent || '' : '';
  const day = getBridge()?.detailDay || '';

  const daChon = [];
  if (city) daChon.push(`Khu vực: ${city}`);
  if (cinemaLabel) daChon.push(`Rạp: ${cinemaLabel}`);
  if (day) daChon.push(`Ngày: ${dinhDangNhanNgay(day)}`);

  const conThieu = [];
  if (!city && !cinema) conThieu.push('Khu vực / Cụm rạp');
  else if (!cinema) conThieu.push('Cụm rạp');
  if (!day) conThieu.push('Ngày chiếu');

  hintEl.hidden = false;
  if (!conThieu.length) {
    hintEl.textContent = `Đã áp dụng bộ lọc (${daChon.join(' · ')}). Chọn giờ chiếu bên dưới để vào sơ đồ ghế.`;
  } else if (daChon.length) {
    hintEl.textContent = `Đã áp dụng ${daChon.join(' · ')}. Bạn có thể lọc thêm ${conThieu.join(', ')} hoặc chọn trực tiếp giờ chiếu bên dưới.`;
  } else {
    hintEl.textContent = 'Vui lòng chọn Ngày chiếu, Khu vực / Cụm rạp (nếu cần) và bấm vào giờ chiếu bên dưới để chọn ghế.';
  }
}

function dongBoBoLocSangChiTietPhim(movieIndex, restoreFilters) {
  const bridge = getBridge();
  if (!bridge) return false;

  const movie = bridge.quickMovies?.[movieIndex];
  if (!movie) return false;

  const detailCityEl = document.getElementById('movie-detail-city');
  const detailCinemaEl = document.getElementById('movie-detail-cinema');

  if (!restoreFilters) {
    const homeCity = document.getElementById('home-filter-city')?.value || '';
    const homeCinema = document.getElementById('home-filter-cinema')?.value || '';
    const homeDate = document.getElementById('home-filter-date')?.value || '';

    capNhatSelectKhuVuc(detailCityEl, 'Tất cả khu vực');
    if (detailCityEl) detailCityEl.value = homeCity;
    capNhatSelectRapTheoKhuVuc(detailCinemaEl, detailCityEl?.value || '', 'Tất cả rạp');
    if (detailCinemaEl) detailCinemaEl.value = homeCinema;

    if (homeDate) {
      bridge.setDetailDay(homeDate);
    } else {
      const suatPhuHop = suatChieuThat.filter(
        (s) =>
          s.maPhim === movie.maPhim &&
          (!homeCity || s.thanhPho === homeCity) &&
          (!homeCinema || String(s.maCumRap) === homeCinema),
      );
      const ngayDau = suatPhuHop.length
        ? layNgayIso(suatPhuHop[0].thoiGianBatDau)
        : suatChieuThat.length ? layNgayIso(suatChieuThat[0].thoiGianBatDau) : '';
      bridge.setDetailDay(ngayDau);
    }

    capNhatGoiYChiTietPhim();
    return Boolean(homeCinema && homeDate);
  }

  capNhatGoiYChiTietPhim();
  return false;
}

function onLiveDetailCityChange() {
  const bridge = getBridge();
  if (!bridge) return;
  const detailCityEl = document.getElementById('movie-detail-city');
  const detailCinemaEl = document.getElementById('movie-detail-cinema');
  if (suatChieuThat.length) {
    capNhatSelectRapTheoKhuVuc(detailCinemaEl, detailCityEl?.value || '', 'Tất cả rạp');
  }
  bridge.renderMovieShowtimes();
}

function renderLiveMovieDetail(movieIndex, selectedDate) {
  const bridge = getBridge();
  if (!bridge) return false;

  const runs = document.getElementById('movie-detail-runs');
  const movie = bridge.quickMovies?.[movieIndex];
  if (!runs || !movie) return false;

  const city = document.getElementById('movie-detail-city')?.value || '';
  const cinema = document.getElementById('movie-detail-cinema')?.value || '';

  const danhSach = suatChieuThat.filter(
    (s) =>
      s.maPhim === movie.maPhim &&
      (!selectedDate || layNgayIso(s.thoiGianBatDau) === selectedDate) &&
      (!city || s.thanhPho === city) &&
      (!cinema || String(s.maCumRap) === cinema),
  );

  capNhatGoiYChiTietPhim();
  runs.replaceChildren();
  if (!danhSach.length) {
    const empty = document.createElement('p');
    empty.className = 'movie-runs-empty';
    empty.textContent = suatChieuThat.some(s => s.maPhim === movie.maPhim)
      ? 'Chưa có suất chiếu mở bán khớp bộ lọc hiện tại. Hãy thử đổi ngày, khu vực hoặc chọn "Tất cả rạp".'
      : 'Phim này chưa có suất mở bán.';
    runs.append(empty);
    if (loiLichChieu) {
      empty.textContent = 'Không thể tải lịch chiếu.';
      const retry = document.createElement('button');
      retry.className = 'btn-action btn-ghost';
      retry.textContent = 'Thử lại';
      retry.onclick = () => { retry.disabled = true; taiDanhSachSuatThat(); };
      runs.append(retry);
    }
    return true;
  }

  const theoRap = new Map();
  for (const s of danhSach) {
    const key = `${s.tenCumRap} (${s.thanhPho})`;
    if (!theoRap.has(key)) theoRap.set(key, []);
    theoRap.get(key).push(s);
  }

  for (const [tenRap, cacSuat] of theoRap.entries()) {
    const article = document.createElement('article');
    article.className = 'movie-cinema';
    const name = document.createElement('h3');
    name.textContent = tenRap;
    const hours = document.createElement('div');
    hours.className = 'movie-hours';

    for (const s of cacSuat) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'movie-hour';
      const strong = document.createElement('strong');
      strong.textContent = layGioPhut(s.thoiGianBatDau);
      const span = document.createElement('span');
      span.textContent = `${s.tenPhong} · ${dinhDangTien(s.giaVeCoBan)} · Trống ${s.soGheTrong}/${s.tongSoGhe}`;
      button.append(strong, span);
      button.addEventListener('click', () => moSuatChieuThat(s.maSuatChieu));
      hours.append(button);
    }

    article.append(name, hours);
    runs.append(article);
  }

  return true;
}

async function taiDanhSachSuatThat() {
  const bridge = getBridge();
  if (!bridge) return;
  const lan = ++lanTaiSuat;
  try {
    const ds = await docDanhSachSuatMoBan();
    if (lan !== lanTaiSuat) return;
    suatChieuThat = ds;
    loiLichChieu = false;
    capNhatDatVeNhanh?.(suatChieuThat);
    const ngaySet = Array.from(new Set(suatChieuThat.map((s) => layNgayIso(s.thoiGianBatDau)))).sort();
    bridge.setShowDates(ngaySet.map((value) => ({ value, label: dinhDangNhanNgay(value) })));
    napBoLocTrangChu();
  } catch {
    if (lan !== lanTaiSuat) return;
    loiLichChieu = true;
    suatChieuThat = [];
    capNhatDatVeNhanh?.([]);
    bridge.setShowDates([]);
    napBoLocTrangChu();
  }
  if (document.getElementById('view-movie-detail')?.classList.contains('active')) bridge.renderMovieShowtimes();
}

function layDanhSachMaGheDangChon() {
  const bridge = getBridge();
  if (!bridge) return [];
  return bridge
    .getSelectedSeats()
    .map((el) => Number(el.dataset.maGhe))
    .filter((id) => Number.isInteger(id) && id > 0);
}

async function xuLyGiuGheGiaoTac1() {
  const bridge = getBridge();
  if (!bridge || !bridge.liveShowtimeId || dangGuiPhieu) return;

  const danhSachMaGhe = layDanhSachMaGheDangChon();
  if (!danhSachMaGhe.length) {
    bridge.showToast('Vui lòng chọn ít nhất 1 ghế trống.');
    return;
  }

  const btnContinue = document.getElementById('seat-continue');
  const maThe = bridge.isLoggedIn && bridge.selectedPrivilegeCode ? Number(bridge.selectedPrivilegeCode) : null;

  dangGuiPhieu = true;
  if (btnContinue) {
    btnContinue.disabled = true;
    btnContinue.textContent = 'Đang giữ ghế...';
  }

  try {
    const ketQua = await taoPhieuDat({
      maSuatChieu: bridge.liveShowtimeId,
      danhSachMaGhe,
      maThe,
      yeuCauDangNhap: Boolean(bridge.isLoggedIn),
    });
    bridge.completeLiveHold(ketQua.phieuDat);
    taiDanhSachSuatThat();
  } catch (err) {
    bridge.showToast(err.message || 'Không thể giữ ghế.');
    if (err.status === 409) {
      try {
        const soDoMoi = await docSuatVaSoDoGhe(bridge.liveShowtimeId);
        veSoDoGheThat(soDoMoi, err.cacGheTrung || []);
      } catch {
        // Bỏ qua nếu tải lại lỗi
      }
    }
  } finally {
    dangGuiPhieu = false;
    if (btnContinue) {
      btnContinue.textContent = 'Chọn bắp nước';
      btnContinue.disabled = bridge.getSelectedSeats().length === 0;
    }
  }
}

function khoiTaoKetNoiBackend() {
  ganBannerTrangChu();
  capNhatDatVeNhanh = ganDatVeNhanh(moSuatChieuThat, dinhDangNhanNgay);
  const bridge = getBridge();
  if (!bridge) return;

  bridge.guestContact = ganThongTinNhanVe(bridge);
  if (bridge.bookingDemo) {
    document.title = 'CineMax · Dữ liệu minh họa';
    document.getElementById('home-filter-count').textContent = 'Chế độ minh họa · vé mẫu';
    return;
  }
  bridge.dongHoPhieu = dongHoPhieu;
  bridge.changeCustomerSession = changeCustomerSession;
  bridge.reconciliationNotice = doiSoat;
  ganGioPhieu(bridge);
  ganTraCuuVe(bridge);
  ganMonRieng(bridge);
  ganHoSo(bridge);
  ganHoanTre(bridge);
  taiPhim(bridge, napBoLocTrangChu);
  fetch('/api/datve/ping').then(r => r.ok && r.json()).then(info => {
    bridge.demoExpiryEnabled = info?.moPhongHetHan === true;
  }).catch(() => {});
  bridge.expireBooking = async () => {
    const id = bridge.liveBookingId;
    try {
      await huyPhieuOnline(id, Boolean(bridge.isLoggedIn), true);
      if (bridge.liveBookingId !== id) return;
      bridge.clearBooking();
      bridge.openHome();
      bridge.refreshLiveShowtimes();
      bridge.showToast('Phiếu đã hết hạn trên hệ thống.');
    } catch (err) {
      if (bridge.liveBookingId === id) bridge.showLivePaymentError(err.message);
    }
  };
  bridge.openLoginModal = moHopThoaiDangNhap;
  bridge.signOut = dangXuatThat;
  bridge.handleLiveBookingHold = xuLyGiuGheGiaoTac1;
  bridge.renderLiveMovieDetail = renderLiveMovieDetail;
  bridge.applyHomeFilters = apDungBoLocTrangChu;
  bridge.resetHomeFilters = xoaBoLocTrangChu;
  bridge.syncDetailFiltersFromHome = dongBoBoLocSangChiTietPhim;
  bridge.onLiveDetailCityChange = onLiveDetailCityChange;

  const dichVuKemVe = taoDieuPhoiDichVuKemVe(getBridge);
  bridge.loadLiveBookingMenu = dichVuKemVe.loadLiveBookingMenu;
  bridge.handleLiveCommitSnacks = dichVuKemVe.handleLiveCommitSnacks;
  bridge.renderLiveBookingMenuState = dichVuKemVe.renderLiveBookingMenuState;
  bridge.syncCommittedSnacks = dichVuKemVe.syncCommittedSnacks;
  bridge.getLiveBookingSnackSummary = dichVuKemVe.getLiveBookingSnackSummary;
  bridge.resetLiveSnacks = dichVuKemVe.resetLiveSnacks;
  bridge.handleLiveCancel = taoDieuPhoiHuyPhieu(getBridge);
  bridge.refreshLiveShowtimes = taiDanhSachSuatThat;
  bridge.refreshAfterCancellation = async id => {
    await taiDanhSachSuatThat();
    if (bridge.liveShowtimeId !== id || bridge.liveBookingId) return;
    try {
      const soDo = await docSuatVaSoDoGhe(id);
      if (bridge.liveShowtimeId === id && !bridge.liveBookingId) veSoDoGheThat(soDo);
    } catch {
      bridge.showToast('Hãy mở lại suất chiếu để xem sơ đồ ghế mới nhất.');
    }
  };
  const thanhToan = taoDieuPhoiThanhToan(getBridge);
  bridge.handleLivePaymentResolve = thanhToan.handleLivePaymentResolve;
  bridge.resetLivePayment = thanhToan.resetLivePayment;

  bridge.expireSession = () => {
    if (!bridge.isLoggedIn) return;
    bridge.closeSystemModal();
    bridge.clearBooking();
    bridge.setPrivilegeCards([]);
    bridge.applyLogin(false);
    bridge.openHome();
    bridge.showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 6000);
  };
  window.addEventListener(customerSessionExpiredEvent, bridge.expireSession);

  khoiPhucPhienKhachHang();
  taiDanhSachSuatThat();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', khoiTaoKetNoiBackend);
} else {
  khoiTaoKetNoiBackend();
}

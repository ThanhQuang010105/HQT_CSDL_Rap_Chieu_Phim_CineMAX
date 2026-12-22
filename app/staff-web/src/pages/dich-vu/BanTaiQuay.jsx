import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { huyPhieuDichVu, lapPhieuDichVu, layDanhMuc, layPhieuThanhToan, xacNhanThanhToan } from '../../api/dichVu';
import Card from '../../components/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import Icon from '../../components/Icon';
import AnhMon from './AnhMon';
import ChiTietPhieu, { dinhDangTien, MonCanSoan, nut, nutChinh, nutPhu } from './ChiTietPhieu';
import { chuanHoaDanhMuc, sapHetHang, soLuongCoTheThem, tinhTonConLai } from './danhMuc';
import HanGiuPhieuQuay from './HanGiuPhieuQuay';
import ThanhToanTaiQuay, { HoaDonDichVu } from './ThanhToanTaiQuay';

const danhMucRong = { danhMuc: [], mucTheoMa: {}, ton: {}, mucTonToiThieu: {} };
const boLoc = [
  { id: 'tat-ca', nhan: 'Tất cả' },
  { id: 'Combo', nhan: 'Combo' },
  { id: 'Bắp', nhan: 'Bắp rang' },
  { id: 'Nước', nhan: 'Nước uống' },
  { id: 'Khác', nhan: 'Đồ ăn' },
  { id: 'Souvenir', nhan: 'Lưu niệm' },
];

const nutHuy = `${nut} text-danger hover:bg-danger-soft disabled:text-muted`;

function boDau(text) {
  return text.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase().replaceAll('đ', 'd');
}

function docPhieu(khoa) {
  try {
    const phieu = JSON.parse(sessionStorage.getItem(khoa));
    if (Number.isInteger(phieu?.maDonHang) && phieu.maDonHang > 0 && Array.isArray(phieu.cacDong)) return phieu;
  } catch {
    return null;
  }
  return null;
}

function luuPhieu(khoa, phieu) {
  try {
    if (phieu) sessionStorage.setItem(khoa, JSON.stringify(phieu));
    else sessionStorage.removeItem(khoa);
  } catch {
    // Phiếu vẫn hiển thị trong lượt làm việc nếu trình duyệt không cho lưu phiên.
  }
}

function DieuChinhSoLuong({ ten, soLuong, khoa, coTheThem, onDoi, boDieuChinhRef }) {
  const nutSoLuong = `${nut} rounded-md`;

  return (
    <div ref={boDieuChinhRef} role="group" aria-label={`Số lượng ${ten}`}
      className="pos-stepper inline-flex shrink-0 items-center">
      <button type="button" className={nutSoLuong} aria-label={`Giảm số lượng ${ten}`}
        disabled={khoa} onClick={event => onDoi(-1, event)}><Icon name="minus" /></button>
      <span className="min-w-5 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        <span key={soLuong}>{soLuong}</span>
      </span>
      <button type="button" className={nutSoLuong} aria-label={`Tăng số lượng ${ten}`}
        disabled={khoa || !coTheThem} onClick={event => onDoi(1, event)}><Icon name="plus" /></button>
    </div>
  );
}

function TheSanPham({ muc, dangXem, soLuong, con, sapHet, khoa, onXem, onDoi }) {
  const daChon = soLuong > 0;
  const nutThem = useRef(null);
  const boDieuChinh = useRef(null);
  const soLuongDaThaoTac = useRef(null);
  useLayoutEffect(() => {
    if (soLuongDaThaoTac.current === null) return;
    const daDoiSoLuong = soLuongDaThaoTac.current !== soLuong;
    soLuongDaThaoTac.current = null;
    if (!daDoiSoLuong || khoa || document.activeElement !== document.body) return;
    const diemTiepTheo = daChon
      ? boDieuChinh.current?.querySelector('button:last-child:enabled') ?? boDieuChinh.current?.querySelector('button:enabled')
      : nutThem.current;
    diemTiepTheo?.focus();
  });

  function doiSoLuongTuThe(buoc, event) {
    if (event.detail === 0) soLuongDaThaoTac.current = soLuong;
    onDoi(buoc);
  }

  const mauTon = con <= 0 ? 'text-danger' : sapHet ? 'text-amber-800' : 'text-muted';
  const tenMon = <span className="pos-product-name">
    <span className="pos-product-label" title={muc.ten}>{muc.ten}</span>
    {muc.thanhPhan && (
        <Icon name="chevronDown" className={`h-3.5 w-3.5 self-center text-muted ${dangXem ? 'rotate-180' : ''}`} />
    )}
  </span>;
  const anhMon = <AnhMon objectKey={muc.objectKey} maCombo={muc.maCombo} loaiSanPham={muc.loaiSanPham}
    className="pos-product-image w-full" />;
  const nhanTon = con > 0
    ? `${sapHet ? 'Chỉ còn' : 'Còn'} ${con} ${muc.donVi}${daChon ? ' khả dụng' : ''}`
    : muc.soLuongCoTheBan <= 0 ? 'Hết hàng' : 'Không đủ để thêm';

  return (
    <article data-selected={daChon || dangXem || undefined}
      className="pos-product flex min-w-0 flex-col">
      {muc.thanhPhan ? (
        <button type="button" aria-expanded={dangXem} aria-label={`Thành phần ${muc.ten}`} onClick={onXem}
          className="pos-product-detail block w-full text-left">
          {anhMon}
          {tenMon}
        </button>
      ) : (
        <>
          {anhMon}
          {tenMon}
        </>
      )}
      <p className={`pos-product-stock mt-0.5 flex items-center gap-1.5 text-xs font-medium leading-4 ${mauTon}`}>
        {(con <= 0 || sapHet) && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />}
        {nhanTon}
      </p>
      <div className="pos-product-footer mt-auto flex flex-wrap items-center justify-between gap-x-1 gap-y-2 pt-1">
        <p className="pos-product-price whitespace-nowrap tabular-nums">
          {dinhDangTien(muc.gia)}
        </p>
        <div className="ml-auto">
          {daChon ? (
            <DieuChinhSoLuong ten={muc.ten} soLuong={soLuong} khoa={khoa} coTheThem={con > 0}
              onDoi={doiSoLuongTuThe} boDieuChinhRef={boDieuChinh} />
          ) : (
            <button ref={nutThem} type="button" className={`${nutChinh} pos-add w-11 px-0`} disabled={khoa || con <= 0}
              aria-label={`Thêm ${muc.ten}`} title={`Thêm ${muc.ten}`} onClick={event => doiSoLuongTuThe(1, event)}>
              <Icon name="plus" className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function SkeletonDanhMucTaiQuay() {
  return (
    <>
      <p className="sr-only" role="status">Đang tải danh mục…</p>
      <div aria-hidden="true" className="pos-product-grid grid grid-cols-2 gap-3 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="pos-product pos-skeleton-card">
            <div className="pos-product-image pos-skeleton-block" />
            <div className="pos-skeleton-block pos-skeleton-name" />
            <div className="pos-skeleton-block pos-skeleton-stock" />
            <div className="pos-skeleton-footer">
              <div className="pos-skeleton-block pos-skeleton-price" />
              <div className="pos-skeleton-block pos-skeleton-add" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function DongDon({ muc, soLuong, khoa, dangXuLy, coTheThem, onDoi }) {
  const canSoan = muc.thanhPhan?.map(mon => ({
    maSanPham: mon.ma,
    tenSanPham: mon.ten,
    donViTinh: mon.donVi,
    soLuong: mon.soLuong * soLuong,
  }));

  return (
    <li className="pos-order-line flex items-start gap-3 border-b border-line py-3">
      <AnhMon objectKey={muc.objectKey} maCombo={muc.maCombo} loaiSanPham={muc.loaiSanPham} className="shrink-0" nho />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 break-words text-sm font-bold leading-5">{muc.ten}</p>
          <p className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums text-ink">{dinhDangTien(muc.gia * soLuong)}</p>
        </div>
        {khoa || !canSoan ? (
          <p className="text-xs leading-5 text-muted">
            <span className="whitespace-nowrap tabular-nums">{dinhDangTien(muc.gia)}</span> / {muc.donVi}
            {khoa && <> · Số lượng {soLuong}</>}
          </p>
        ) : null}
        {canSoan && <MonCanSoan thanhPhan={canSoan} compact />}
        {!khoa && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
            <DieuChinhSoLuong ten={muc.ten} soLuong={soLuong} khoa={dangXuLy} coTheThem={coTheThem} onDoi={onDoi} />
            <button type="button" className={`${nut} pos-remove ml-auto px-2 text-xs font-medium text-muted hover:bg-danger-soft hover:text-danger`}
              aria-label={`Xóa ${muc.ten}`} title={`Xóa ${muc.ten}`}
              disabled={dangXuLy} onClick={() => onDoi(-soLuong)}>
              <Icon name="trash" />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

export default function BanTaiQuay({ user, docBanNhap }) {
  const khoaPhieu = `cinemax.dichVu.phieu.${JSON.stringify([user.maNhanVien, user.tenCumRap])}`;
  const [tim, setTim] = useState('');
  const [loai, setLoai] = useState('tat-ca');
  const [maDangXem, setMaDangXem] = useState(null);
  const [don, setDon] = useState({});
  const [phieu, setPhieu] = useState(() => docPhieu(khoaPhieu));
  const [duLieu, setDuLieu] = useState(danhMucRong);
  const [lanTai, setLanTai] = useState(0);
  const [dangTai, setDangTai] = useState(true);
  const [loiTai, setLoiTai] = useState(null);
  const [dangXuLy, setDangXuLy] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const [hoSo, setHoSo] = useState(null);
  const [lanDocPhieu, setLanDocPhieu] = useState(0);
  const [loiDocPhieu, setLoiDocPhieu] = useState(null);
  const [loiThanhToan, setLoiThanhToan] = useState(null);
  const [xacNhanXoa, setXacNhanXoa] = useState(false);
  const hopThoaiThanhToan = useRef(null);
  const dangGui = useRef(false);
  const maDonHang = phieu?.maDonHang;
  const dongToast = useCallback(() => setThongBao(cu => cu?.loi ? cu : null), []);

  useEffect(() => {
    const controller = new AbortController();
    layDanhMuc(controller.signal)
      .then(chuanHoaDanhMuc)
      .then(data => {
        if (!controller.signal.aborted) setDuLieu(data);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setLoiTai({ status: error.status, text: error.status ? error.message : 'Chưa tải được danh mục dịch vụ. Vui lòng thử lại.' });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDangTai(false);
      });
    return () => controller.abort();
  }, [lanTai]);

  useEffect(() => {
    if (!maDonHang) return;
    const controller = new AbortController();
    layPhieuThanhToan(maDonHang, controller.signal)
      .then(data => { if (!controller.signal.aborted) setHoSo(data); })
      .catch(error => {
        if (!controller.signal.aborted) setLoiDocPhieu(error);
      });
    return () => controller.abort();
  }, [maDonHang, lanDocPhieu]);

  const phieuHienTai = hoSo?.phieu?.maDonHang === maDonHang ? hoSo?.phieu : null;
  const trangThai = phieuHienTai?.trangThai;
  const hoaDon = trangThai === 'Đã thanh toán' || trangThai === 'Đã giao' ? phieuHienTai : null;
  const { danhMuc, mucTheoMa, ton, mucTonToiThieu } = duLieu;
  const cacDong = phieu?.cacDong ?? Object.values(don).map(({ muc, soLuong }) => ({ muc: mucTheoMa[muc.ma] ?? muc, soLuong }));
  useUnsavedChanges(docBanNhap, {
    hasDraft: !phieu && cacDong.length > 0,
    busy: !!dangXuLy,
    title: 'Đơn đang lập',
    summary: `${cacDong.length} dòng món đã chọn`,
    description: 'Các món đã chọn sẽ bị bỏ khi bạn rời trang mà chưa lập phiếu.',
    cancelLabel: 'Tiếp tục chọn món',
  });
  const tongTien = phieuHienTai?.tongTien ?? cacDong.reduce((tong, { muc, soLuong }) => tong + muc.gia * soLuong, 0);
  const tongSoMon = (phieuHienTai?.cacDong ?? cacDong).reduce((tong, { soLuong }) => tong + soLuong, 0);
  const nhanTongTien = hoaDon ? 'Đã thu' : phieuHienTai ? 'Tổng thanh toán' : 'Tổng tiền';
  const tonConLai = phieu ? ton : tinhTonConLai(ton, cacDong);
  const sanSang = !dangTai && !loiTai;
  const thieuHang = !phieu && sanSang && (
    cacDong.some(({ muc }) => !mucTheoMa[muc.ma]?.soLuongCoTheBan) ||
    Object.values(tonConLai).some(soLuong => soLuong < 0)
  );
  const coTheLap = sanSang && !phieu && !dangXuLy && !thieuHang && cacDong.length > 0;
  const tuKhoa = boDau(tim.trim());
  const cacMuc = danhMuc.filter(muc =>
    (loai === 'tat-ca' || loai === muc.loaiSanPham) &&
    boDau(`${muc.ten} ${muc.ma}`).includes(tuKhoa)
  );
  const dangXem = cacMuc.find(muc => muc.ma === maDangXem);

  function taiLaiDanhMuc() {
    setLoiTai(null);
    setDangTai(true);
    setLanTai(lan => lan + 1);
  }

  const hetHanGiuPhieu = useCallback(() => {
    if (dangGui.current) return;
    hopThoaiThanhToan.current?.close();
    setHoSo(null);
    setLoiDocPhieu(null);
    setLanDocPhieu(lan => lan + 1);
    setLanTai(lan => lan + 1);
  }, []);

  function taiLaiPhieu() {
    setHoSo(null);
    setLoiDocPhieu(null);
    setLanDocPhieu(lan => lan + 1);
  }

  function phieuMoi() {
    luuPhieu(khoaPhieu, null);
    setPhieu(null);
    setHoSo(null);
    setLoiDocPhieu(null);
    setLoiThanhToan(null);
    setThongBao(null);
    taiLaiDanhMuc();
  }

  function doiSoLuong(muc, buoc) {
    if (phieu || dangGui.current || (buoc > 0 && !sanSang)) return;
    setDon(hienTai => {
      if (buoc > 0) {
        const cacMon = Object.values(hienTai).map(dong => ({ ...dong, muc: mucTheoMa[dong.muc.ma] ?? dong.muc }));
        if (buoc > soLuongCoTheThem(muc, tinhTonConLai(ton, cacMon))) return hienTai;
      }
      const moi = { ...hienTai };
      const soLuong = (moi[muc.ma]?.soLuong ?? 0) + buoc;
      if (soLuong > 0) moi[muc.ma] = { muc, soLuong };
      else delete moi[muc.ma];
      return moi;
    });
    setThongBao(null);
  }

  function xoaDonDangLap() {
    if (phieu || dangGui.current) return;
    setXacNhanXoa(false);
    setDon({});
    setThongBao(null);
  }

  async function lapPhieu() {
    if (!coTheLap || dangGui.current) return;
    dangGui.current = true;
    setDangXuLy('lap');
    setThongBao(null);
    try {
      const mon = cacDong.map(({ muc, soLuong }) => ({ maSanPham: muc.maSanPham, maCombo: muc.maCombo, soLuong }));
      const { maDonHang } = await lapPhieuDichVu(mon);
      if (!Number.isInteger(maDonHang) || maDonHang <= 0) throw new Error('Thiếu mã phiếu.');
      const phieuMoi = { maDonHang, cacDong };
      luuPhieu(khoaPhieu, phieuMoi);
      setHoSo(null);
      setLoiDocPhieu(null);
      setPhieu(phieuMoi);
      setDon({});
      taiLaiDanhMuc();
    } catch (error) {
      const loiXacNhan = !error.status || error.status >= 500;
      setThongBao({ loi: true, status: error.status, text: loiXacNhan
        ? 'Chưa xác nhận được kết quả lập phiếu. Kiểm tra phiếu trước khi gửi lại.'
        : error.message });
      if (error.maKetQua === 'KHONG_DU_TON' || error.maKetQua === 'DU_LIEU_KHONG_HOP_LE') taiLaiDanhMuc();
    } finally {
      dangGui.current = false;
      setDangXuLy(null);
    }
  }

  async function huyPhieu() {
    if (!phieu || dangGui.current) return;
    setXacNhanXoa(false);
    dangGui.current = true;
    setDangXuLy('huy');
    setThongBao(null);
    try {
      await huyPhieuDichVu(phieu.maDonHang);
      phieuMoi();
      setThongBao({ text: `Đã hủy phiếu #${phieu.maDonHang} và hoàn kho.` });
    } catch (error) {
      setThongBao({ loi: true, status: error.status, text: error.status
        ? error.message
        : 'Chưa xác nhận được việc hủy phiếu. Bạn có thể thử hủy lại.' });
      if (error.maKetQua === 'PHIEU_KHONG_CHO_THANH_TOAN' || error.maKetQua === 'KHONG_TIM_THAY_PHIEU') taiLaiPhieu();
    } finally {
      dangGui.current = false;
      setDangXuLy(null);
    }
  }

  async function thanhToan(phuongThuc) {
    if (trangThai !== 'Chờ thanh toán' || dangGui.current) return;
    dangGui.current = true;
    setDangXuLy('thanh-toan');
    setLoiThanhToan(null);
    setThongBao(null);
    try {
      const phieuDaThu = await xacNhanThanhToan(maDonHang, phuongThuc, phieuHienTai.tongTien);
      hopThoaiThanhToan.current.close();
      setHoSo(hienTai => ({ ...hienTai, phieu: phieuDaThu }));
    } catch (error) {
      if (!error.status || error.status >= 500 || ['PHIEU_DA_HET_HAN', 'PHIEU_DA_THANH_TOAN', 'PHIEU_KHONG_CHO_THANH_TOAN', 'SO_TIEN_KHONG_KHOP'].includes(error.maKetQua)) {
        hopThoaiThanhToan.current.close();
        taiLaiPhieu();
        setThongBao({ loi: true, status: error.status, text: error.status
          ? error.message
          : 'Chưa nhận được kết quả xác nhận. Kiểm tra trạng thái phiếu trước khi thao tác tiếp.' });
      } else {
        setLoiThanhToan(error.message);
      }
    } finally {
      dangGui.current = false;
      setDangXuLy(null);
    }
  }

  return (
    <>
      <div className="pos-workspace pos-premium grid items-stretch">
        <section aria-label="Danh mục sản phẩm" aria-describedby={trangThai === 'Chờ thanh toán' ? 'pos-khoa-danh-muc' : undefined}
          className="flex min-h-0 min-w-0 flex-col">
          <div className="pos-catalog-header shrink-0 pb-3">
            <div className="pos-catalog-title">
              <h2>Danh mục sản phẩm</h2>
              {(sanSang || danhMuc.length > 0) && <span role="status">{cacMuc.length} mặt hàng</span>}
            </div>
            <label htmlFor="tim-dich-vu" className="sr-only">Tìm sản phẩm</label>
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
                <input id="tim-dich-vu" type="search" value={tim} onChange={e => setTim(e.target.value)} placeholder="Tìm tên hoặc mã sản phẩm..."
                  className="pos-search min-h-11 w-full rounded-lg border border-line bg-white py-2 pl-10 pr-3 text-sm placeholder:text-muted focus:border-brand focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-brand" />
              </div>
              <button type="button" className={`${nutPhu} pos-refresh w-11 shrink-0 px-0`} disabled={dangTai || !!dangXuLy}
                aria-label={dangTai ? 'Đang cập nhật tồn' : 'Cập nhật tồn'} title="Cập nhật tồn" onClick={taiLaiDanhMuc}>
                <Icon name="refresh" className={`h-5 w-5 ${dangTai ? 'motion-safe:animate-spin' : ''}`} />
              </button>
            </div>
            <div aria-label="Lọc danh mục" role="group" className="pos-filters mt-3 flex flex-wrap gap-2">
              {boLoc.map(muc => (
                <button key={muc.id} type="button" aria-pressed={loai === muc.id}
                  onClick={() => setLoai(muc.id)}
                  className={`${loai === muc.id ? nutChinh : nutPhu} whitespace-nowrap px-3`}>{muc.nhan}</button>
              ))}
            </div>
            {trangThai === 'Chờ thanh toán' && (
              <p id="pos-khoa-danh-muc" className="pos-catalog-lock" role="status">
                <Icon name="lock" />
                <span>Phiếu đang khóa. Thanh toán hoặc hủy phiếu để tiếp tục chọn món.</span>
              </p>
            )}
          </div>

          <div className="pos-catalog-scroll min-h-0 max-h-[28rem] flex-1 overflow-y-auto pb-1 lg:max-h-none">
            {loiTai ? (
              <div role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
                <p>{loiTai.text}</p>
                <button type="button" className={`${nutPhu} mt-3`} onClick={loiTai.status === 401 ? () => location.reload() : taiLaiDanhMuc}>
                  <Icon name={loiTai.status === 401 ? 'login' : 'refresh'} />
                  {loiTai.status === 401 ? 'Đăng nhập lại' : 'Thử lại'}
                </button>
              </div>
            ) : dangTai && !danhMuc.length ? (
              <SkeletonDanhMucTaiQuay />
            ) : cacMuc.length ? (
              <div className="pos-product-grid grid grid-cols-2 gap-3 xl:grid-cols-3">
                {cacMuc.map(muc => (
                  <TheSanPham key={muc.ma} muc={muc} dangXem={dangXem?.ma === muc.ma} soLuong={don[muc.ma]?.soLuong ?? 0}
                    con={soLuongCoTheThem(muc, tonConLai)} sapHet={sapHetHang(muc, tonConLai, mucTonToiThieu)}
                    khoa={!sanSang || !!phieu || !!dangXuLy}
                    onXem={() => setMaDangXem(ma => ma === muc.ma ? null : muc.ma)}
                    onDoi={buoc => doiSoLuong(muc, buoc)} />
                ))}
              </div>
            ) : <p role="status" className="rounded-lg bg-canvas px-4 py-8 text-center text-sm text-muted">Không tìm thấy sản phẩm phù hợp.</p>}
          </div>

          {!loiTai && !!dangXem?.thanhPhan?.length && (
            <div className="pos-combo-info mt-2 shrink-0 rounded-lg border border-line bg-white p-3">
              <h2 className="text-sm font-semibold text-brand">Thành phần {dangXem.ten}</h2>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {dangXem.thanhPhan.map(({ ma, soLuong, donVi, ten }) => <li key={ma}>{soLuong} {donVi} {ten}</li>)}
              </ul>
            </div>
          )}
        </section>

        <Card className="pos-checkout flex min-h-0 min-w-0 flex-col overflow-hidden !p-0">
          <header className="pos-checkout-header shrink-0 border-b border-line px-4 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="pos-checkout-heading">
                <Icon name="receipt" className="pos-receipt-icon h-5 w-5" />
                <div>
                  <h2 className="text-lg font-bold leading-6">{phieu ? `Phiếu #${phieu.maDonHang}` : 'Đơn đang lập'}</h2>
                  <p className="mt-0.5 text-[13px] text-muted">Khách vãng lai</p>
                </div>
              </div>
              {!phieu && tongSoMon > 0 && (
                <button type="button" className={`${nutHuy} px-2 font-medium`} disabled={!!dangXuLy}
                  onClick={() => setXacNhanXoa(true)}>
                  <Icon name="trash" />Xóa đơn
                </button>
              )}
              {trangThai && <span role="status" data-status={hoaDon ? 'paid' : trangThai === 'Đã hủy' ? 'cancelled' : 'pending'}
                className={`pos-order-status rounded-md px-2.5 py-1.5 text-xs font-semibold ${hoaDon ? 'bg-emerald-50 text-emerald-800' : trangThai === 'Đã hủy' ? 'bg-canvas text-muted' : 'bg-amber-100 text-amber-900'}`}>{trangThai}</span>}
            </div>
          </header>
          <div className="pos-checkout-body min-h-0 max-h-[28rem] flex-1 space-y-3 overflow-y-auto px-4 py-2 lg:max-h-none">
            {thongBao?.loi && (
              <div role={thongBao.loi ? 'alert' : 'status'}
                className={`rounded-lg p-3 text-sm ${thongBao.loi ? 'bg-danger-soft text-danger' : 'bg-emerald-50 text-emerald-800'}`}>
                <p>{thongBao.text}</p>
                {thongBao.status === 401 && (
                  <button type="button" className={`${nutPhu} mt-2`} onClick={() => location.reload()}>
                    <Icon name="login" />Đăng nhập lại
                  </button>
                )}
              </div>
            )}
            {loiDocPhieu && <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">{loiDocPhieu.message}</p>}
            {phieu && !phieuHienTai && !loiDocPhieu && <p role="status" className="text-sm text-muted">Đang kiểm tra trạng thái phiếu…</p>}
            {hoaDon ? <HoaDonDichVu phieu={hoaDon} mucTheoMa={mucTheoMa} /> : phieuHienTai ? (
              <ChiTietPhieu cacDong={phieuHienTai.cacDong} mucTheoMa={mucTheoMa} compact />
            ) : cacDong.length ? (
              <ul aria-label="Món trong phiếu">
                {cacDong.map(({ muc, soLuong }) => (
                  <DongDon key={muc.ma} muc={muc} soLuong={soLuong} khoa={!!phieu} dangXuLy={!!dangXuLy}
                    coTheThem={sanSang && !dangXuLy && !!mucTheoMa[muc.ma] && soLuongCoTheThem(muc, tonConLai) > 0}
                    onDoi={buoc => doiSoLuong(muc, buoc)} />
                ))}
              </ul>
            ) : !thongBao && (
              <div className="pos-order-empty rounded-lg border border-dashed border-line px-3 py-6 text-center">
                <span className="pos-empty-icon"><Icon name="bag" className="h-10 w-10" /></span>
                <p className="text-sm font-semibold">Bắt đầu đơn hàng mới</p>
                <p className="mt-1 text-sm text-muted">Chọn sản phẩm từ danh mục để thêm vào đơn hàng.</p>
              </div>
            )}
          </div>
          <footer className="pos-checkout-footer shrink-0 border-t border-line bg-white px-4 py-3">
            {trangThai === 'Chờ thanh toán' && Number.isInteger(phieuHienTai.soGiayConLai) &&
              <HanGiuPhieuQuay key={`${maDonHang}:${phieuHienTai.soGiayConLai}`} soGiay={phieuHienTai.soGiayConLai} onHetHan={hetHanGiuPhieu} />}
            {thieuHang && <p role="status" className="mb-3 text-sm text-danger">Một số món đã hết tồn hoặc ngừng bán. Kiểm tra lại số lượng trong đơn.</p>}
            <div className="pos-order-count flex items-center justify-between gap-3 border-b border-line pb-2 text-sm text-muted">
              <span>Số lượng</span>
              <span className="whitespace-nowrap tabular-nums">{tongSoMon} món</span>
            </div>
            <div className="pos-order-total mb-2.5 mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-semibold">{nhanTongTien}</p>
              <output aria-label={nhanTongTien} className="ml-auto whitespace-nowrap text-2xl font-bold leading-tight tabular-nums text-ink">{dinhDangTien(tongTien)}</output>
            </div>
            <div>
              {trangThai === 'Chờ thanh toán' ? (
                <button type="button" className={`${nutChinh} pos-primary-action w-full`} disabled={!!dangXuLy}
                  onClick={() => { setLoiThanhToan(null); hopThoaiThanhToan.current.showModal(); }}>
                  <Icon name="payment" />Tiếp tục thanh toán<Icon name="arrowRight" />
                </button>
              ) : hoaDon || trangThai === 'Đã hủy' || loiDocPhieu?.maKetQua === 'KHONG_TIM_THAY_PHIEU' ? (
                <button type="button" className={`${nutChinh} pos-primary-action w-full`} onClick={phieuMoi}>
                  <Icon name="newReceipt" />Phiếu mới
                </button>
              ) : phieu ? (
                <button type="button" className={`${nutPhu} w-full`} disabled={!loiDocPhieu} onClick={loiDocPhieu?.status === 401 ? () => location.reload() : taiLaiPhieu}>
                  <Icon name={loiDocPhieu?.status === 401 ? 'login' : 'refresh'}
                    className={`h-4 w-4 ${loiDocPhieu ? '' : 'motion-safe:animate-spin'}`} />
                  {loiDocPhieu?.status === 401 ? 'Đăng nhập lại' : loiDocPhieu ? 'Tải lại phiếu' : 'Đang tải phiếu…'}
                </button>
              ) : (
                <button type="button" className={`${nutChinh} pos-primary-action w-full`} disabled={!coTheLap} onClick={lapPhieu}>
                  {dangXuLy === 'lap' ? <><Icon name="refresh" className="h-4 w-4 motion-safe:animate-spin" />Đang lập…</> : (
                    <><Icon name="receipt" />Lập phiếu<Icon name="arrowRight" /></>
                  )}
                </button>
              )}
            </div>
            {trangThai === 'Chờ thanh toán' && (
              <div className="mt-1 flex justify-end">
                <button type="button" className={nutHuy} disabled={!!dangXuLy} onClick={() => setXacNhanXoa(true)}>
                  <Icon name="cancel" />{dangXuLy === 'huy' ? 'Đang hủy…' : 'Hủy phiếu'}
                </button>
              </div>
            )}
            {hoaDon && (
              <div className="mt-1 flex justify-end">
                <button type="button" className={`${nut} text-brand hover:bg-brand/5`} onClick={() => window.print()}>
                  <Icon name="printer" />In hóa đơn
                </button>
              </div>
            )}
          </footer>
        </Card>
      </div>

      {trangThai === 'Chờ thanh toán' &&
        <ThanhToanTaiQuay key={maDonHang} dialogRef={hopThoaiThanhToan} phieu={phieuHienTai} choPhepQrGiaLap={hoSo.choPhepQrGiaLap}
          dangXuLy={dangXuLy === 'thanh-toan'} loi={loiThanhToan} onXacNhan={thanhToan} />}

      <ConfirmDialog open={xacNhanXoa} tone="danger" className="pos-premium-dialog"
        title={phieu ? `Hủy phiếu #${phieu.maDonHang}` : 'Xóa đơn đang lập'}
        description={phieu ? 'Số lượng đã trừ sẽ được trả lại vào kho.' : 'Tất cả món đã chọn sẽ được bỏ khỏi đơn đang lập.'}
        cancelLabel={phieu ? 'Giữ phiếu' : 'Giữ đơn'} confirmLabel={phieu ? 'Xác nhận hủy' : 'Xóa đơn'}
        busy={!!dangXuLy} busyLabel="Đang xử lý…" onConfirm={phieu ? huyPhieu : xoaDonDangLap}
        onDismiss={() => setXacNhanXoa(false)} />
      <Toast message={!thongBao?.loi && thongBao?.text} onDismiss={dongToast} />
    </>
  );
}

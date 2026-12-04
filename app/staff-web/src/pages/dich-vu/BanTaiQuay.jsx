import React, { useEffect, useRef, useState } from 'react';
import { huyPhieuDichVu, lapPhieuDichVu, layDanhMuc } from '../../api/dichVu';
import Card from '../../components/Card';
import { chuanHoaDanhMuc, soLuongCoTheThem, tinhTonConLai } from './danhMuc';

const danhMucRong = { danhMuc: [], mucTheoMa: {}, ton: {} };
const tien = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const boLoc = [
  { id: 'tat-ca', nhan: 'Tất cả' },
  { id: 'mon-le', nhan: 'Món lẻ' },
  { id: 'combo', nhan: 'Combo' },
];

const nut = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed';
const nutPhu = `${nut} border border-line bg-white text-ink hover:bg-canvas disabled:text-muted`;
const nutChinh = `${nut} bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted`;
const nutHuy = `${nut} border border-danger/35 bg-white text-danger hover:bg-danger-soft`;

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

function TheSanPham({ muc, dangXem, con, hetHang, khoa, onXem, onThem }) {
  return (
    <article className={`flex min-w-0 flex-col rounded-lg border p-4 ${dangXem ? 'border-brand bg-brand/5 ring-1 ring-inset ring-brand/20' : 'border-line bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
        <span className="text-muted">{muc.thanhPhan ? 'Combo' : 'Món lẻ'} · {muc.ma}</span>
        {dangXem && <span className="font-semibold text-brand">Đang xem</span>}
      </div>
      <button type="button" aria-pressed={dangXem} onClick={onXem}
        className="mt-2 flex min-h-11 items-center break-words rounded text-left font-semibold leading-5 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        {muc.ten}
      </button>
      <p className="mb-4 mt-2 whitespace-nowrap text-xl font-semibold tabular-nums text-brand">{tien.format(muc.gia)}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <p className={`text-[13px] leading-5 ${con > 0 ? 'text-muted' : 'font-medium text-danger'}`}>
          {con > 0 ? `Có thể thêm ${con} ${muc.donVi}` : hetHang ? 'Hết hàng' : 'Đã chọn hết tồn'}
        </p>
        <button type="button" className={`${nutPhu} min-w-[76px] px-3`} disabled={khoa || con <= 0}
          aria-label={`Thêm ${muc.ten}`} onClick={onThem}>Thêm</button>
      </div>
    </article>
  );
}

function DongDon({ muc, soLuong, khoa, dangXuLy, coTheThem, onDoi }) {
  const moTa = muc.thanhPhan?.length
    ? muc.thanhPhan.map(({ ten, soLuong }) => `${soLuong} ${ten}`).join(' + ')
    : `Đơn vị: ${muc.donVi}`;

  return (
    <li className="border-b border-line py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold leading-5">{muc.ten}</p>
          <p className="mt-1 text-[13px] leading-5 text-muted">{moTa}</p>
        </div>
        <p className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">{tien.format(muc.gia * soLuong)}</p>
      </div>
      {khoa ? (
        <p className="mt-2 text-[13px] text-muted">Số lượng: {soLuong}</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button type="button" className={`${nutPhu} w-11 px-0`} aria-label={`Giảm số lượng ${muc.ten}`} disabled={dangXuLy} onClick={() => onDoi(-1)}>−</button>
            <span className="min-w-7 text-center text-sm font-semibold tabular-nums" aria-label={`Số lượng ${muc.ten}`}>{soLuong}</span>
            <button type="button" className={`${nutPhu} w-11 px-0`} aria-label={`Tăng số lượng ${muc.ten}`} disabled={!coTheThem} onClick={() => onDoi(1)}>+</button>
          </div>
          <button type="button" className={nutPhu} aria-label={`Xóa ${muc.ten}`} disabled={dangXuLy} onClick={() => onDoi(-soLuong)}>Xóa</button>
        </div>
      )}
    </li>
  );
}

export default function BanTaiQuay({ user }) {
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
  const hopThoai = useRef(null);
  const dangGui = useRef(false);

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

  const { danhMuc, mucTheoMa, ton } = duLieu;
  const cacDong = phieu?.cacDong ?? Object.values(don).map(({ muc, soLuong }) => ({ muc: mucTheoMa[muc.ma] ?? muc, soLuong }));
  const tongTien = cacDong.reduce((tong, { muc, soLuong }) => tong + muc.gia * soLuong, 0);
  const tonConLai = phieu ? ton : tinhTonConLai(ton, cacDong);
  const sanSang = !dangTai && !loiTai;
  const thieuHang = !phieu && sanSang && (
    cacDong.some(({ muc }) => !mucTheoMa[muc.ma]?.soLuongCoTheBan) ||
    Object.values(tonConLai).some(soLuong => soLuong < 0)
  );
  const coTheLap = sanSang && !phieu && !dangXuLy && !thieuHang && cacDong.length > 0;
  const tuKhoa = boDau(tim.trim());
  const cacMuc = danhMuc.filter(muc =>
    (loai === 'tat-ca' || loai === (muc.thanhPhan ? 'combo' : 'mon-le')) &&
    boDau(`${muc.ten} ${muc.ma}`).includes(tuKhoa)
  );
  const dangXem = cacMuc.find(muc => muc.ma === maDangXem) ?? cacMuc[0];

  function taiLaiDanhMuc() {
    setLoiTai(null);
    setDangTai(true);
    setLanTai(lan => lan + 1);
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
    hopThoai.current.close();
    dangGui.current = true;
    setDangXuLy('huy');
    setThongBao(null);
    try {
      await huyPhieuDichVu(phieu.maDonHang);
      luuPhieu(khoaPhieu, null);
      setPhieu(null);
      setThongBao({ text: `Đã hủy phiếu #${phieu.maDonHang} và hoàn kho.` });
      taiLaiDanhMuc();
    } catch (error) {
      setThongBao({ loi: true, status: error.status, text: error.status
        ? error.message
        : 'Chưa xác nhận được việc hủy phiếu. Bạn có thể thử hủy lại.' });
      if (error.maKetQua === 'PHIEU_KHONG_CHO_THANH_TOAN' || error.maKetQua === 'KHONG_TIM_THAY_PHIEU') {
        luuPhieu(khoaPhieu, null);
        setPhieu(null);
        taiLaiDanhMuc();
      }
    } finally {
      dangGui.current = false;
      setDangXuLy(null);
    }
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted">Chọn món lẻ hoặc combo để lập phiếu tại quầy.</p>
        <button type="button" className={nutPhu} disabled={dangTai || !!dangXuLy} onClick={taiLaiDanhMuc}>
          {dangTai ? 'Đang cập nhật…' : 'Cập nhật tồn'}
        </button>
      </div>

      <div className="grid items-stretch gap-5 lg:h-[max(32rem,calc(100dvh-12rem))] lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:gap-6">
        <Card className="flex min-h-0 min-w-0 flex-col !p-0">
          <div className="shrink-0 px-4 pb-4 pt-5 sm:px-5">
            <label htmlFor="tim-dich-vu" className="block text-sm font-semibold">Tìm sản phẩm</label>
            <input id="tim-dich-vu" type="search" value={tim} onChange={e => setTim(e.target.value)} placeholder="Tìm theo tên hoặc mã sản phẩm"
              className="mt-2 min-h-11 w-full rounded-lg border border-line px-3 text-sm placeholder:text-muted focus:border-brand focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-brand" />
            <div aria-label="Lọc danh mục" role="group" className="mt-3 flex flex-wrap gap-2">
              {boLoc.map(muc => (
                <button key={muc.id} type="button" aria-pressed={loai === muc.id}
                  onClick={() => setLoai(muc.id)} className={loai === muc.id ? nutChinh : nutPhu}>{muc.nhan}</button>
              ))}
            </div>
          </div>

          <div className="min-h-0 max-h-[22rem] flex-1 overflow-y-auto px-4 pb-4 sm:max-h-[28rem] sm:px-5 lg:max-h-none">
            {loiTai ? (
              <div role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
                <p>{loiTai.text}</p>
                <button type="button" className={`${nutPhu} mt-3`} onClick={loiTai.status === 401 ? () => location.reload() : taiLaiDanhMuc}>
                  {loiTai.status === 401 ? 'Đăng nhập lại' : 'Thử lại'}
                </button>
              </div>
            ) : dangTai && !danhMuc.length ? (
              <p role="status" className="rounded-lg bg-canvas px-4 py-8 text-center text-sm text-muted">Đang tải danh mục…</p>
            ) : cacMuc.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {cacMuc.map(muc => (
                  <TheSanPham key={muc.ma} muc={muc} dangXem={dangXem?.ma === muc.ma} con={soLuongCoTheThem(muc, tonConLai)}
                    hetHang={muc.soLuongCoTheBan <= 0} khoa={!sanSang || !!phieu || !!dangXuLy} onXem={() => setMaDangXem(muc.ma)}
                    onThem={() => doiSoLuong(muc, 1)} />
                ))}
              </div>
            ) : <p role="status" className="rounded-lg bg-canvas px-4 py-8 text-center text-sm text-muted">Không tìm thấy sản phẩm phù hợp.</p>}
          </div>

          {!loiTai && !!dangXem?.thanhPhan?.length && (
            <div className="m-4 mt-0 shrink-0 rounded-lg bg-brand/5 p-4 sm:mx-5 sm:mb-5">
              <h2 className="text-sm font-semibold text-brand">Thành phần {dangXem.ten}</h2>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {dangXem.thanhPhan.map(({ ma, soLuong, donVi, ten }) => <li key={ma}>{soLuong} {donVi} {ten}</li>)}
              </ul>
            </div>
          )}
        </Card>

        <Card className="flex min-h-0 min-w-0 flex-col !p-0">
          <header className="shrink-0 border-b border-line px-4 py-4 sm:px-5">
            <h2 className="text-lg font-bold">{phieu ? `Phiếu #${phieu.maDonHang}` : 'Đơn đang lập'}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-md bg-canvas px-2.5 py-1.5 text-xs font-medium text-muted">Khách vãng lai</span>
              {phieu && <span role="status" className="rounded-md bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900">Chờ thanh toán</span>}
            </div>
          </header>
          <div className="min-h-0 max-h-[22rem] flex-1 overflow-y-auto px-4 sm:px-5 lg:max-h-none">
            {thongBao && (
              <div role={thongBao.loi ? 'alert' : 'status'}
                className={`mt-4 rounded-lg p-3 text-sm ${thongBao.loi ? 'bg-danger-soft text-danger' : 'bg-emerald-50 text-emerald-800'}`}>
                <p>{thongBao.text}</p>
                {thongBao.status === 401 && (
                  <button type="button" className={`${nutPhu} mt-2`} onClick={() => location.reload()}>Đăng nhập lại</button>
                )}
              </div>
            )}
            {cacDong.length ? (
              <ul aria-label="Món trong phiếu">
                {cacDong.map(({ muc, soLuong }) => (
                  <DongDon key={muc.ma} muc={muc} soLuong={soLuong} khoa={!!phieu} dangXuLy={!!dangXuLy}
                    coTheThem={sanSang && !dangXuLy && !!mucTheoMa[muc.ma] && soLuongCoTheThem(muc, tonConLai) > 0}
                    onDoi={buoc => doiSoLuong(muc, buoc)} />
                ))}
              </ul>
            ) : !thongBao && (
              <div className="py-10 text-center">
                <p className="text-sm font-semibold">Chưa có món trong đơn</p>
                <p className="mt-1 text-sm text-muted">Bấm Thêm ở danh mục để bắt đầu.</p>
              </div>
            )}
          </div>
          <footer className="shrink-0 border-t border-line bg-white px-4 py-4 sm:px-5">
            <p className="mb-3 text-[13px] text-muted">{cacDong.length} dòng món</p>
            {thieuHang && <p role="status" className="mb-3 text-sm text-danger">Một số món đã hết tồn hoặc ngừng bán. Kiểm tra lại số lượng trong đơn.</p>}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div>
                <p className="text-sm font-medium">Tạm tính</p>
                <output aria-label="Tạm tính" className="mt-1 block whitespace-nowrap text-2xl font-bold tabular-nums">{tien.format(tongTien)}</output>
              </div>
              {phieu ? (
                <button type="button" className={nutHuy} disabled={!!dangXuLy} onClick={() => hopThoai.current.showModal()}>{dangXuLy === 'huy' ? 'Đang hủy…' : 'Hủy phiếu'}</button>
              ) : (
                <button type="button" className={nutChinh} disabled={!coTheLap} onClick={lapPhieu}>{dangXuLy === 'lap' ? 'Đang lập…' : 'Lập phiếu'}</button>
              )}
            </div>
          </footer>
        </Card>
      </div>

      <dialog ref={hopThoai} aria-labelledby="huy-phieu-tieu-de" aria-describedby="huy-phieu-mo-ta"
        className="w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-white p-6 text-ink shadow-lg backdrop:bg-ink/40">
        <h2 id="huy-phieu-tieu-de" className="text-xl font-bold">Hủy phiếu #{phieu?.maDonHang}</h2>
        <p id="huy-phieu-mo-ta" className="mt-2 text-sm leading-6 text-muted">Số lượng đã trừ sẽ được trả lại vào kho.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus className={nutPhu} onClick={() => hopThoai.current.close()}>Giữ phiếu</button>
          <button type="button" className={`${nut} bg-danger text-white hover:bg-danger/90`} onClick={huyPhieu}>Xác nhận hủy</button>
        </div>
      </dialog>
    </>
  );
}

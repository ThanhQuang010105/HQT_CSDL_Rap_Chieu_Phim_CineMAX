import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import SideDrawer from '../../components/ui/SideDrawer';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Poster } from '../quan-tri/phim/PhimMedia';
import '../quan-tri/phim/danhMucPhim.css';
import Timeline from './lich-chieu/Timeline';
import { docDuLieuLapLich, docLichChieuNgay, doiTrangThaiSuatNhap, taoSuatChieu } from '../../api/lichChieu';
import Card from '../../components/Card';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import ChonPhim from './lich-chieu/ChonPhim';
import SuCoSuatChieu from './lich-chieu/SuCoSuatChieu';
import {
  gioCua, gioTrongKeTiep, locBangGia, locSuat, ngoaiGioMoCua, sangGio, timSuatTrung, tinhKhoangSuat,
} from './lich-chieu/tinhLich';
import { dinhDangSo, kieuNutChinh, kieuNutPhu, kieuOQuanLy } from './kho/giaoDienKho';

const homNayVietNam = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
// "YYYY-MM-DDTHH:mm" theo giờ Việt Nam.
const bayGioVietNam = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}).format(new Date()).replace(' ', 'T');
const thamSoUrl = () => new URLSearchParams(location.hash.split('?')[1]);
const ngayBanDau = () => {
  const ngay = thamSoUrl().get('ngay');
  return /^\d{4}-\d{2}-\d{2}$/.test(ngay ?? '') && Number.isFinite(Date.parse(ngay)) ? ngay : homNayVietNam();
};
const dichNgay = (ngay, delta) => new Date(Date.parse(ngay) + delta * 86400000).toISOString().slice(0, 10);
const ngayGioHienThi = giaTri => giaTri ? `${giaTri.slice(0, 10).split('-').reverse().join('/')} · ${gioCua(giaTri)}` : null;
const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
const kieuOChiDoc = kieuO + ' cursor-not-allowed !bg-canvas text-muted';

const cacTab = [
  ['lap-lich', 'Lập lịch', 'Lập lịch chiếu'],
  ['su-co', 'Sự cố suất chiếu', 'Xử lý sự cố suất chiếu'],
];

// Quản lý thao tác tại cụm rạp được phân công nên danh sách có một lựa chọn.
function ChonCumRap({ tenCumRap }) {
  return (
    <label className="block">
      <span className={kieuNhan}>Cụm rạp</span>
      <input className={kieuOChiDoc} readOnly value={tenCumRap ?? 'Chưa có cụm rạp'} />
    </label>
  );
}

export default function LichChieu({ user }) {
  const [tab, setTab] = useState('lap-lich');
  const [suatCanXuLy, setSuatCanXuLy] = useState(null); // mở tab sự cố tại suất này
  const [locPhong, setLocPhong] = useState('');
  const [timPhim, setTimPhim] = useState('');
  const [locPhim, setLocPhim] = useState(() => thamSoUrl().get('tao') ? '' : thamSoUrl().get('phim') ?? '');
  const [locTrangThai, setLocTrangThai] = useState('');
  const [timeline, setTimeline] = useState(true);
  const [tao, setTao] = useState(() => thamSoUrl().get('tao') === '1');
  const [chiTiet, setChiTiet] = useState(null);
  const [xacNhan, setXacNhan] = useState(null);
  const [suatMoi, setSuatMoi] = useState(null);
  const [lanTaiDuLieu, setLanTaiDuLieu] = useState(0);
  const [ghiChuGio, setGhiChuGio] = useState('');
  const [duLieu, setDuLieu] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [ngay, setNgay] = useState(ngayBanDau);
  const [lich, setLich] = useState({ ngay: null, cacSuat: [], loi: '' });
  const [lanTai, setLanTai] = useState(0);
  const [maPhim, setMaPhim] = useState(() => thamSoUrl().get('tao') ? thamSoUrl().get('phim') ?? '' : '');
  const [maPhong, setMaPhong] = useState('');
  const [maGia, setMaGia] = useState('');
  const [gio, setGio] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [thongBao, setThongBao] = useState('');
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docDuLieuLapLich(ngay, huy.signal)
      .then(result => { setDuLieu({ ...result, ngay }); setLoiTai(''); })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTaiDuLieu, ngay]);

  useEffect(() => {
    if (!ngay) return undefined;
    const huy = new AbortController();
    docLichChieuNgay(ngay, huy.signal)
      .then(cacSuat => setLich({ ngay, cacSuat, loi: '' }))
      .catch(loi => { if (!huy.signal.aborted) setLich({ ngay, cacSuat: [], loi: loi.message }); });
    return () => huy.abort();
  }, [ngay, lanTai]);

  const dangTaiLich = lich.ngay !== ngay;
  const cacSuat = dangTaiLich ? [] : lich.cacSuat;
  const phimHopLe = (duLieu?.ngay === ngay ? duLieu.phim : []).filter(item => item.batDau <= ngay && (!item.ketThuc || item.ketThuc >= ngay));
  const phim = phimHopLe.find(item => String(item.maPhim) === maPhim);
  const phong = duLieu?.phong.find(item => String(item.maPhong) === maPhong);
  const cacGia = phong && ngay ? locBangGia(duLieu.bangGia, phong.loaiPhong, ngay, gio, duLieu.thamSo) : [];
  const giaChon = cacGia.find(gia => String(gia.maGia) === maGia) ?? cacGia[0];
  const khoang = tinhKhoangSuat(gio, phim?.thoiLuong, duLieu?.thamSo);
  const suatTrung = phong && timSuatTrung(cacSuat, phong.maPhong, khoang, ngay);
  const loiGio = ngoaiGioMoCua(khoang, duLieu?.thamSo)
    ? `Rạp chỉ nhận suất bắt đầu từ ${sangGio(duLieu.thamSo.gioMoCua)} đến trước ${duLieu.thamSo.gioDongCua >= 1440 ? '24:00' : sangGio(duLieu.thamSo.gioDongCua)}.`
    : suatTrung
      ? `Trùng giờ với suất ${gioCua(suatTrung.thoiGianBatDau)}–${gioCua(suatTrung.thoiGianKetThuc)} của ${phong.tenPhong}.`
      : '';
  const duThongTin = phim && phong && giaChon && khoang;
  const coTheTao = duThongTin && !loiGio && !dangTaiLich && !dangLuu && phong.trangThai !== 'Bảo trì';
  const suatHienThi = locSuat(cacSuat, { tuKhoa: timPhim, maPhong: locPhong }).filter(suat =>
    (!locTrangThai || suat.trangThai === locTrangThai) && (!locPhim || String(suat.maPhim) === locPhim));
  const bayGio = bayGioVietNam();

  function dienGioTrong() {
    const phut = gioTrongKeTiep(cacSuat, phong.maPhong, ngay, duLieu.thamSo, bayGio, phim?.thoiLuong);
    if (phut === null) {
      setGhiChuGio(`${phong.tenPhong} không còn giờ trống${phim ? ' đủ cho phim này' : ''} trước giờ đóng cửa ngày đã chọn.`);
      return;
    }
    setGio(sangGio(phut));
    setGhiChuGio('');
  }

  function lamMoi() {
    setMaPhim('');
    setMaPhong('');
    setMaGia('');
    setGio('');
    setLoiLuu('');
    setGhiChuGio('');
  }

  function moTao(phongMoi = '', gioMoi = '') {
    lamMoi();
    setMaPhong(String(phongMoi));
    setGio(gioMoi);
    setTao(true);
  }

  function taiLai() {
    setLanTai(lan => lan + 1);
    setLanTaiDuLieu(lan => lan + 1);
  }

  async function doiTrangThai() {
    if (dangLuu || !chiTiet) return;
    setDangLuu(true);
    setLoiLuu('');
    try {
      await doiTrangThaiSuatNhap(chiTiet.maSuatChieu, xacNhan === 'mo');
      setThongBao(xacNhan === 'mo' ? 'Đã mở bán suất chiếu.' : 'Đã hủy suất chưa mở bán.');
      setXacNhan(null);
      setChiTiet(null);
      taiLai();
    } catch (loi) {
      setLoiLuu(loi.message);
    } finally {
      setDangLuu(false);
    }
  }

  async function luu(event) {
    event.preventDefault();
    if (!coTheTao) return;
    setDangLuu(true);
    setLoiLuu('');
    try {
      const ketQua = await taoSuatChieu({
        maPhim: phim.maPhim,
        maPhong: phong.maPhong,
        maGia: giaChon.maGia,
        thoiGianBatDau: `${ngay}T${gio}:00`,
      });
      setThongBao(`Đã tạo suất ${gio} phim ${phim.tenPhim} tại ${phong.tenPhong}.`);
      setSuatMoi(ketQua.maSuatChieu);
      setLocPhim(''); setLocTrangThai(''); setLocPhong(''); setTimPhim('');
      setTao(false);
    } catch (loi) {
      setLoiLuu(loi.message);
    } finally {
      setDangLuu(false);
      setLanTai(lan => lan + 1);
    }
  }

  // Quay lại tab lập lịch thì tải lại lịch: suất có thể vừa bị hủy hoặc đổi phòng.
  const veLapLich = () => { setLanTai(lan => lan + 1); setSuatCanXuLy(null); setTab('lap-lich'); };
  const moXuLy = maSuatChieu => { setSuatCanXuLy(maSuatChieu); setTab('su-co'); };

  const [, , tieuDe] = cacTab.find(([ma]) => ma === tab);

  const dauTrang = (
    <div className="mb-4">
      <h2 className="text-2xl font-bold tracking-tight">{tieuDe}</h2>
      <div role="group" aria-label="Chức năng lịch chiếu" className="mt-4 flex items-center gap-2.5">
        {cacTab.map(([ma, nhan]) => (
          <button key={ma} type="button" aria-pressed={tab === ma} onClick={() => ma === 'lap-lich' ? veLapLich() : setTab(ma)}
            className={tab === ma ? kieuNutChinh : kieuNutPhu}>{nhan}</button>
        ))}
      </div>
    </div>
  );

  if (tab === 'su-co') return <>{dauTrang}<SuCoSuatChieu homNay={homNayVietNam()} maSuatBanDau={suatCanXuLy} onQuayLai={veLapLich} /></>;
  if (loiTai) return <>{dauTrang}<InlineError>{loiTai} <button onClick={taiLai}>Thử lại</button></InlineError></>;
  if (!duLieu) return <>{dauTrang}<Card><p role="status" className="text-muted">Đang tải dữ liệu lập lịch…</p></Card></>;

  return (
    <>
    {dauTrang}
    <div className="min-w-0 space-y-3">
      {tao && <SideDrawer title="Tạo suất chiếu" wide busy={dangLuu} onDismiss={() => setTao(false)}>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={luu}>
          <div className="min-h-0 flex-1 space-y-4 overflow-auto p-6">
          <ChonPhim cacPhim={phimHopLe} cacSuat={cacSuat} maPhim={maPhim} onChon={ma => { setMaPhim(ma); setGhiChuGio(''); }}
            kieuNhan={kieuNhan} kieuO={kieuO} />

          {duLieu.ngay !== ngay && <p role="status" className="text-sm text-muted">Đang kiểm tra kỳ khai thác…</p>}
          {duLieu.ngay === ngay && !phimHopLe.length && <p className="text-sm text-muted">Không có phim đủ điều kiện khai thác trong ngày đã chọn. <a className="underline" href="#quan-ly/phim">Mở Phim tại rạp</a></p>}
          {duLieu.ngay === ngay && maPhim && !phim && <InlineError>Phim chưa đủ điều kiện lập lịch cho ngày này. Chọn ngày hoặc phim khác.</InlineError>}
          <div className="grid grid-cols-2 gap-3">
          <ChonCumRap tenCumRap={user.tenCumRap} />
          <label className="block">
            <span className={kieuNhan}>Phòng chiếu</span>
            <select required aria-label="Phòng chiếu" className={kieuO} value={maPhong} onChange={event => { setMaPhong(event.target.value); setMaGia(''); setGhiChuGio(''); }}>
              <option value="">Chọn phòng</option>
              {duLieu.phong.map(item => (
                <option key={item.maPhong} value={item.maPhong} disabled={item.trangThai === 'Bảo trì'}>
                  {item.tenPhong} · {item.loaiPhong}{item.trangThai === 'Bảo trì' ? ' (đang bảo trì)' : ''}
                </option>
              ))}
            </select>
          </label>
          </div>

          <div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={kieuNhan}>Ngày chiếu</span>
                <input type="date" required min={homNayVietNam()} className={kieuO} value={ngay} onChange={event => { if (event.target.value) setNgay(event.target.value); setGhiChuGio(''); }} />
              </label>
              <label className="block">
                <span className={kieuNhan}>Giờ bắt đầu</span>
                <input type="time" required aria-invalid={Boolean(loiGio)} aria-describedby="thong-bao-gio"
                  className={kieuO + (loiGio ? ' !border-danger' : '')} value={gio} onChange={event => { setGio(event.target.value); setGhiChuGio(''); }} />
              </label>
            </div>
            <div className="mt-1.5 flex flex-wrap items-start justify-between gap-2">
              <p id="thong-bao-gio" role="status" className={'text-xs font-medium ' + (loiGio || ghiChuGio ? 'text-danger' : 'text-emerald-700')}>
                {loiGio || ghiChuGio || (phong && khoang && !dangTaiLich ? `Không trùng giờ với suất khác trong ${phong.tenPhong}.` : '')}
              </p>
              <button type="button" onClick={dienGioTrong} disabled={!phong || dangTaiLich}
                title={phong ? 'Điền giờ sớm nhất còn trống trong phòng' : 'Chọn phòng trước'}
                className="ml-auto whitespace-nowrap text-xs font-semibold text-brand hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline">
                Giờ trống kế tiếp
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="khung-gia" className={kieuNhan}>Khung giá</label>
            <select id="khung-gia" aria-describedby="ghi-chu-gia" required className={kieuO} value={giaChon?.maGia ?? ''} onChange={event => setMaGia(event.target.value)} disabled={!cacGia.length}>
              {!cacGia.length && <option value="">{!phong || !gio ? 'Chọn phòng và giờ bắt đầu trước' : 'Chưa có khung giá phù hợp'}</option>}
              {cacGia.map(gia => (
                <option key={gia.maGia} value={gia.maGia}>
                  {gia.loaiPhong} · {gia.khungGio} · {gia.loaiNgay} · {dinhDangSo.format(gia.giaVe)}đ
                </option>
              ))}
            </select>
            <p id="ghi-chu-gia" className="mt-1.5 text-xs text-muted">Chỉ hiển thị khung giá đúng loại phòng, giờ và ngày chiếu.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={kieuNhan}>Giờ kết thúc dự kiến</span>
              <input readOnly className={kieuOChiDoc} value={khoang ? sangGio(khoang.ketThuc) : '—'} />
            </label>
            <label className="block">
              <span className={kieuNhan}>Hạn đóng đăng ký</span>
              <input readOnly className={kieuOChiDoc} value={khoang ? sangGio(khoang.hanDongDangKy) : '—'} />
            </label>
          </div>

          {loiLuu && <InlineError>{loiLuu}</InlineError>}

          <p className="text-xs text-muted">Suất mới ở trạng thái Chưa mở bán. Bạn có thể mở bán trong chi tiết suất.</p>
          </div>
          <div className="flex shrink-0 justify-end gap-3 border-t border-line p-4">
            <button type="button" onClick={() => setTao(false)} disabled={dangLuu} className={kieuNutPhu}>Hủy</button>
            <button type="submit" disabled={!coTheTao} className={kieuNutChinh}>
              {dangLuu ? 'Đang tạo…' : 'Tạo suất chiếu'}
            </button>
          </div>
        </form>
      </SideDrawer>}

      <Card className="min-w-0 !p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Lịch chiếu trong ngày · {ngay.split('-').reverse().join('/')}</h3>
          <button className={kieuNutChinh} disabled={ngay < homNayVietNam()} onClick={() => moTao()}><Plus size={17} /> Tạo suất chiếu</button>
        </div>
        {duLieu.phong.some(room => room.trangThai === 'Bảo trì') && <p role="note" className="mb-4 rounded-lg border border-warning/20 bg-warning/10 px-3 py-2 text-sm text-ink">
          Phòng đang bảo trì chưa thể xếp lịch. Phòng mới cần được kỹ thuật kiểm tra và chuyển sang Sẵn sàng; sau đó nhấn Làm mới lịch để cập nhật.
        </p>}
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <button className={kieuNutPhu} aria-label="Ngày trước" onClick={() => setNgay(dichNgay(ngay, -1))}><ChevronLeft size={17} /></button>
          <label className="block w-44">
            <span className={kieuNhan}>Ngày</span>
            <div className="relative">
              <input type="date" lang="vi" className={kieuO + ' !text-transparent focus:!text-ink'} value={ngay}
                onChange={event => { if (event.target.value) setNgay(event.target.value); }} />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink [div:focus-within>&]:invisible">
                {ngay.split('-').reverse().join('/')}
              </span>
            </div>
          </label>
          <button className={kieuNutPhu} aria-label="Ngày tiếp theo" onClick={() => setNgay(dichNgay(ngay, 1))}><ChevronRight size={17} /></button>
          <button className={kieuNutPhu} onClick={() => setNgay(homNayVietNam())}>Hôm nay</button>
          <label className="block w-40">
            <span className={kieuNhan}>Phòng</span>
            <select className={kieuO} value={locPhong} onChange={event => setLocPhong(event.target.value)}>
              <option value="">Tất cả phòng</option>
              {duLieu.phong.map(item => <option key={item.maPhong} value={item.maPhong}>{item.tenPhong}</option>)}
            </select>
          </label>
          <label className="block min-w-40 flex-1">
            <span className={kieuNhan}>Tìm phim</span>
            <input type="search" className={kieuO} value={timPhim} placeholder="Tên phim"
              onChange={event => setTimPhim(event.target.value)} />
          </label>
          <select className={kieuOQuanLy} aria-label="Trạng thái suất" value={locTrangThai} onChange={e => setLocTrangThai(e.target.value)}>
            <option value="">Mọi trạng thái</option>{['Mở bán', 'Chưa mở bán', 'Đã hủy'].map(s => <option key={s}>{s}</option>)}
          </select>
          <button className={timeline ? kieuNutChinh : kieuNutPhu} aria-pressed={timeline} onClick={() => setTimeline(true)}>Timeline</button>
          <button className={!timeline ? kieuNutChinh : kieuNutPhu} aria-pressed={!timeline} onClick={() => setTimeline(false)}>Bảng</button>
          <button className={kieuNutPhu} aria-label="Làm mới lịch" onClick={taiLai}><RefreshCw size={16} /></button>
          {locPhim && <button className={kieuNutPhu} onClick={() => setLocPhim('')}>Bỏ lọc phim PH{locPhim}</button>}
        </div>

        {timeline && <p className="mb-2 text-xs text-muted">Khung suất bao gồm thời gian chiếu và thời gian dọn phòng.</p>}
        {!dangTaiLich && lich.loi ? <InlineError>{lich.loi}</InlineError> : timeline ? <>
          {dangTaiLich && <p role="status" className="mb-2 text-sm text-muted">Đang tải lịch…</p>}
          {!dangTaiLich && !suatHienThi.length && <p className="mb-2 text-sm text-muted">{cacSuat.length ? 'Không có suất nào khớp bộ lọc.' : 'Ngày này chưa có suất chiếu.'}</p>}
          <Timeline ngay={ngay} phong={duLieu.phong.filter(item => !locPhong || String(item.maPhong) === locPhong)}
            suat={suatHienThi} toanBoSuat={cacSuat} thamSo={duLieu.thamSo} moi={suatMoi} homNay={homNayVietNam()}
            bayGio={bayGioVietNam} onCreate={moTao} onDetail={item => { setLoiLuu(''); setChiTiet(item); }} />
        </> : (
          <div className="max-h-[calc(100dvh-17rem)] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
                  {['Phòng', 'Phim', 'Giờ chiếu', 'Khung giá', 'Trạng thái', ''].map(cot => <th key={cot} scope="col" className="px-3 py-2.5">{cot}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {suatHienThi.map(suat => {
                  const daHuy = suat.trangThai === 'Đã hủy';
                  const conXuLy = suat.trangThai === 'Mở bán' && suat.thoiGianKetThuc.slice(0, 16) > bayGio;
                  const biTrung = suat.maSuatChieu === suatTrung?.maSuatChieu;
                  return (
                    <tr key={suat.maSuatChieu} className={biTrung ? 'bg-danger-soft' : suat.maSuatChieu === suatMoi ? 'bg-canvas' : daHuy ? 'text-muted' : ''}>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold">{suat.tenPhong}</td>
                      <td className="min-w-36 px-3 py-3"><button className="text-left hover:underline" onClick={() => { setLoiLuu(''); setChiTiet(suat); }}>{suat.tenPhim}</button></td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{gioCua(suat.thoiGianBatDau)}–{gioCua(suat.thoiGianKetThuc)}</td>
                      <td className="whitespace-nowrap px-3 py-3" title={suat.loaiPhong}>{suat.khungGio}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={'rounded px-2 py-0.5 text-xs font-medium ' + (daHuy ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-800')}>
                          {suat.trangThai}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {conXuLy && (
                          <button type="button" onClick={() => moXuLy(suat.maSuatChieu)}
                            aria-label={`Xử lý sự cố suất ${gioCua(suat.thoiGianBatDau)} ${suat.tenPhim} tại ${suat.tenPhong}`}
                            className="text-xs font-semibold text-brand hover:underline">Xử lý</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!suatHienThi.length && (
              <p role="status" className="px-3 py-6 text-center text-sm text-muted">
                {dangTaiLich ? 'Đang tải…' : cacSuat.length ? 'Không có suất nào khớp bộ lọc.' : 'Ngày này chưa có suất chiếu.'}
              </p>
            )}
          </div>
        )}
      </Card>

      {chiTiet && <SideDrawer title="Chi tiết suất chiếu" subtitle={`SC${chiTiet.maSuatChieu}`} onDismiss={() => setChiTiet(null)} busy={dangLuu}>
        <div className="min-h-0 flex-1 space-y-4 overflow-auto p-6">
          <div className="flex gap-4"><Poster objectKey={chiTiet.objectKey} className="w-20 shrink-0 rounded-lg" />
            <div><h3 className="font-semibold">{chiTiet.tenPhim}</h3><p className="mt-1 text-sm text-muted">{chiTiet.trangThai}</p></div>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['Phòng', chiTiet.tenPhong], ['Định dạng', chiTiet.loaiPhong],
              ['Bắt đầu', ngayGioHienThi(chiTiet.thoiGianBatDau)],
              ['Kết thúc', ngayGioHienThi(chiTiet.thoiGianKetThuc)],
              ['Khung giá', chiTiet.khungGio + (chiTiet.giaVe != null ? ' · ' + dinhDangSo.format(chiTiet.giaVe) + ' đ' : '')],
              ['Hạn đăng ký', ngayGioHienThi(chiTiet.hanDangKy)],
            ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line p-4">
          {chiTiet.trangThai === 'Chưa mở bán' && <>
            <button className={kieuNutPhu} onClick={() => { setLoiLuu(''); setXacNhan('huy'); }}>Hủy suất</button>
            <button className={kieuNutChinh} disabled={chiTiet.hanDangKy?.slice(0, 16) <= bayGio} onClick={() => { setLoiLuu(''); setXacNhan('mo'); }}>Mở bán</button>
          </>}
          {chiTiet.trangThai === 'Mở bán' && chiTiet.thoiGianKetThuc.slice(0, 16) > bayGio &&
            <button className={kieuNutPhu} onClick={() => { setChiTiet(null); moXuLy(chiTiet.maSuatChieu); }}>Xử lý sự cố</button>}
        </footer>
      </SideDrawer>}
      {xacNhan && <ConfirmDialog open title={xacNhan === 'mo' ? 'Mở bán suất chiếu' : 'Hủy suất chưa mở bán'} description={chiTiet.tenPhim}
        confirmLabel={xacNhan === 'mo' ? 'Mở bán' : 'Hủy suất'} busy={dangLuu} tone={xacNhan === 'huy' ? 'danger' : undefined}
        onDismiss={() => setXacNhan(null)} onConfirm={doiTrangThai}>{loiLuu && <InlineError>{loiLuu}</InlineError>}</ConfirmDialog>}
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
    </>
  );
}

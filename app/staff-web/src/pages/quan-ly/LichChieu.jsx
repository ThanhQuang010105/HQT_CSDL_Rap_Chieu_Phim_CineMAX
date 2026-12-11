import React, { useCallback, useEffect, useState } from 'react';
import { docDuLieuLapLich, docLichChieuNgay, taoSuatChieu } from '../../api/lichChieu';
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
const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
const kieuOChiDoc = kieuO + ' cursor-not-allowed !bg-canvas text-muted';

const cacTab = [
  ['lap-lich', 'Lập lịch', 'Lập lịch chiếu'],
  ['su-co', 'Sự cố suất chiếu', 'Xử lý sự cố suất chiếu'],
];

// Quản lý chỉ thao tác tại cụm rạp của ca trực nên danh sách có một lựa chọn.
function ChonCumRap({ tenCumRap }) {
  return (
    <label className="block">
      <span className={kieuNhan}>Cụm rạp</span>
      <select className={kieuO} defaultValue={tenCumRap ?? ''}>
        <option value={tenCumRap ?? ''}>{tenCumRap ?? 'Chưa có cụm rạp'}</option>
      </select>
    </label>
  );
}

export default function LichChieu({ user }) {
  const [tab, setTab] = useState('lap-lich');
  const [suatCanXuLy, setSuatCanXuLy] = useState(null); // mở tab sự cố tại suất này
  const [locPhong, setLocPhong] = useState('');
  const [timPhim, setTimPhim] = useState('');
  const [ghiChuGio, setGhiChuGio] = useState('');
  const [duLieu, setDuLieu] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [ngay, setNgay] = useState(homNayVietNam);
  const [lich, setLich] = useState({ ngay: null, cacSuat: [], loi: '' });
  const [lanTai, setLanTai] = useState(0);
  const [maPhim, setMaPhim] = useState('');
  const [maPhong, setMaPhong] = useState('');
  const [maGia, setMaGia] = useState('');
  const [gio, setGio] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [thongBao, setThongBao] = useState('');
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docDuLieuLapLich(huy.signal)
      .then(setDuLieu)
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, []);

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
  const phim = duLieu?.phim.find(item => String(item.maPhim) === maPhim);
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
  const suatHienThi = locSuat(cacSuat, { tuKhoa: timPhim, maPhong: locPhong });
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

  async function luu(event) {
    event.preventDefault();
    if (!coTheTao) return;
    setDangLuu(true);
    setLoiLuu('');
    try {
      await taoSuatChieu({
        maPhim: phim.maPhim,
        maPhong: phong.maPhong,
        maGia: giaChon.maGia,
        thoiGianBatDau: `${ngay}T${gio}:00`,
      });
      setThongBao(`Đã tạo suất ${gio} phim ${phim.tenPhim} tại ${phong.tenPhong}.`);
      setGio('');
      setMaGia('');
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

  const [, tenTab, tieuDe] = cacTab.find(([ma]) => ma === tab);

  const dauTrang = (
    <div className="mb-5">
      <nav aria-label="Breadcrumb" className="mb-1.5 text-xs">
        <a href="#quan-ly/lich-chieu" className="font-medium text-brand hover:underline">Quản lý</a>
        <span aria-hidden="true" className="mx-1 text-muted">/</span>
        <span className="text-muted">Lịch chiếu</span>
        <span aria-hidden="true" className="mx-1 text-muted">/</span>
        <span aria-current="page" className="text-muted">{tenTab}</span>
      </nav>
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
  if (loiTai) return <>{dauTrang}<InlineError>{loiTai}</InlineError></>;
  if (!duLieu) return <>{dauTrang}<Card><p role="status" className="text-muted">Đang tải dữ liệu lập lịch…</p></Card></>;

  return (
    <>
    {dauTrang}
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <Card className="min-w-0 lg:col-span-5 !p-5">
        <h3 className="mb-4 text-base font-bold">Tạo suất chiếu</h3>
        <form className="space-y-4" onSubmit={luu}>
          <ChonPhim cacPhim={duLieu.phim} cacSuat={cacSuat} maPhim={maPhim} onChon={ma => { setMaPhim(ma); setGhiChuGio(''); }}
            kieuNhan={kieuNhan} kieuO={kieuO} />

          <div className="grid grid-cols-2 gap-3">
          <ChonCumRap tenCumRap={user.tenCumRap} />
          <label className="block">
            <span className={kieuNhan}>Phòng chiếu</span>
            <select required className={kieuO} value={maPhong} onChange={event => { setMaPhong(event.target.value); setMaGia(''); setGhiChuGio(''); }}>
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
                <input type="date" required min={homNayVietNam()} className={kieuO} value={ngay} onChange={event => { setNgay(event.target.value); setGhiChuGio(''); }} />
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

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={!coTheTao} className={kieuNutChinh + ' flex-1'}>
              {dangLuu ? 'Đang tạo…' : 'Tạo suất chiếu'}
            </button>
            <button type="button" onClick={lamMoi} disabled={dangLuu} className={kieuNutPhu}>Làm mới</button>
          </div>
        </form>
      </Card>

      <Card className="min-w-0 lg:col-span-7 !p-5">
        <h3 className="mb-4 text-base font-bold">Lịch chiếu trong ngày</h3>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="block w-44">
            <span className={kieuNhan}>Ngày</span>
            <input type="date" className={kieuO} value={ngay} onChange={event => setNgay(event.target.value)} />
          </label>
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
        </div>

        {!dangTaiLich && lich.loi ? <InlineError>{lich.loi}</InlineError> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
                  {['Phòng', 'Phim', 'Giờ chiếu', 'Khung giá', 'Trạng thái', ''].map(cot => <th key={cot} scope="col" className="px-3 py-2.5">{cot}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {suatHienThi.map(suat => {
                  const daHuy = suat.trangThai !== 'Mở bán';
                  const conXuLy = !daHuy && suat.thoiGianKetThuc.slice(0, 16) > bayGio;
                  const biTrung = suat.maSuatChieu === suatTrung?.maSuatChieu;
                  return (
                    <tr key={suat.maSuatChieu} className={biTrung ? 'bg-danger-soft' : daHuy ? 'text-muted' : ''}>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold">{suat.tenPhong}</td>
                      <td className="min-w-36 px-3 py-3">{suat.tenPhim}</td>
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

      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
    </>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { docDuLieuLapLich, docLichChieuNgay, taoSuatChieu } from '../../api/lichChieu';
import Card from '../../components/Card';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import SuCoSuatChieu from './lich-chieu/SuCoSuatChieu';
import { gioCua, locBangGia, ngoaiGioMoCua, sangGio, timSuatTrung, tinhKhoangSuat } from './lich-chieu/tinhLich';
import { dinhDangSo, kieuNutChinh, kieuNutPhu, kieuOQuanLy } from './kho/giaoDienKho';

const homNayVietNam = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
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

  function lamMoi() {
    setMaPhim('');
    setMaPhong('');
    setMaGia('');
    setGio('');
    setLoiLuu('');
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
  const veLapLich = () => { setLanTai(lan => lan + 1); setTab('lap-lich'); };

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

  if (tab === 'su-co') return <>{dauTrang}<SuCoSuatChieu homNay={homNayVietNam()} onQuayLai={veLapLich} /></>;
  if (loiTai) return <>{dauTrang}<InlineError>{loiTai}</InlineError></>;
  if (!duLieu) return <>{dauTrang}<Card><p role="status" className="text-muted">Đang tải dữ liệu lập lịch…</p></Card></>;

  return (
    <>
    {dauTrang}
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <Card className="min-w-0 lg:col-span-5 !p-5">
        <h3 className="mb-4 text-base font-bold">Tạo suất chiếu</h3>
        <form className="space-y-4" onSubmit={luu}>
          <label className="block">
            <span className={kieuNhan}>Phim</span>
            <select required className={kieuO} value={maPhim} onChange={event => setMaPhim(event.target.value)}>
              <option value="">Chọn phim</option>
              {duLieu.phim.map(item => <option key={item.maPhim} value={item.maPhim}>{item.tenPhim} · {item.thoiLuong} phút</option>)}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
          <ChonCumRap tenCumRap={user.tenCumRap} />
          <label className="block">
            <span className={kieuNhan}>Phòng chiếu</span>
            <select required className={kieuO} value={maPhong} onChange={event => { setMaPhong(event.target.value); setMaGia(''); }}>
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
                <input type="date" required min={homNayVietNam()} className={kieuO} value={ngay} onChange={event => setNgay(event.target.value)} />
              </label>
              <label className="block">
                <span className={kieuNhan}>Giờ bắt đầu</span>
                <input type="time" required aria-invalid={Boolean(loiGio)} aria-describedby="thong-bao-gio"
                  className={kieuO + (loiGio ? ' !border-danger' : '')} value={gio} onChange={event => setGio(event.target.value)} />
              </label>
            </div>
            <p id="thong-bao-gio" role="status" className={'mt-1.5 text-xs font-medium ' + (loiGio ? 'text-danger' : 'text-emerald-700')}>
              {loiGio || (phong && khoang && !dangTaiLich ? `Không trùng giờ với suất khác trong ${phong.tenPhong}.` : '')}
            </p>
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
          <div className="w-52"><ChonCumRap tenCumRap={user.tenCumRap} /></div>
        </div>

        {!dangTaiLich && lich.loi ? <InlineError>{lich.loi}</InlineError> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
                  {['Phòng', 'Phim', 'Bắt đầu', 'Kết thúc', 'Loại giá', 'Trạng thái'].map(cot => <th key={cot} scope="col" className="px-3 py-2.5">{cot}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {cacSuat.map(suat => {
                  const daHuy = suat.trangThai !== 'Mở bán';
                  const biTrung = suat.maSuatChieu === suatTrung?.maSuatChieu;
                  return (
                    <tr key={suat.maSuatChieu} className={biTrung ? 'bg-danger-soft' : daHuy ? 'text-muted' : ''}>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold">{suat.tenPhong}</td>
                      <td className="px-3 py-3">{suat.tenPhim}</td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{gioCua(suat.thoiGianBatDau)}</td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{gioCua(suat.thoiGianKetThuc)}</td>
                      <td className="whitespace-nowrap px-3 py-3">{suat.loaiPhong} · {suat.khungGio}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={'rounded px-2 py-0.5 text-xs font-medium ' + (daHuy ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-800')}>
                          {suat.trangThai}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!cacSuat.length && <p role="status" className="px-3 py-6 text-center text-sm text-muted">{dangTaiLich ? 'Đang tải…' : 'Ngày này chưa có suất chiếu.'}</p>}
          </div>
        )}
      </Card>

      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
    </>
  );
}

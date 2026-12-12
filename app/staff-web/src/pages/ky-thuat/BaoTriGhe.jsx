import React, { useCallback, useEffect, useState } from 'react';
import { baoHongGhe, capNhatMoTaGhe, docBaoTriGhe, docChiTietGhe, hoanTatBaoTriGhe } from '../../api/baoTriGhe';
import Card from '../../components/Card';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import { kieuNutChinh, kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';

const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
// Sọc chéo xám cho ghế đang bảo trì.
const SOC = { backgroundImage: 'repeating-linear-gradient(-45deg, #cbd5e1 0 4px, #e2e8f0 4px 8px)' };
const kieuChip = 'inline-block whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ';
const mauTrangThai = {
  'Đang giữ chỗ': 'bg-amber-100 text-amber-800',
  'Đã bán': 'bg-red-100 text-red-700',
  'Bảo trì': 'bg-slate-200 text-slate-700',
  'Trống': 'bg-emerald-100 text-emerald-800',
};
const kieuNhanVang = kieuChip + mauTrangThai['Đang giữ chỗ'];
const coKhach = trangThai => trangThai === 'Đang giữ chỗ' || trangThai === 'Đã bán';
const tenGhe = ghe => `${ghe.hang}${ghe.cot}`;
const homNay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
// Giờ suất: hôm nay chỉ hiện giờ, ngày khác kèm ngày/tháng.
const gioSuat = chuoi => (chuoi.slice(0, 10) === homNay() ? '' : `${chuoi.slice(8, 10)}/${chuoi.slice(5, 7)} `) + chuoi.slice(11, 16);
const ngayGioNgan = chuoi => (chuoi ? `${chuoi.slice(8, 10)}/${chuoi.slice(5, 7)} ${chuoi.slice(11, 16)}` : '—');

const ChuGiai = ({ kieu, style, children }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden="true" className={'inline-block h-3.5 w-3.5 rounded border ' + kieu} style={style} />
    {children}
  </span>
);

const DauBang = ({ cot }) => (
  <thead>
    <tr className="bg-canvas text-[11px] font-semibold text-muted">
      {cot.map(ten => <th key={ten} scope="col" className="px-3 py-2">{ten}</th>)}
    </tr>
  </thead>
);

const Dong = ({ nhan, children }) => (
  <div className="flex justify-between gap-4 py-2">
    <dt className="shrink-0 text-muted">{nhan}</dt>
    <dd className="text-right font-semibold">{children}</dd>
  </div>
);

function KetQuaBaoHong({ ketQua }) {
  const { ghe, soSuatDaKhoa, ve } = ketQua;
  return (
    <>
      <h3 className="mb-3 text-base font-bold">Kết quả báo hỏng ghế {ghe}</h3>
      <div role="status" className="mb-3 rounded-r-md border-l-4 border-emerald-500 bg-emerald-50 p-3">
        <p className="text-xs font-bold text-emerald-900">Đã khóa ghế {ghe} trên {soSuatDaKhoa} suất chiếu tương lai</p>
        <p className="mt-0.5 text-xs text-emerald-800">Ghế hiển thị trạng thái Bảo trì trên sơ đồ.</p>
      </div>
      {ve.length > 0 ? (
        <>
          <div role="alert" className="mb-4 rounded-r-md border-l-4 border-amber-400 bg-amber-50 p-3">
            <p className="text-xs font-bold text-amber-900">{ve.length} vé cần xử lý riêng</p>
            <p className="mt-0.5 text-xs text-amber-800">
              Ghế {ghe} đang có vé ở {ve.length === 1 ? `suất ${gioSuat(ve[0].thoiGianBatDau)}` : `${ve.length} suất sắp chiếu`}. Báo quản lý để đổi ghế hoặc hoàn tiền.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <DauBang cot={['Mã vé', 'Suất', 'Trạng thái vé']} />
              <tbody className="divide-y divide-line">
                {ve.map(item => (
                  <tr key={`${item.maSuatChieu}-${item.maVe}`}>
                    <td className="px-3 py-2.5 font-bold">{item.maVe ? `#${item.maVe}` : '—'}</td>
                    <td className="px-3 py-2.5">{item.tenPhim} - {gioSuat(item.thoiGianBatDau)}</td>
                    <td className="px-3 py-2.5"><span className={kieuNhanVang}>{item.trangThaiGhe}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="text-xs text-muted">Không có vé nào cần xử lý riêng.</p>
      )}
    </>
  );
}

// Chi tiết ghế đang bảo trì: thông tin phiếu, sửa mô tả, khách bị ảnh hưởng.
function ChiTietGheBaoTri({ chiTiet, loi, dangLuu, onLuuMoTa, onHoanTat }) {
  const [moTa, setMoTa] = useState(chiTiet?.ghe.moTa ?? '');
  const [loiMoTa, setLoiMoTa] = useState('');
  if (loi) return <InlineError>{loi}</InlineError>;
  if (!chiTiet) return <p role="status" className="text-sm text-muted">Đang tải thông tin ghế…</p>;
  const { ghe, suat } = chiTiet;
  const ten = tenGhe(ghe);
  const suatCoKhach = suat.filter(item => coKhach(item.trangThaiGhe));
  const soSuatKhoa = suat.filter(item => item.trangThaiGhe === 'Bảo trì').length;
  const moTaMoi = moTa.trim();

  function luuMoTa(event) {
    event.preventDefault();
    if (!moTaMoi) {
      setLoiMoTa('Nhập mô tả hư hỏng.');
      return;
    }
    setLoiMoTa('');
    onLuuMoTa(ghe.maGhe, ten, moTaMoi);
  }

  return (
    <>
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="text-base font-bold">Ghế {ten} · {ghe.tenPhong}</h3>
        <span className={kieuChip + mauTrangThai['Bảo trì']}>Đang bảo trì</span>
      </div>
      <dl className="mb-3 divide-y divide-line text-sm">
        <Dong nhan="Phòng">{ghe.tenPhong} · {ghe.loaiPhong}</Dong>
        <Dong nhan="Loại ghế">{ghe.loaiGhe}</Dong>
        <Dong nhan="Báo hỏng lúc">{ngayGioNgan(ghe.thoiGianBaoHong)}</Dong>
        <Dong nhan="Người báo">{ghe.nguoiBaoHong ?? '—'}</Dong>
      </dl>

      <form onSubmit={luuMoTa} className="mb-4 space-y-2">
        <label className="block">
          <span className={kieuNhan}>Mô tả hư hỏng</span>
          <textarea rows={3} maxLength={300} className={kieuO + ' py-2'} value={moTa}
            placeholder={ghe.moTa ? undefined : 'Ghế chưa có phiếu. Ghi mô tả để tạo phiếu bảo trì.'}
            onChange={event => setMoTa(event.target.value)} />
        </label>
        {loiMoTa && <InlineError>{loiMoTa}</InlineError>}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted">{moTa.length}/300 · Sửa mô tả không mở lại ghế.</span>
          <button type="submit" disabled={dangLuu || moTaMoi === (ghe.moTa ?? '')}
            className="rounded-md border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand disabled:cursor-not-allowed disabled:opacity-50">
            Lưu mô tả
          </button>
        </div>
      </form>

      <p className="mb-3 text-xs text-muted">
        Đã khóa trên <span className="font-bold text-ink">{soSuatKhoa}</span> suất sắp chiếu tại {ghe.tenPhong}.
      </p>

      {suatCoKhach.length > 0 ? (
        <>
          <div role="alert" className="mb-3 rounded-r-md border-l-4 border-amber-400 bg-amber-50 p-3">
            <p className="text-xs font-bold text-amber-900">{suatCoKhach.length} suất có khách đang giữ hoặc đã mua ghế {ten}</p>
            <p className="mt-0.5 text-xs text-amber-800">Báo quản lý để đổi ghế hoặc hoàn tiền trước giờ chiếu.</p>
          </div>
          <div className="mb-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <DauBang cot={['Suất', 'Phim', 'Trạng thái', 'Mã vé']} />
              <tbody className="divide-y divide-line">
                {suatCoKhach.map(item => (
                  <tr key={item.maSuatChieu}>
                    <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">{gioSuat(item.thoiGianBatDau)}</td>
                    <td className="px-3 py-2">{item.tenPhim}</td>
                    <td className="px-3 py-2"><span className={kieuChip + mauTrangThai[item.trangThaiGhe]}>{item.trangThaiGhe}</span></td>
                    <td className="px-3 py-2 font-bold">{item.maVe ? `#${item.maVe}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div role="status" className="mb-4 rounded-r-md border-l-4 border-emerald-500 bg-emerald-50 p-3">
          <p className="text-xs font-bold text-emerald-900">Không có khách nào giữ hoặc mua ghế {ten}</p>
        </div>
      )}

      <button type="button" disabled={dangLuu} onClick={() => onHoanTat(ghe.maGhe, ten)} className={kieuNutChinh + ' w-full'}>
        Hoàn tất bảo trì ghế {ten}
      </button>
    </>
  );
}

export default function BaoTriGhe() {
  const [duLieu, setDuLieu] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [maPhong, setMaPhong] = useState(null);
  const [maGhe, setMaGhe] = useState(null);
  const [moTa, setMoTa] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [thongBao, setThongBao] = useState('');
  const [ketQua, setKetQua] = useState(null); // kết quả lần báo hỏng gần nhất
  const [chiTiet, setChiTiet] = useState(null); // { maGhe, data } của ghế bảo trì đang chọn
  const [loiChiTiet, setLoiChiTiet] = useState('');
  const [timGhe, setTimGhe] = useState('');
  const [loiTimGhe, setLoiTimGhe] = useState('');
  const [locPhongBaoTri, setLocPhongBaoTri] = useState(''); // '' = cả cụm rạp
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docBaoTriGhe(huy.signal)
      .then(data => { setDuLieu(data); setLoiTai(''); })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTai]);

  const gheDangChon = duLieu?.ghe.find(item => item.maGhe === maGhe);
  const maGheBaoTri = gheDangChon?.trangThai === 'Bảo trì' ? gheDangChon.maGhe : null;

  useEffect(() => {
    if (!maGheBaoTri) return undefined;
    const huy = new AbortController();
    setLoiChiTiet('');
    docChiTietGhe(maGheBaoTri, huy.signal)
      .then(data => setChiTiet({ maGhe: maGheBaoTri, data }))
      .catch(loi => { if (!huy.signal.aborted) setLoiChiTiet(loi.message); });
    return () => huy.abort();
  }, [maGheBaoTri, lanTai]);

  if (!duLieu && loiTai) return <InlineError>{loiTai}</InlineError>;
  if (!duLieu) return <Card><p role="status" className="text-muted">Đang tải sơ đồ ghế…</p></Card>;

  const phong = duLieu.phong.find(item => item.maPhong === maPhong) ?? duLieu.phong[0];
  const gheCuaPhong = duLieu.ghe.filter(item => item.maPhong === phong?.maPhong);
  const hang = [...new Set(gheCuaPhong.map(item => item.hang))];
  const ghe = gheCuaPhong.find(item => item.maGhe === maGhe);
  const gheHoatDong = ghe?.trangThai === 'Bảo trì' ? null : ghe;
  const tenPhongCua = ma => duLieu.phong.find(item => item.maPhong === ma)?.tenPhong ?? '';
  // Ghế hỏng của cả cụm rạp, lọc theo phòng; ghế đang chọn lên đầu.
  const gheBaoTri = duLieu.phieuDangMo
    .filter(item => !locPhongBaoTri || item.maPhong === Number(locPhongBaoTri))
    .sort((a, b) => (b.maGhe === maGhe) - (a.maGhe === maGhe));

  function chonGhe(ma) {
    setMaGhe(ma);
    setMoTa('');
    setLoiLuu('');
    setKetQua(null);
  }

  function chonPhong(ma) {
    setMaPhong(ma);
    chonGhe(null);
    setLoiTimGhe('');
  }

  // Chọn ghế ở phòng khác thì chuyển sơ đồ sang phòng đó.
  function chonGheBaoTri(item) {
    setMaPhong(item.maPhong);
    chonGhe(item.maGhe);
  }

  function timVaChonGhe(event) {
    event.preventDefault();
    const ma = timGhe.trim().toUpperCase().replace(/\s+/g, '');
    if (!ma) return;
    const thay = gheCuaPhong.find(item => tenGhe(item) === ma);
    if (!thay) {
      setLoiTimGhe(`${phong.tenPhong} không có ghế ${ma}.`);
      return;
    }
    setLoiTimGhe('');
    chonGhe(thay.maGhe);
    document.getElementById(`ghe-${thay.maGhe}`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  async function thucHien(viec) {
    setDangLuu(true);
    setLoiLuu('');
    try {
      await viec();
    } catch (loi) {
      setLoiLuu(loi.message);
    } finally {
      setDangLuu(false);
      setLanTai(lan => lan + 1);
    }
  }

  function guiBaoHong(event) {
    event.preventDefault();
    if (!moTa.trim()) {
      setLoiLuu('Nhập mô tả hư hỏng.');
      return;
    }
    thucHien(async () => {
      const data = await baoHongGhe(gheHoatDong.maGhe, moTa.trim());
      setKetQua({ ghe: tenGhe(gheHoatDong), soSuatDaKhoa: data.soSuatDaKhoa, ve: data.veBiAnhHuong });
      setMaGhe(null);
      setMoTa('');
    });
  }

  const hoanTat = (ma, ten) => thucHien(async () => {
    const data = await hoanTatBaoTriGhe(ma);
    setKetQua(null);
    setMaGhe(null);
    setThongBao(`Ghế ${ten} đã hoạt động lại, mở trên ${data.soSuatDaMo} suất.`);
  });

  const luuMoTa = (ma, ten, moTaMoi) => thucHien(async () => {
    await capNhatMoTaGhe(ma, moTaMoi);
    setThongBao(`Đã lưu mô tả bảo trì ghế ${ten}.`);
  });

  function theTrenPhai() {
    if (maGheBaoTri) {
      return (
        <>
          {chiTiet?.maGhe === maGheBaoTri || loiChiTiet ? (
            <ChiTietGheBaoTri key={`${maGheBaoTri}-${chiTiet?.data.ghe.moTa ?? ''}`}
              chiTiet={chiTiet?.maGhe === maGheBaoTri ? chiTiet.data : null}
              loi={loiChiTiet} dangLuu={dangLuu} onLuuMoTa={luuMoTa} onHoanTat={hoanTat} />
          ) : <p role="status" className="text-sm text-muted">Đang tải thông tin ghế…</p>}
          {loiLuu && <InlineError className="mt-3">{loiLuu}</InlineError>}
        </>
      );
    }
    if (ketQua && !gheHoatDong) return <KetQuaBaoHong ketQua={ketQua} />;
    return (
      <>
        <h3 className="mb-4 text-base font-bold">Báo hỏng ghế</h3>
        {!gheHoatDong && (
          <p role="status" className="text-sm text-muted">
            Chọn một ghế đang hoạt động để báo hỏng, hoặc chọn ghế sọc xám để xem chi tiết bảo trì.
          </p>
        )}
        {gheHoatDong && (
          <form onSubmit={guiBaoHong} className="space-y-3">
            <dl className="divide-y divide-line text-sm">
              <Dong nhan="Ghế">{tenGhe(gheHoatDong)} · {gheHoatDong.loaiGhe}</Dong>
              <Dong nhan="Phòng">{phong.tenPhong} · {phong.loaiPhong}</Dong>
              <Dong nhan="Trạng thái">{gheHoatDong.trangThai}</Dong>
            </dl>
            <label className="block">
              <span className={kieuNhan}>Mô tả hư hỏng</span>
              <textarea rows={3} maxLength={300} className={kieuO + ' py-2'} value={moTa} onChange={event => setMoTa(event.target.value)} />
            </label>
            <div className="rounded-r-md border-l-4 border-brand bg-blue-50 p-3 text-xs">
              <p className="font-bold text-blue-900">Khi báo hỏng</p>
              <p className="mt-0.5 text-blue-800">Ghế được khóa trên các suất tương lai còn để Trống. Vé đã đặt giữ nguyên để xử lý riêng.</p>
            </div>
            {loiLuu && <InlineError>{loiLuu}</InlineError>}
            <button type="submit" disabled={dangLuu} className={kieuNutChinh + ' w-full'}>Báo hỏng ghế</button>
          </form>
        )}
      </>
    );
  }

  return (
    <>
      <div className="mb-5">
        <nav aria-label="Breadcrumb" className="mb-1.5 text-xs">
          <a href="#ky-thuat/bao-tri-phong" className="font-medium text-brand hover:underline">Kỹ thuật</a>
          <span aria-hidden="true" className="mx-1 text-muted">/</span>
          <span aria-current="page" className="text-muted">Bảo trì ghế</span>
        </nav>
        <h2 className="text-2xl font-bold tracking-tight">Bảo trì ghế</h2>
      </div>

      {!phong && <Card><p role="status" className="text-muted">Cụm rạp chưa có phòng chiếu.</p></Card>}
      {phong && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <Card className="min-w-0 !p-5 lg:col-span-7">
            <h3 className="mb-3 text-base font-bold">Sơ đồ ghế · {phong.tenPhong}</h3>
            {loiTai && <InlineError className="mb-3">{loiTai}</InlineError>}
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <label className="block w-60 max-w-full">
                <span className={kieuNhan}>Phòng chiếu</span>
                <select className={kieuO} value={phong.maPhong} onChange={event => chonPhong(Number(event.target.value))}>
                  {duLieu.phong.map(item => <option key={item.maPhong} value={item.maPhong}>{item.tenPhong} · {item.loaiPhong}</option>)}
                </select>
              </label>
              <form role="search" onSubmit={timVaChonGhe} className="flex items-end gap-2">
                <label className="block w-32">
                  <span className={kieuNhan}>Tìm ghế</span>
                  <input type="search" className={kieuO} value={timGhe} placeholder="VD: E7" maxLength={4}
                    aria-invalid={Boolean(loiTimGhe)} aria-describedby={loiTimGhe ? 'loi-tim-ghe' : undefined}
                    onChange={event => { setTimGhe(event.target.value); setLoiTimGhe(''); }} />
                </label>
                <button type="submit" className="min-h-11 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-canvas">Tìm</button>
              </form>
            </div>
            {loiTimGhe && <p id="loi-tim-ghe" role="alert" className="-mt-2 mb-3 text-xs font-medium text-danger">{loiTimGhe}</p>}
            <div className="mb-5 flex flex-wrap items-center gap-5 text-xs text-muted">
              <ChuGiai kieu="border-line bg-white">Thường</ChuGiai>
              <ChuGiai kieu="border-amber-300 bg-amber-50">VIP</ChuGiai>
              <ChuGiai kieu="border-brand bg-brand">Đang chọn</ChuGiai>
              <ChuGiai kieu="border-slate-300" style={SOC}>Đang bảo trì</ChuGiai>
              <span className="ml-auto">{gheCuaPhong.length} ghế</span>
            </div>
            <p className="mx-auto mb-5 w-4/5 rounded-b-xl bg-slate-200/80 py-1 text-center text-[10px] font-semibold uppercase tracking-widest text-muted">Màn hình</p>

            <div className="space-y-2 overflow-x-auto pb-1">
              {hang.map(tenHang => (
                <div key={tenHang} className="mx-auto flex w-max items-center gap-1.5">
                  <span className="w-4 shrink-0 text-[11px] font-semibold text-muted">{tenHang}</span>
                  {gheCuaPhong.filter(item => item.hang === tenHang).map(item => {
                    const hong = item.trangThai === 'Bảo trì';
                    const dangChon = item.maGhe === maGhe;
                    return (
                      <button key={item.maGhe} id={`ghe-${item.maGhe}`} type="button" aria-pressed={dangChon}
                        aria-label={`Ghế ${tenGhe(item)}, ${item.loaiGhe}, ${hong ? 'đang bảo trì' : 'hoạt động'}`}
                        onClick={() => chonGhe(item.maGhe)} style={hong ? SOC : undefined}
                        className={'h-8 rounded border text-[10px] font-semibold '
                          + (item.loaiGhe === 'Đôi' ? 'w-[78px] ' : 'w-9 ')
                          + (dangChon
                            ? (hong ? 'border-brand text-ink ring-2 ring-brand ring-offset-1' : 'border-brand bg-brand text-white')
                            : hong ? 'border-slate-300 text-slate-600 hover:border-brand'
                              : item.loaiGhe === 'VIP' ? 'border-amber-300 bg-amber-50 text-amber-800 hover:border-brand'
                                : 'border-line bg-white text-muted hover:border-brand')}>
                        {tenGhe(item)}
                      </button>
                    );
                  })}
                </div>
              ))}
              {!gheCuaPhong.length && <p role="status" className="py-6 text-center text-sm text-muted">Phòng chưa được khai báo ghế.</p>}
            </div>
          </Card>

          <div className="min-w-0 space-y-5 lg:col-span-5">
            <Card className="!p-5">{theTrenPhai()}</Card>

            <Card className="!p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold">Ghế đang bảo trì ({duLieu.phieuDangMo.length})</h3>
                <select aria-label="Lọc ghế bảo trì theo phòng" className={kieuOQuanLy + ' !min-h-9 text-xs'}
                  value={locPhongBaoTri} onChange={event => setLocPhongBaoTri(event.target.value)}>
                  <option value="">Cả cụm rạp</option>
                  {duLieu.phong.map(item => <option key={item.maPhong} value={item.maPhong}>{item.tenPhong}</option>)}
                </select>
              </div>
              {!ghe && loiLuu && <InlineError className="mb-3">{loiLuu}</InlineError>}
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-left text-xs">
                  <DauBang cot={['Ghế', 'Phòng', 'Báo hỏng lúc', '']} />
                  <tbody className="divide-y divide-line">
                    {gheBaoTri.map(item => {
                      const gheHong = duLieu.ghe.find(g => g.maGhe === item.maGhe);
                      const ten = gheHong ? tenGhe(gheHong) : String(item.maGhe);
                      const dangChon = item.maGhe === maGhe;
                      return (
                        <tr key={item.maGhe} onClick={() => chonGheBaoTri(item)}
                          className={'cursor-pointer ' + (dangChon ? 'bg-blue-50' : 'hover:bg-canvas')}>
                          <td className={'px-3 py-3 font-bold ' + (dangChon ? 'border-l-4 border-brand' : '')}>{ten}</td>
                          <td className="whitespace-nowrap px-3 py-3">{tenPhongCua(item.maPhong)}</td>
                          <td className="whitespace-nowrap px-3 py-3 tabular-nums">{ngayGioNgan(item.thoiGianBaoHong)}</td>
                          <td className="px-3 py-3 text-right">
                            <button type="button" disabled={dangLuu}
                              onClick={event => { event.stopPropagation(); hoanTat(item.maGhe, ten); }}
                              aria-label={`Hoàn tất bảo trì ghế ${ten}`} className={kieuNutChinh + ' !px-3 !py-1.5 text-xs'}>Hoàn tất</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!gheBaoTri.length && (
                <p role="status" className="px-3 py-5 text-xs text-muted">
                  {duLieu.phieuDangMo.length ? 'Phòng này không có ghế nào đang bảo trì.' : 'Chưa có ghế nào đang bảo trì.'}
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </>
  );
}

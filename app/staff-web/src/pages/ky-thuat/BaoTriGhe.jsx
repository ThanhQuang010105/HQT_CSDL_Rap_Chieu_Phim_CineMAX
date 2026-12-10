import React, { useCallback, useEffect, useState } from 'react';
import { baoHongGhe, docBaoTriGhe, hoanTatBaoTriGhe } from '../../api/baoTriGhe';
import Card from '../../components/Card';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import { kieuNutChinh, kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';

const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
// Sọc chéo cho ghế đang bảo trì.
const SOC = { backgroundImage: 'repeating-linear-gradient(45deg, rgb(245 158 11 / .45) 0 4px, transparent 4px 8px)' };
const ngayGio = chuoi => `${chuoi.slice(8, 10)}/${chuoi.slice(5, 7)}/${chuoi.slice(0, 4)} ${chuoi.slice(11, 16)}`;
const tenGhe = ghe => `${ghe.hang}${ghe.cot}`;

const ChuGiai = ({ kieu, style, children }) => (
  <span className="flex items-center gap-2">
    <span aria-hidden="true" className={'inline-block h-3.5 w-3.5 rounded border ' + kieu} style={style} />
    {children}
  </span>
);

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
  const [anhHuong, setAnhHuong] = useState(null); // { ghe, ve } của lần báo hỏng gần nhất
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docBaoTriGhe(huy.signal)
      .then(ketQua => { setDuLieu(ketQua); setLoiTai(''); })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTai]);

  if (!duLieu && loiTai) return <InlineError>{loiTai}</InlineError>;
  if (!duLieu) return <Card><p role="status" className="text-muted">Đang tải sơ đồ ghế…</p></Card>;

  const phong = duLieu.phong.find(item => item.maPhong === maPhong) ?? duLieu.phong[0];
  const gheCuaPhong = duLieu.ghe.filter(item => item.maPhong === phong?.maPhong);
  const hang = [...new Set(gheCuaPhong.map(item => item.hang))];
  const ghe = gheCuaPhong.find(item => item.maGhe === maGhe);
  const phieuCuaPhong = duLieu.phieuDangMo.filter(item => item.maPhong === phong?.maPhong);
  const phieu = phieuCuaPhong.find(item => item.maGhe === ghe?.maGhe);
  const dangHong = ghe?.trangThai === 'Bảo trì';

  function chonGhe(ma) {
    setMaGhe(ma);
    setMoTa('');
    setLoiLuu('');
  }

  function chonPhong(ma) {
    setMaPhong(ma);
    setAnhHuong(null);
    chonGhe(null);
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
      const ketQua = await baoHongGhe(ghe.maGhe, moTa.trim());
      setAnhHuong({ ghe: tenGhe(ghe), ve: ketQua.veBiAnhHuong });
      setMoTa('');
      setThongBao(`Đã báo hỏng ghế ${tenGhe(ghe)}, khóa trên ${ketQua.soSuatDaKhoa} suất.`);
    });
  }

  const hoanTat = () => thucHien(async () => {
    const ketQua = await hoanTatBaoTriGhe(phieu.maBaoTriGhe);
    setAnhHuong(null);
    setThongBao(`Ghế ${tenGhe(ghe)} đã hoạt động lại, mở trên ${ketQua.soSuatDaMo} suất.`);
  });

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
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <Card className="min-w-0 !p-5 lg:col-span-7 xl:col-span-8">
            <h3 className="mb-4 text-base font-bold">Sơ đồ ghế · {phong.tenPhong}</h3>
            {loiTai && <InlineError className="mb-3">{loiTai}</InlineError>}
            <label className="mb-4 block max-w-60">
              <span className={kieuNhan}>Phòng chiếu</span>
              <select className={kieuO} value={phong.maPhong} onChange={event => chonPhong(Number(event.target.value))}>
                {duLieu.phong.map(item => <option key={item.maPhong} value={item.maPhong}>{item.tenPhong} · {item.loaiPhong}</option>)}
              </select>
            </label>
            <div className="mb-5 flex flex-wrap items-center gap-5 text-xs text-muted">
              <ChuGiai kieu="border-line">Hoạt động</ChuGiai>
              <ChuGiai kieu="border-brand bg-brand">Đang chọn</ChuGiai>
              <ChuGiai kieu="border-amber-500" style={SOC}>Đang bảo trì</ChuGiai>
            </div>
            <p className="mx-auto mb-6 max-w-md border-t-4 border-line pt-2 text-center text-xs font-bold tracking-widest text-muted">MÀN HÌNH</p>

            <div className="space-y-2 overflow-x-auto pb-1">
              {hang.map(tenHang => (
                <div key={tenHang} className="mx-auto flex w-max items-center gap-1.5">
                  <span className="mr-1 w-5 text-xs font-semibold text-muted">{tenHang}</span>
                  {gheCuaPhong.filter(item => item.hang === tenHang).map(item => {
                    const hong = item.trangThai === 'Bảo trì';
                    const dangChon = item.maGhe === ghe?.maGhe;
                    return (
                      <button key={item.maGhe} type="button" aria-pressed={dangChon}
                        aria-label={`Ghế ${tenGhe(item)}, ${item.loaiGhe}, ${hong ? 'đang bảo trì' : 'hoạt động'}`}
                        onClick={() => chonGhe(item.maGhe)} style={hong && !dangChon ? SOC : undefined}
                        className={'flex h-8 w-9 items-center justify-center rounded-md border text-xs font-medium '
                          + (dangChon ? 'border-brand bg-brand text-white' : hong ? 'border-amber-500' : 'border-line hover:border-brand')}>
                        {tenGhe(item)}
                      </button>
                    );
                  })}
                </div>
              ))}
              {!gheCuaPhong.length && <p role="status" className="py-6 text-center text-sm text-muted">Phòng chưa được khai báo ghế.</p>}
            </div>
          </Card>

          <div className="min-w-0 space-y-6 lg:col-span-5 xl:col-span-4">
            <Card className="!p-5">
              <h3 className="mb-4 text-base font-bold">{dangHong ? 'Ghế đang hỏng' : 'Báo hỏng ghế'}</h3>
              {!ghe && <p role="status" className="text-sm text-muted">Chọn một ghế trên sơ đồ.</p>}
              {ghe && (
                <form onSubmit={guiBaoHong} className="space-y-3">
                  <dl className="divide-y divide-line text-sm">
                    <div className="flex justify-between py-2"><dt className="text-muted">Ghế</dt><dd className="font-semibold">{tenGhe(ghe)} · {ghe.loaiGhe}</dd></div>
                    <div className="flex justify-between py-2"><dt className="text-muted">Trạng thái</dt><dd className="font-semibold">{ghe.trangThai}</dd></div>
                  </dl>
                  {dangHong ? (
                    <>
                      <p className="text-sm">{phieu ? phieu.moTa : 'Ghế được đánh dấu bảo trì nhưng không có phiếu đang mở.'}</p>
                      {loiLuu && <InlineError>{loiLuu}</InlineError>}
                      <button type="button" disabled={!phieu || dangLuu} onClick={hoanTat} className={kieuNutChinh + ' w-full disabled:opacity-60'}>Hoàn tất bảo trì</button>
                    </>
                  ) : (
                    <>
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
                    </>
                  )}
                </form>
              )}
            </Card>

            {anhHuong && anhHuong.ve.length > 0 && (
              <Card className="!p-5">
                <h3 className="mb-1 text-base font-bold">Vé bị ảnh hưởng · ghế {anhHuong.ghe}</h3>
                <p className="mb-3 text-xs text-muted">Ghi lại để báo quản lý. Danh sách này mất khi đổi phòng.</p>
                <ul className="divide-y divide-line text-sm">
                  {anhHuong.ve.map(item => (
                    <li key={`${item.maSuatChieu}-${item.maVe}`} className="py-2">
                      <p className="font-semibold">{item.tenPhim}</p>
                      <p className="text-xs text-muted">{ngayGio(item.thoiGianBatDau)} · {item.trangThaiGhe}{item.maVe ? ` · vé #${item.maVe}` : ''}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card className="!p-5">
              <h3 className="mb-3 text-base font-bold">Ghế đang bảo trì</h3>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
                    <th scope="col" className="px-3 py-2.5">Ghế</th>
                    <th scope="col" className="px-3 py-2.5">Báo hỏng lúc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {phieuCuaPhong.map(item => {
                    const gheHong = gheCuaPhong.find(g => g.maGhe === item.maGhe);
                    return (
                      <tr key={item.maBaoTriGhe} onClick={() => chonGhe(item.maGhe)} className="cursor-pointer hover:bg-canvas">
                        <td className="px-3 py-3 font-semibold">{gheHong ? tenGhe(gheHong) : item.maGhe}</td>
                        <td className="px-3 py-3 tabular-nums">{ngayGio(item.thoiGianBaoHong)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!phieuCuaPhong.length && <p role="status" className="px-3 py-5 text-sm text-muted">Chưa có ghế nào đang bảo trì.</p>}
            </Card>
          </div>
        </div>
      )}
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { capNhatTrangThaiPhong, docPhongChieu, ghiBaoTriPhong, hoanTatBaoTriPhong } from '../../api/phongChieu';
import Card from '../../components/Card';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import { kieuNutChinh, kieuNutPhu, kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';

const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
const TRANG_THAI = ['Sẵn sàng', 'Đang dọn dẹp', 'Bảo trì'];
const THIET_BI = ['Máy chiếu', 'Âm thanh', 'Điều hòa', 'Khác'];
const MAU_TRANG_THAI = {
  'Sẵn sàng': 'bg-emerald-100 text-emerald-800',
  'Đang dọn dẹp': 'bg-blue-50 text-blue-700',
  'Bảo trì': 'bg-amber-100 text-amber-800',
};

// Giờ Việt Nam dạng yyyy-MM-ddTHH:mm cho ô datetime-local.
const bayGioVietNam = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}).format(new Date()).replace(' ', 'T');
const ngayGio = chuoi => `${chuoi.slice(8, 10)}/${chuoi.slice(5, 7)}/${chuoi.slice(0, 4)} ${chuoi.slice(11, 16)}`;
const gioSuat = chuoi => chuoi.slice(0, 10) === bayGioVietNam().slice(0, 10)
  ? chuoi.slice(11, 16)
  : `${chuoi.slice(8, 10)}/${chuoi.slice(5, 7)} ${chuoi.slice(11, 16)}`;

const Nhan = ({ trangThai }) => (
  <span className={'rounded-full px-2.5 py-0.5 text-xs font-medium ' + (MAU_TRANG_THAI[trangThai] ?? 'bg-amber-100 text-amber-800')}>{trangThai}</span>
);

const DauCot = ({ cot }) => (
  <thead>
    <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
      {cot.map(ten => <th key={ten} scope="col" className="px-3 py-2.5">{ten}</th>)}
    </tr>
  </thead>
);

export default function PhongChieu() {
  const [duLieu, setDuLieu] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [maPhong, setMaPhong] = useState(null);
  const [maPhieu, setMaPhieu] = useState(null);
  const [locTrangThai, setLocTrangThai] = useState('');
  const [thietBi, setThietBi] = useState(THIET_BI[0]);
  const [batDau, setBatDau] = useState(''); // để trống = thời điểm bấm lưu
  const [moTa, setMoTa] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [thongBao, setThongBao] = useState('');
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docPhongChieu(huy.signal)
      .then(ketQua => { setDuLieu(ketQua); setLoiTai(''); })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTai]);

  if (!duLieu && loiTai) return <InlineError>{loiTai}</InlineError>;
  if (!duLieu) return <Card><p role="status" className="text-muted">Đang tải phòng chiếu…</p></Card>;

  const phong = duLieu.phong.find(item => item.maPhong === maPhong) ?? duLieu.phong[0];
  const phieuCuaPhong = duLieu.phieuDangMo.filter(item => item.maPhong === phong?.maPhong);
  const phongHienThi = duLieu.phong.filter(item => !locTrangThai || item.trangThai === locTrangThai);
  const demTrangThai = trangThai => duLieu.phong.filter(item => item.trangThai === trangThai).length;
  const phieu = phieuCuaPhong.find(item => item.maBaoTriPhong === maPhieu) ?? phieuCuaPhong[0];

  function chonPhong(ma) {
    setMaPhong(ma);
    setMaPhieu(null);
    setBatDau('');
    setMoTa('');
    setLoiLuu('');
  }

  // Chạy một thao tác ghi, hiện thông báo rồi tải lại danh sách.
  async function thucHien(viec, thanhCong) {
    setDangLuu(true);
    setLoiLuu('');
    try {
      const ketQua = await viec();
      setThongBao(thanhCong(ketQua));
      return true;
    } catch (loi) {
      setLoiLuu(loi.message);
      return false;
    } finally {
      setDangLuu(false);
      setLanTai(lan => lan + 1);
    }
  }

  const canhBaoSuat = ketQua => ketQua.soSuatSapChieu
    ? ` Còn ${ketQua.soSuatSapChieu} suất của phòng cần quản lý xử lý sự cố.`
    : '';

  const doiTrangThai = trangThai => thucHien(
    () => capNhatTrangThaiPhong(phong.maPhong, trangThai),
    ketQua => `${phong.tenPhong}: ${trangThai}.${trangThai === 'Bảo trì' ? canhBaoSuat(ketQua) : ''}`);

  async function taoPhieu(event) {
    event.preventDefault();
    const xong = await thucHien(
      () => ghiBaoTriPhong(phong.maPhong, {
        loaiThietBi: thietBi, moTa: moTa.trim() || null, thoiGianBatDau: batDau ? `${batDau}:00` : null,
      }),
      ketQua => `Đã tạo phiếu bảo trì ${thietBi.toLowerCase()} cho ${phong.tenPhong}.${canhBaoSuat(ketQua)}`);
    if (xong) {
      setMoTa('');
      setBatDau('');
    }
  }

  const hoanTat = () => thucHien(
    () => hoanTatBaoTriPhong(phieu.maBaoTriPhong),
    () => `Đã hoàn tất bảo trì ${phieu.loaiThietBi.toLowerCase()} của ${phong.tenPhong}.`);

  return (
    <>
      <div className="mb-5">
        <nav aria-label="Breadcrumb" className="mb-1.5 text-xs">
          <a href="#ky-thuat/bao-tri-phong" className="font-medium text-brand hover:underline">Kỹ thuật</a>
          <span aria-hidden="true" className="mx-1 text-muted">/</span>
          <span aria-current="page" className="text-muted">Phòng chiếu</span>
        </nav>
        <h2 className="text-2xl font-bold tracking-tight">Phòng chiếu và thiết bị</h2>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card className="min-w-0 !p-5 lg:col-span-7">
          <h3 className="mb-3 text-base font-bold">Danh sách phòng chiếu</h3>
          {loiTai && <InlineError className="mb-3">{loiTai}</InlineError>}
          <div role="group" aria-label="Lọc danh sách phòng" className="mb-3 flex flex-wrap gap-2">
            {[['', 'Tất cả', duLieu.phong.length], ...TRANG_THAI.map(trangThai => [trangThai, trangThai, demTrangThai(trangThai)])]
              .map(([giaTri, nhan, so]) => (
                <button key={nhan} type="button" aria-pressed={locTrangThai === giaTri} onClick={() => setLocTrangThai(giaTri)}
                  className={'rounded-full border px-3 py-1 text-xs font-semibold ' +
                    (locTrangThai === giaTri ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:bg-canvas')}>
                  {nhan} ({so})
                </button>
              ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <DauCot cot={['Phòng', 'Loại phòng', 'Số ghế', 'Trạng thái', 'Suất kế tiếp']} />
              <tbody className="divide-y divide-line">
                {phongHienThi.map(item => (
                  <tr key={item.maPhong} onClick={() => chonPhong(item.maPhong)}
                    className={'cursor-pointer ' + (item.maPhong === phong?.maPhong ? 'bg-blue-50' : 'hover:bg-canvas')}>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">
                      <button type="button" aria-pressed={item.maPhong === phong?.maPhong} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                        {item.tenPhong}
                      </button>
                    </td>
                    <td className="px-3 py-3">{item.loaiPhong}</td>
                    <td className="px-3 py-3 tabular-nums">{item.soGhe}</td>
                    <td className="whitespace-nowrap px-3 py-3"><Nhan trangThai={item.trangThai} /></td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{item.suatKeTiep ? gioSuat(item.suatKeTiep) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!phongHienThi.length && (
              <p role="status" className="px-3 py-6 text-center text-sm text-muted">
                {duLieu.phong.length ? `Không có phòng nào ở trạng thái ${locTrangThai}.` : 'Cụm rạp chưa có phòng chiếu.'}
              </p>
            )}
          </div>

          <h3 className="mb-3 mt-6 text-base font-bold">Phiếu bảo trì đang mở</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <DauCot cot={['Phòng', 'Thiết bị', 'Bắt đầu', 'Mô tả', 'Trạng thái']} />
              <tbody className="divide-y divide-line">
                {duLieu.phieuDangMo.map(item => (
                  <tr key={item.maBaoTriPhong} onClick={() => { chonPhong(item.maPhong); setMaPhieu(item.maBaoTriPhong); }}
                    className={'cursor-pointer ' + (item.maBaoTriPhong === phieu?.maBaoTriPhong ? 'bg-blue-50' : 'hover:bg-canvas')}>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">{item.tenPhong}</td>
                    <td className="whitespace-nowrap px-3 py-3">{item.loaiThietBi}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">{ngayGio(item.thoiGianBatDau)}</td>
                    <td className="px-3 py-3">{item.moTa ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-3"><Nhan trangThai="Đang bảo trì" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!duLieu.phieuDangMo.length && <p role="status" className="px-3 py-6 text-center text-sm text-muted">Không có phiếu bảo trì đang mở.</p>}
          </div>
        </Card>

        {phong && (
          <Card className="min-w-0 !p-5 lg:col-span-5">
            <h3 className="mb-4 text-base font-bold">{phong.tenPhong} · {phong.loaiPhong}</h3>
            <p className={kieuNhan}>Trạng thái phòng</p>
            <div role="group" aria-label="Trạng thái phòng" className="mb-4 grid grid-cols-3 gap-2">
              {TRANG_THAI.map(trangThai => (
                <button key={trangThai} type="button" aria-pressed={phong.trangThai === trangThai}
                  disabled={dangLuu} onClick={() => phong.trangThai !== trangThai && doiTrangThai(trangThai)}
                  className={(phong.trangThai === trangThai ? kieuNutChinh : kieuNutPhu) + ' !px-2'}>{trangThai}</button>
              ))}
            </div>

            {phong.suatKeTiep && (
              <div role="status" className="mb-5 rounded-r-md border-l-4 border-amber-400 bg-amber-50 p-3">
                <p className="text-xs font-bold text-amber-900">Suất kế tiếp {gioSuat(phong.suatKeTiep)} ({phong.phimKeTiep})</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  {phong.trangThai === 'Bảo trì'
                    ? `Phòng đang Bảo trì: còn ${phong.soSuatSapChieu} suất cần quản lý xử lý sự cố.`
                    : 'Phòng chuyển sang Bảo trì thì suất này cần xử lý sự cố.'}
                </p>
              </div>
            )}

            <form className="space-y-3" onSubmit={taoPhieu}>
              <h4 className="text-sm font-bold">Ghi nhận bảo trì thiết bị</h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={kieuNhan}>Loại thiết bị</span>
                  <select className={kieuO} value={thietBi} onChange={event => setThietBi(event.target.value)}>
                    {THIET_BI.map(ten => <option key={ten} value={ten}>{ten}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className={kieuNhan}>Bắt đầu</span>
                  <input type="datetime-local" className={kieuO} max={bayGioVietNam()} value={batDau || bayGioVietNam()}
                    onChange={event => setBatDau(event.target.value)} />
                </label>
              </div>
              <label className="block">
                <span className={kieuNhan}>Mô tả sự cố</span>
                <textarea rows={3} maxLength={300} className={kieuO + ' py-2'} value={moTa} onChange={event => setMoTa(event.target.value)} />
              </label>
              {loiLuu && <InlineError>{loiLuu}</InlineError>}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="submit" disabled={dangLuu} className={kieuNutChinh + ' flex-1'}>Tạo phiếu bảo trì</button>
                <button type="button" disabled={!phieu || dangLuu} onClick={hoanTat} className={kieuNutPhu + ' disabled:text-muted disabled:opacity-60'}>Hoàn tất bảo trì</button>
              </div>
              {phieu && <p className="text-xs text-muted">Hoàn tất sẽ đóng phiếu {phieu.loaiThietBi.toLowerCase()} lập lúc {ngayGio(phieu.thoiGianBatDau)}.</p>}
            </form>
          </Card>
        )}
      </div>
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </>
  );
}

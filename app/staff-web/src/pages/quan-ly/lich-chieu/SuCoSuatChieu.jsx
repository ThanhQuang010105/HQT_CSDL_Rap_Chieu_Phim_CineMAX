import React, { useCallback, useEffect, useState } from 'react';
import { chuyenPhong, docDuLieuSuCo, huySuat } from '../../../api/lichChieu';
import Card from '../../../components/Card';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import { kieuNutChinh, kieuNutPhu, kieuOQuanLy } from '../kho/giaoDienKho';
import { gioCua, locSuat, maSuat, ngayGio, sapXepSuCo } from './tinhLich';

const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
const cachXuLy = [
  ['chuyen', 'Chuyển phòng', 'Dùng phòng trống cùng giờ'],
  ['huy', 'Hủy suất chiếu', 'Ngừng bán suất này'],
];

function Bang({ cot, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-canvas text-xs font-medium text-muted">
            {cot.map(ten => <th key={ten} scope="col" className="px-3 py-2.5">{ten}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

// Giờ chiếu chỉ ghi giờ nếu là hôm nay, ngày khác ghi kèm ngày.
const gioChieu = (thoiGian, homNay) => thoiGian.startsWith(homNay) ? gioCua(thoiGian) : ngayGio(thoiGian);
const ngayNgan = ngay => `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;
const NhanBaoTri = () => (
  <span className="ml-1.5 whitespace-nowrap rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">Phòng đang bảo trì</span>
);

function FormXuLy({ suat, cacPhong, homNay, onXong, onQuayLai }) {
  const [cach, setCach] = useState('chuyen');
  const [maPhong, setMaPhong] = useState('');
  const [lyDo, setLyDo] = useState('');
  const [daNhapLyDo, setDaNhapLyDo] = useState(false);
  const [xacNhan, setXacNhan] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState('');

  const chuyen = cach === 'chuyen';
  const phong = cacPhong.find(item => String(item.maPhong) === maPhong) ?? cacPhong[0];
  const thieuLyDo = !lyDo.trim();
  const hienLoiLyDo = daNhapLyDo && thieuLyDo;
  const coTheXacNhan = !thieuLyDo && (!chuyen || Boolean(phong)) && !dangLuu;
  const ma = maSuat(suat.maSuatChieu, suat.thoiGianBatDau);
  const nhanNut = chuyen ? 'Xác nhận chuyển phòng' : 'Xác nhận hủy suất';

  async function thucHien() {
    setDangLuu(true);
    setLoi('');
    try {
      const ketQua = chuyen
        ? await chuyenPhong(suat.maSuatChieu, { maPhongMoi: phong.maPhong, lyDo: lyDo.trim() })
        : await huySuat(suat.maSuatChieu, { lyDo: lyDo.trim() });
      const viec = chuyen ? `Đã chuyển suất ${ma} sang ${phong.tenPhong}.` : `Đã hủy suất ${ma}.`;
      onXong(`${viec} ${ketQua.soVe} vé bị ảnh hưởng: vé đã trả tiền chờ hoàn tiền/đổi suất, vé chưa trả tiền đã hủy.`);
    } catch (error) {
      setLoi(error.message);
      onXong('');
    } finally {
      setDangLuu(false);
      setXacNhan(false);
    }
  }

  return (
    <Card className="min-w-0 !p-5">
      <h3 className="mb-4 text-base font-bold">Xử lý suất {ma}</h3>
      <dl className="mb-5 divide-y divide-line text-sm">
        {[
          ['Phim', suat.tenPhim],
          ['Phòng / Giờ', `${suat.tenPhong} · ${gioChieu(suat.thoiGianBatDau, homNay)}${suat.trangThaiPhong === 'Bảo trì' ? ' (phòng đang bảo trì)' : ''}`],
          ['Vé đã đặt', `${suat.soVe} vé`],
        ].map(([nhan, giaTri]) => (
          <div key={nhan} className="flex items-center justify-between gap-4 py-2">
            <dt className="text-muted">{nhan}</dt>
            <dd className="text-right font-semibold">{giaTri}</dd>
          </div>
        ))}
      </dl>

      <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (coTheXacNhan) setXacNhan(true); }}>
        <fieldset>
          <legend className="mb-2 text-xs font-semibold text-ink">Hướng xử lý</legend>
          <div className="grid grid-cols-2 gap-3">
            {cachXuLy.map(([giaTri, ten, moTa]) => (
              <label key={giaTri} className={'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ' +
                (cach === giaTri ? 'border-brand bg-blue-50/50' : 'border-line bg-white hover:bg-canvas')}>
                <input type="radio" name="cach-xu-ly" value={giaTri} checked={cach === giaTri}
                  onChange={() => setCach(giaTri)} className="mt-0.5 accent-brand" />
                <span>
                  <span className="block text-sm font-semibold">{ten}</span>
                  <span className="mt-0.5 block text-xs text-muted">{moTa}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {chuyen && (
          <div>
            <label htmlFor="phong-moi" className={kieuNhan}>Phòng mới</label>
            <select id="phong-moi" className={kieuO} value={phong?.maPhong ?? ''} disabled={!phong}
              onChange={event => setMaPhong(event.target.value)} aria-describedby="ghi-chu-phong">
              {!phong && <option value="">Không có phòng phù hợp</option>}
              {cacPhong.map(item => (
                <option key={item.maPhong} value={item.maPhong}>{item.tenPhong} · {item.loaiPhong} · {item.soGhe} ghế</option>
              ))}
            </select>
            <p id="ghi-chu-phong" className={'mt-1.5 text-xs font-medium ' + (phong ? 'text-emerald-700' : 'text-danger')}>
              {phong
                ? `${phong.tenPhong} trống trong khung giờ của suất.`
                : 'Không còn phòng cùng loại trống trong khung giờ này. Bạn có thể hủy suất.'}
            </p>
          </div>
        )}

        <div>
          <label htmlFor="ly-do" className={kieuNhan}>Lý do xử lý</label>
          <textarea id="ly-do" rows="3" maxLength={300} value={lyDo}
            aria-invalid={hienLoiLyDo} aria-describedby={hienLoiLyDo ? 'loi-ly-do' : undefined}
            className={kieuO + ' py-2' + (hienLoiLyDo ? ' !border-danger' : '')}
            onChange={event => { setLyDo(event.target.value); setDaNhapLyDo(true); }}
            onBlur={() => setDaNhapLyDo(true)} />
          {hienLoiLyDo && <p id="loi-ly-do" className="mt-1.5 text-xs font-medium text-danger">Nhập lý do xử lý.</p>}
        </div>

        <div role="status" className="rounded-r-lg border-l-4 border-brand bg-blue-50 p-3.5">
          <p className="text-xs font-bold text-blue-900">{suat.soVe} vé bị ảnh hưởng: đã trả tiền thì chờ hoàn tiền/đổi suất, chưa trả thì hủy</p>
          <p className="mt-1 text-xs leading-relaxed text-blue-800">Ghế của suất được giải phóng. Hoàn tiền toàn bộ, không tính phí phạt.</p>
        </div>

        {loi && <InlineError>{loi}</InlineError>}

        <div className="flex items-center gap-3 pt-1">
          <button type="submit" disabled={!coTheXacNhan} className={kieuNutChinh + ' flex-1'}>{nhanNut}</button>
          <button type="button" onClick={onQuayLai} disabled={dangLuu} className={kieuNutPhu}>Quay lại</button>
        </div>
      </form>

      <ConfirmDialog open={xacNhan} tone="danger"
        title={chuyen ? `Chuyển suất ${ma} sang ${phong?.tenPhong}?` : `Hủy suất ${ma}?`}
        description={`${suat.soVe} vé bị ảnh hưởng: vé đã trả tiền chờ hoàn tiền/đổi suất, vé chưa trả tiền bị hủy. Thao tác này không hoàn lại được.`}
        confirmLabel={nhanNut} busy={dangLuu} onConfirm={thucHien} onDismiss={() => setXacNhan(false)} />
    </Card>
  );
}

export default function SuCoSuatChieu({ homNay, maSuatBanDau = null, onQuayLai }) {
  const [duLieu, setDuLieu] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [maChon, setMaChon] = useState(maSuatBanDau);
  const [tuKhoa, setTuKhoa] = useState('');
  const [locNgay, setLocNgay] = useState('');
  const [locPhong, setLocPhong] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [thongBao, setThongBao] = useState('');
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docDuLieuSuCo(huy.signal)
      .then(ketQua => { setDuLieu(ketQua); setLoiTai(''); })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTai]);

  if (loiTai) return <InlineError>{loiTai}</InlineError>;
  if (!duLieu) return <Card><p role="status" className="text-muted">Đang tải danh sách suất chiếu…</p></Card>;

  const tatCa = sapXepSuCo(duLieu.cacSuat);
  const cacNgay = [...new Set(tatCa.map(suat => suat.thoiGianBatDau.slice(0, 10)))].sort();
  const cacPhong = [...new Map(tatCa.map(suat => [suat.maPhong, suat.tenPhong])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  const cacSuat = locSuat(tatCa, { tuKhoa, maPhong: locPhong })
    .filter(suat => !locNgay || suat.thoiGianBatDau.startsWith(locNgay));
  const soSuatBaoTri = tatCa.filter(suat => suat.trangThaiPhong === 'Bảo trì').length;
  // Suất mở từ Lập lịch luôn được chọn kể cả khi bộ lọc đang ẩn nó.
  const suatChon = cacSuat.find(suat => suat.maSuatChieu === maChon)
    ?? tatCa.find(suat => suat.maSuatChieu === maChon && maChon === maSuatBanDau)
    ?? cacSuat[0];

  // Thất bại cũng tải lại: suất hoặc phòng có thể vừa được người khác thay đổi.
  function sauXuLy(loiNhan) {
    if (loiNhan) setThongBao(loiNhan);
    setLanTai(lan => lan + 1);
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <div className="min-w-0 space-y-6 lg:col-span-7">
        <Card className="!p-5">
          <h3 className="mb-3 text-base font-bold">Suất sắp chiếu</h3>
          {soSuatBaoTri > 0 && (
            <div role="alert" className="mb-3 rounded-r-md border-l-4 border-red-400 bg-red-50 p-3">
              <p className="text-xs font-bold text-red-900">{soSuatBaoTri} suất thuộc phòng đang bảo trì cần chuyển phòng hoặc hủy</p>
              <p className="mt-0.5 text-xs text-red-800">Các suất này được xếp lên đầu danh sách.</p>
            </div>
          )}
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <label className="block min-w-44 flex-1">
              <span className={kieuNhan}>Tìm suất</span>
              <input type="search" className={kieuO} value={tuKhoa} placeholder="Tên phim hoặc mã suất (SC-…)"
                onChange={event => setTuKhoa(event.target.value)} />
            </label>
            <label className="block w-36">
              <span className={kieuNhan}>Ngày</span>
              <select className={kieuO} value={locNgay} onChange={event => setLocNgay(event.target.value)}>
                <option value="">Tất cả ngày</option>
                {cacNgay.map(ngay => <option key={ngay} value={ngay}>{ngay === homNay ? 'Hôm nay' : ngayNgan(ngay)}</option>)}
              </select>
            </label>
            <label className="block w-36">
              <span className={kieuNhan}>Phòng</span>
              <select className={kieuO} value={locPhong} onChange={event => setLocPhong(event.target.value)}>
                <option value="">Tất cả phòng</option>
                {cacPhong.map(([ma, ten]) => <option key={ma} value={ma}>{ten}</option>)}
              </select>
            </label>
          </div>
          <Bang cot={['Mã suất', 'Phim', 'Phòng', 'Giờ chiếu', 'Vé đã đặt']}>
            {cacSuat.map(suat => {
              const chon = suat === suatChon;
              const baoTri = suat.trangThaiPhong === 'Bảo trì';
              return (
                <tr key={suat.maSuatChieu} onClick={() => setMaChon(suat.maSuatChieu)}
                  className={'cursor-pointer ' + (chon ? 'bg-blue-50' : baoTri ? 'bg-red-50/40 hover:bg-red-50' : 'hover:bg-canvas')}>
                  <td className="whitespace-nowrap px-3 py-3">
                    <button type="button" aria-pressed={chon}
                      className="font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                      {maSuat(suat.maSuatChieu, suat.thoiGianBatDau)}
                    </button>
                  </td>
                  <td className="px-3 py-3">{suat.tenPhim}</td>
                  <td className="whitespace-nowrap px-3 py-3">{suat.tenPhong}{baoTri && <NhanBaoTri />}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{gioChieu(suat.thoiGianBatDau, homNay)}</td>
                  <td className="px-3 py-3 tabular-nums">{suat.soVe}</td>
                </tr>
              );
            })}
          </Bang>
          {!cacSuat.length && (
            <p role="status" className="px-3 py-6 text-center text-sm text-muted">
              {tatCa.length ? 'Không có suất nào khớp bộ lọc.' : 'Chưa có suất sắp chiếu.'}
            </p>
          )}
        </Card>

        <Card className="!p-5">
          <h3 className="mb-3 text-base font-bold">Lịch sử xử lý</h3>
          <Bang cot={['Thời gian', 'Nhân viên', 'Loại xử lý', 'Phòng', 'Lý do']}>
            {duLieu.lichSu.map(dong => (
              <tr key={dong.maLichSu}>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums">{ngayGio(dong.thoiGianXuLy)}</td>
                <td className="whitespace-nowrap px-3 py-3">{dong.hoTen}</td>
                <td className="whitespace-nowrap px-3 py-3">
                  <span className={'rounded px-2.5 py-0.5 text-xs font-semibold ' +
                    (dong.loaiXuLy === 'Hủy suất' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700')}>
                    {dong.loaiXuLy}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  {dong.tenPhongMoi ? `${dong.tenPhongCu} → ${dong.tenPhongMoi.replace('Phòng ', '')}` : dong.tenPhongCu}
                </td>
                <td className="px-3 py-3">{dong.lyDo}</td>
              </tr>
            ))}
          </Bang>
          {!duLieu.lichSu.length && <p role="status" className="px-3 py-6 text-center text-sm text-muted">Chưa có lần xử lý nào.</p>}
        </Card>
      </div>

      <div className="min-w-0 lg:col-span-5">
        {suatChon ? (
          <FormXuLy key={suatChon.maSuatChieu} suat={suatChon} homNay={homNay}
            cacPhong={duLieu.phongThayThe.filter(phong => phong.maSuatChieu === suatChon.maSuatChieu)}
            onXong={sauXuLy} onQuayLai={onQuayLai} />
        ) : (
          <Card className="!p-5"><p className="text-sm text-muted">Không có suất nào cần xử lý.</p></Card>
        )}
      </div>

      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
  );
}

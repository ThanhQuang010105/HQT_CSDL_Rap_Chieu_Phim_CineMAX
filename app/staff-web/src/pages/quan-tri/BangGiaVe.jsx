import React, { useCallback, useEffect, useState } from 'react';
import { docBangGia, ketThucBangGia, themBangGia } from '../../api/bangGia';
import Card from '../../components/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import { dinhDangSo, kieuNutChinh, kieuNutPhu, kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';
import { ngayTruoc, ngayVietNam, timDongTrung, trangThaiGia } from './tinhGia';

const homNayVietNam = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
const kieuKhoa = ' disabled:cursor-not-allowed disabled:!bg-canvas disabled:text-muted';

const LOAI_PHONG = ['2D Standard', '3D', 'IMAX', 'ScreenX'];
const KHUNG_GIO = ['Suất sớm', 'Suất tối'];
const LOAI_NGAY = ['Ngày thường', 'Cuối tuần', 'Lễ'];
const TRANG_THAI = ['Hiện hành', 'Sắp áp dụng', 'Đã kết thúc'];
const MAU_TRANG_THAI = {
  'Hiện hành': 'bg-emerald-100 text-emerald-800',
  'Sắp áp dụng': 'bg-blue-50 text-blue-700',
  'Đã kết thúc': 'bg-slate-100 text-slate-600',
};
const FORM_TRONG = { loaiPhong: '2D Standard', khungGio: 'Suất sớm', loaiNgay: 'Ngày thường', giaVe: '', ngayApDung: '', ngayKetThuc: '' };

function Chon({ nhan, cacMuc, coTatCa, ...props }) {
  return (
    <label className="block">
      <span className={kieuNhan}>{nhan}</span>
      <select className={kieuO + kieuKhoa} {...props}>
        {coTatCa && <option value="">Tất cả</option>}
        {cacMuc.map(muc => <option key={muc} value={muc}>{muc}</option>)}
      </select>
    </label>
  );
}

export default function BangGiaVe() {
  const [bangGia, setBangGia] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [locPhong, setLocPhong] = useState('');
  const [locTrangThai, setLocTrangThai] = useState('');
  const [form, setForm] = useState(FORM_TRONG);
  const [maChon, setMaChon] = useState(null);
  const [ketThuc, setKetThuc] = useState(''); // ngày kết thúc của dòng đang chọn
  const [xacNhan, setXacNhan] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [loiKetThuc, setLoiKetThuc] = useState('');
  const [thongBao, setThongBao] = useState('');
  const dongThongBao = useCallback(() => setThongBao(''), []);
  const homNay = homNayVietNam();

  useEffect(() => {
    const huy = new AbortController();
    docBangGia(huy.signal)
      .then(duLieu => { setBangGia(duLieu); setLoiTai(''); })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTai]);

  if (!bangGia && loiTai) return <InlineError>{loiTai}</InlineError>;
  if (!bangGia) return <Card><p role="status" className="text-muted">Đang tải bảng giá…</p></Card>;

  const cacDong = bangGia.filter(gia => (!locPhong || gia.loaiPhong === locPhong)
    && (!locTrangThai || trangThaiGia(gia, homNay) === locTrangThai));
  // Chọn một dòng: form chỉ hiển thị dòng đó và cho đổi ngày kết thúc.
  const dongChon = cacDong.find(gia => gia.maGia === maChon);
  const daKetThuc = dongChon && trangThaiGia(dongChon, homNay) === 'Đã kết thúc';
  const hienThi = dongChon
    ? { ...dongChon, giaVe: String(Math.round(dongChon.giaVe)), ngayKetThuc: daKetThuc ? dongChon.ngayKetThuc : ketThuc }
    : form;
  const homQua = ngayTruoc(homNay);
  const ketThucSomNhat = dongChon && (homQua < dongChon.ngayApDung ? dongChon.ngayApDung : homQua);
  const dongTrung = dongChon ? undefined : timDongTrung(bangGia, form);
  const saiNgay = !dongChon && form.ngayKetThuc && form.ngayKetThuc < form.ngayApDung;
  const giaVe = Number(hienThi.giaVe);
  const coTheLuu = !dongChon && giaVe > 0 && form.ngayApDung && !saiNgay && !dongTrung && !dangLuu;
  const coTheKetThuc = dongChon && !daKetThuc && ketThuc >= ketThucSomNhat
    && ketThuc !== dongChon.ngayKetThuc && !dangLuu;

  function chonDong(gia) {
    const boChon = gia.maGia === maChon;
    setMaChon(boChon ? null : gia.maGia);
    setKetThuc(boChon ? '' : gia.ngayKetThuc ?? '');
    setLoiLuu('');
  }

  const doi = (ten, giaTri) => { setForm(cu => ({ ...cu, [ten]: giaTri })); setLoiLuu(''); };

  async function luu(event) {
    event.preventDefault();
    if (dongChon) {
      if (coTheKetThuc) { setLoiKetThuc(''); setXacNhan(true); }
      return;
    }
    if (!coTheLuu) return;
    setDangLuu(true);
    setLoiLuu('');
    try {
      await themBangGia({ ...form, giaVe, ngayKetThuc: form.ngayKetThuc || null });
      setThongBao(`Đã thêm giá ${form.loaiPhong} · ${form.khungGio} · ${form.loaiNgay}.`);
      setForm(FORM_TRONG);
    } catch (loi) {
      setLoiLuu(loi.message);
    } finally {
      setDangLuu(false);
      setLanTai(lan => lan + 1);
    }
  }

  async function xacNhanKetThuc() {
    setDangLuu(true);
    setLoiKetThuc('');
    try {
      await ketThucBangGia(dongChon.maGia, ketThuc);
      setThongBao(`Dòng giá kết thúc áp dụng sau ngày ${ngayVietNam(ketThuc)}.`);
      // Điền sẵn nhóm vừa kết thúc để thêm giá mới.
      setForm({ ...FORM_TRONG, loaiPhong: dongChon.loaiPhong, khungGio: dongChon.khungGio, loaiNgay: dongChon.loaiNgay });
      setXacNhan(false);
      setMaChon(null);
      setKetThuc('');
    } catch (loi) {
      setLoiKetThuc(loi.message);
    } finally {
      setDangLuu(false);
      setLanTai(lan => lan + 1);
    }
  }

  return (
    <>
      <div className="mb-6">
        <nav aria-label="Breadcrumb" className="mb-1.5 text-xs">
          <a href="#quan-tri/bang-gia-ve" className="font-medium text-brand hover:underline">Quản trị</a>
          <span aria-hidden="true" className="mx-1 text-muted">/</span>
          <span aria-current="page" className="text-muted">Bảng giá vé</span>
        </nav>
        <h2 className="text-2xl font-bold tracking-tight">Bảng giá vé</h2>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card className="min-w-0 !p-5 xl:col-span-8">
          <h3 className="mb-4 text-base font-bold">Bảng giá hiện hành</h3>
          <div className="mb-5 flex flex-wrap gap-4">
            <div className="w-44"><Chon nhan="Loại phòng" cacMuc={LOAI_PHONG} coTatCa value={locPhong} onChange={event => setLocPhong(event.target.value)} /></div>
            <div className="w-44"><Chon nhan="Trạng thái" cacMuc={TRANG_THAI} coTatCa value={locTrangThai} onChange={event => setLocTrangThai(event.target.value)} /></div>
          </div>
          {loiTai && <InlineError className="mb-3">{loiTai}</InlineError>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
                  {['Loại phòng', 'Khung giờ', 'Loại ngày'].map(cot => <th key={cot} scope="col" className="px-2.5 py-2.5">{cot}</th>)}
                  <th scope="col" className="px-2.5 py-2.5 text-right">Giá vé</th>
                  {['Áp dụng từ', 'Kết thúc', 'Trạng thái'].map(cot => <th key={cot} scope="col" className="px-2.5 py-2.5">{cot}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {cacDong.map(gia => {
                  const trangThai = trangThaiGia(gia, homNay);
                  const nen = gia.maGia === dongTrung?.maGia ? 'bg-danger-soft' : gia.maGia === maChon ? 'bg-blue-50' : 'hover:bg-canvas';
                  return (
                    <tr key={gia.maGia} onClick={() => chonDong(gia)}
                      className={`cursor-pointer ${nen} ${trangThai === 'Đã kết thúc' ? 'text-muted' : ''}`}>
                      <td className="whitespace-nowrap px-2.5 py-3 font-semibold">
                        <button type="button" aria-pressed={gia.maGia === maChon} className="text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                          {gia.loaiPhong}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-3">{gia.khungGio}</td>
                      <td className="whitespace-nowrap px-2.5 py-3">{gia.loaiNgay}</td>
                      <td className="whitespace-nowrap px-2.5 py-3 text-right font-bold tabular-nums">{dinhDangSo.format(gia.giaVe)}đ</td>
                      <td className="px-2.5 py-3 tabular-nums">{ngayVietNam(gia.ngayApDung)}</td>
                      <td className="px-2.5 py-3 tabular-nums">{ngayVietNam(gia.ngayKetThuc)}</td>
                      <td className="whitespace-nowrap px-2.5 py-3">
                        <span className={'rounded px-2 py-0.5 text-xs font-medium ' + MAU_TRANG_THAI[trangThai]}>{trangThai}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!cacDong.length && <p role="status" className="px-3 py-6 text-center text-sm text-muted">Không có dòng giá nào.</p>}
          </div>
        </Card>

        <Card className="min-w-0 xl:col-span-4">
          <h3 className="mb-4 text-base font-bold">{dongChon ? 'Dòng giá đang chọn' : 'Thêm dòng giá mới'}</h3>
          <form className="space-y-4" onSubmit={luu}>
            <Chon nhan="Loại phòng" cacMuc={LOAI_PHONG} disabled={Boolean(dongChon)} value={hienThi.loaiPhong} onChange={event => doi('loaiPhong', event.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Chon nhan="Khung giờ" cacMuc={KHUNG_GIO} disabled={Boolean(dongChon)} value={hienThi.khungGio} onChange={event => doi('khungGio', event.target.value)} />
              <Chon nhan="Loại ngày" cacMuc={LOAI_NGAY} disabled={Boolean(dongChon)} value={hienThi.loaiNgay} onChange={event => doi('loaiNgay', event.target.value)} />
            </div>
            <label className="block">
              <span className={kieuNhan}>Giá vé (VND)</span>
              <input required inputMode="numeric" disabled={Boolean(dongChon)} className={kieuO + kieuKhoa} value={hienThi.giaVe ? dinhDangSo.format(giaVe) : ''}
                onChange={event => doi('giaVe', event.target.value.replace(/\D/g, '').slice(0, 8))} />
            </label>
            <div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={kieuNhan}>Áp dụng từ</span>
                  <input type="date" required disabled={Boolean(dongChon)} aria-invalid={Boolean(dongTrung)} aria-describedby="thong-bao-gia"
                    className={kieuO + kieuKhoa + (dongTrung ? ' !border-danger' : '')} value={hienThi.ngayApDung} onChange={event => doi('ngayApDung', event.target.value)} />
                </label>
                <label className="block">
                  <span className={kieuNhan}>{dongChon ? 'Kết thúc' : 'Kết thúc (không bắt buộc)'}</span>
                  <input type="date" disabled={daKetThuc} min={dongChon ? ketThucSomNhat : form.ngayApDung}
                    className={kieuO + kieuKhoa + (saiNgay ? ' !border-danger' : '')} value={hienThi.ngayKetThuc ?? ''}
                    onChange={event => dongChon ? setKetThuc(event.target.value) : doi('ngayKetThuc', event.target.value)} />
                </label>
              </div>
              <p id="thong-bao-gia" role="status" className={'mt-1.5 text-xs font-medium leading-relaxed ' + (dongTrung || saiNgay ? 'text-danger' : dongChon ? 'text-muted' : 'text-emerald-700')}>
                {dongChon ? (daKetThuc ? 'Dòng giá đã kết thúc, không đổi được nữa.' : `Chọn ngày áp dụng cuối cùng, từ ${ngayVietNam(ketThucSomNhat)} trở đi.`)
                  : saiNgay ? 'Ngày kết thúc phải từ ngày áp dụng trở đi.'
                    : dongTrung ? (dongTrung.ngayKetThuc
                      ? `Trùng với dòng đang tô đỏ, áp dụng từ ${ngayVietNam(dongTrung.ngayApDung)} đến ${ngayVietNam(dongTrung.ngayKetThuc)}. Hãy chọn khoảng ngày nằm ngoài khoảng này.`
                      : `Trùng với dòng đang tô đỏ, áp dụng từ ${ngayVietNam(dongTrung.ngayApDung)} và chưa kết thúc. Hãy kết thúc dòng đó trước.`)
                      : form.ngayApDung ? 'Không trùng với dòng giá nào cùng loại phòng, khung giờ và loại ngày.' : ''}
              </p>
            </div>
            <div className="rounded-r-lg border-l-4 border-brand bg-blue-50 p-3.5">
              <p className="text-xs font-bold text-blue-900">Giá đã chốt trên vé không thay đổi</p>
              <p className="mt-1 text-xs text-blue-800">Giá mới chỉ áp dụng cho suất chiếu từ ngày áp dụng.</p>
            </div>
            {loiLuu && <InlineError>{loiLuu}</InlineError>}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button type="submit" disabled={dongChon ? !coTheKetThuc : !coTheLuu} className={kieuNutChinh + ' flex-1'}>
                {dongChon ? 'Kết thúc áp dụng' : dangLuu ? 'Đang lưu…' : 'Lưu giá'}
              </button>
              {dongChon && <button type="button" className={kieuNutPhu} onClick={() => chonDong(dongChon)}>Thêm giá mới</button>}
            </div>
            {!dongChon && <p className="text-xs text-muted">Bấm vào một dòng trong bảng để kết thúc áp dụng dòng đó.</p>}
          </form>
        </Card>
      </div>

      {xacNhan && dongChon && (
        <ConfirmDialog open tone="warning" title="Kết thúc áp dụng dòng giá"
          description={`${dongChon.loaiPhong} · ${dongChon.khungGio} · ${dongChon.loaiNgay} · ${dinhDangSo.format(dongChon.giaVe)}đ dùng đến hết ngày ${ngayVietNam(ketThuc)}.`}
          confirmLabel="Kết thúc áp dụng" busy={dangLuu}
          onDismiss={() => setXacNhan(false)} onConfirm={xacNhanKetThuc}>
          {loiKetThuc && <InlineError className="mt-3">{loiKetThuc}</InlineError>}
        </ConfirmDialog>
      )}
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { capNhatThamSo, docThamSo } from '../../api/thamSo';
import Card from '../../components/Card';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import { kieuNutChinh, kieuNutPhu, kieuOQuanLy } from '../quan-ly/kho/giaoDienKho';
import { docGiaTri, hienGiaTri, THAM_SO } from './kiemTraThamSo';

const kieuNhan = 'mb-1.5 block text-xs font-semibold text-ink';
const kieuO = kieuOQuanLy + ' w-full';
const THU_TU = Object.keys(THAM_SO);
const viTri = ten => (THU_TU.includes(ten) ? THU_TU.indexOf(ten) : THU_TU.length);
const ngayGio = chuoi => `${chuoi.slice(8, 10)}/${chuoi.slice(5, 7)}/${chuoi.slice(0, 4)} ${chuoi.slice(11, 16)}`;

export default function ThamSo() {
  const [danhSach, setDanhSach] = useState(null);
  const [loiTai, setLoiTai] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [tenChon, setTenChon] = useState(null);
  const [giaTriMoi, setGiaTriMoi] = useState(null); // null = chưa sửa
  const [dangLuu, setDangLuu] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [thongBao, setThongBao] = useState('');
  const dongThongBao = useCallback(() => setThongBao(''), []);

  useEffect(() => {
    const huy = new AbortController();
    docThamSo(huy.signal)
      .then(ketQua => {
        setDanhSach([...ketQua].sort((a, b) => viTri(a.tenThamSo) - viTri(b.tenThamSo)));
        setLoiTai('');
      })
      .catch(loi => { if (!huy.signal.aborted) setLoiTai(loi.message); });
    return () => huy.abort();
  }, [lanTai]);

  if (!danhSach && loiTai) return <InlineError>{loiTai}</InlineError>;
  if (!danhSach) return <Card><p role="status" className="text-muted">Đang tải tham số…</p></Card>;

  const chon = danhSach.find(item => item.tenThamSo === tenChon) ?? danhSach[0];
  const nhap = giaTriMoi ?? (chon ? hienGiaTri(chon.giaTri) : '');
  const kiemTra = chon ? docGiaTri(chon.tenThamSo, nhap) : {};
  const daDoi = Boolean(chon) && !kiemTra.loi && kiemTra.so !== chon.giaTri;

  function chonThamSo(ten) {
    setTenChon(ten);
    setGiaTriMoi(null);
    setLoiLuu('');
  }

  async function luu(event) {
    event.preventDefault();
    if (!daDoi) return;
    setDangLuu(true);
    setLoiLuu('');
    try {
      await capNhatThamSo(chon.tenThamSo, kiemTra.so);
      setThongBao(`Đã lưu ${chon.tenThamSo} = ${hienGiaTri(kiemTra.so)}.`);
      setGiaTriMoi(null);
      setLanTai(lan => lan + 1);
    } catch (loi) {
      setLoiLuu(loi.message);
    } finally {
      setDangLuu(false);
    }
  }

  return (
    <>
      <div className="mb-5">
        <nav aria-label="Breadcrumb" className="mb-1.5 text-xs">
          <a href="#quan-tri/tham-so-he-thong" className="font-medium text-brand hover:underline">Quản trị</a>
          <span aria-hidden="true" className="mx-1 text-muted">/</span>
          <span aria-current="page" className="text-muted">Tham số</span>
        </nav>
        <h2 className="text-2xl font-bold tracking-tight">Tham số hệ thống</h2>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card className="min-w-0 !p-5 lg:col-span-7 xl:col-span-8">
          <h3 className="mb-3 text-base font-bold">Tham số hiện hành</h3>
          {loiTai && <InlineError className="mb-3">{loiTai}</InlineError>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-canvas text-xs font-semibold text-muted">
                  <th scope="col" className="px-3 py-2.5">Tham số</th>
                  <th scope="col" className="px-3 py-2.5">Ý nghĩa</th>
                  <th scope="col" className="px-3 py-2.5 text-right">Giá trị</th>
                  <th scope="col" className="px-3 py-2.5">Đơn vị</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {danhSach.map(item => (
                  <tr key={item.tenThamSo} onClick={() => chonThamSo(item.tenThamSo)}
                    className={'cursor-pointer ' + (item === chon ? 'bg-blue-50' : 'hover:bg-canvas')}>
                    <td className="px-3 py-3 font-semibold">
                      <button type="button" aria-pressed={item === chon} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                        {item.tenThamSo}
                      </button>
                    </td>
                    <td className="px-3 py-3">{THAM_SO[item.tenThamSo]?.ten ?? item.moTa}</td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums">{hienGiaTri(item.giaTri)}</td>
                    <td className="px-3 py-3 text-muted">{THAM_SO[item.tenThamSo]?.donVi ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {chon && (
          <Card className="min-w-0 !p-5 lg:col-span-5 xl:col-span-4">
            <h3 className="mb-4 text-base font-bold">Cập nhật tham số</h3>
            <form className="space-y-3" onSubmit={luu}>
              <label className="block">
                <span className={kieuNhan}>Tham số</span>
                <input className={kieuO + ' bg-canvas text-muted'} readOnly value={chon.tenThamSo} />
              </label>
              <label className="block">
                <span className={kieuNhan}>Ý nghĩa</span>
                <textarea rows={2} className={kieuO + ' bg-canvas py-2 text-muted'} readOnly value={chon.moTa ?? ''} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={kieuNhan}>Giá trị hiện tại</span>
                  <input className={kieuO + ' bg-canvas text-muted'} readOnly value={hienGiaTri(chon.giaTri)} />
                </label>
                <label className="block">
                  <span className={kieuNhan}>Giá trị mới</span>
                  <input className={kieuO} inputMode="decimal" value={nhap}
                    onChange={event => { setGiaTriMoi(event.target.value); setLoiLuu(''); }} />
                </label>
              </div>
              <p role="status" className={'text-xs font-medium ' + (kiemTra.loi ? 'text-danger' : 'text-muted')}>
                {kiemTra.loi ?? (daDoi ? 'Giá trị hợp lệ.' : 'Chưa thay đổi.')}
              </p>

              <dl className="space-y-2 border-t border-line pt-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Cập nhật lần cuối</dt>
                  <dd className="font-bold tabular-nums">{ngayGio(chon.ngayCapNhat)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Người cập nhật</dt>
                  <dd className="font-bold">{chon.nguoiCapNhat}</dd>
                </div>
              </dl>

              <div className="rounded-r-md border-l-4 border-brand bg-blue-50 p-3 text-xs">
                <p className="font-bold text-blue-900">Phạm vi áp dụng</p>
                <p className="mt-0.5 text-blue-800">{chon.tenThamSo === 'HeSoTangCa'
                  ? 'Hệ số mới áp dụng khi tải bảng lương dự tính, kể cả các kỳ trước.'
                  : 'Giá trị mới áp dụng cho các giao dịch phát sinh sau khi lưu. Phiếu đã tạo giữ hạn cũ.'}</p>
              </div>

              {loiLuu && <InlineError>{loiLuu}</InlineError>}
              <div className="flex items-center gap-3 pt-1">
                <button type="submit" disabled={!daDoi || dangLuu} className={kieuNutChinh + ' flex-1 disabled:opacity-60'}>Lưu tham số</button>
                <button type="button" disabled={dangLuu} className={kieuNutPhu} onClick={() => { setGiaTriMoi(null); setLoiLuu(''); }}>Hủy bỏ</button>
              </div>
            </form>
          </Card>
        )}
      </div>
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </>
  );
}

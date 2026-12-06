import React, { useCallback, useEffect, useRef, useState } from 'react';
import { docKho, nhapTonDauKy } from '../../api/kho';
import FormNguongTon from './kho/FormNguongTon';
import AnhSanPham from './danh-muc/AnhSanPham';
import SkeletonDanhMuc from './danh-muc/SkeletonDanhMuc';
import Icon from '../../components/Icon';
import Card from '../../components/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import Tooltip from '../../components/ui/Tooltip';
import TenRutGon from '../../components/ui/TenRutGon';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import { hopLe, laSoNguyenKhongAm, soLuongToiDa } from './soLuongNhapKho';

const kieuOQuanLy = 'min-h-11 rounded-lg border border-line bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-1';
const kieuNut = 'inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed';
const kieuNutChinh = `${kieuNut} bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted`;
const kieuNutPhu = `${kieuNut} border border-line bg-white text-ink hover:bg-canvas`;
const dinhDangSo = new Intl.NumberFormat('vi-VN');

const maHienThi = ma => `SP${String(ma).padStart(3, '0')}`;
const boDau = chu => chu.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/\p{Mark}/gu, '').replaceAll('đ', 'd');
const trangThaiKho = {
  conHang: { nhan: 'Còn hàng', mau: 'bg-emerald-50 text-emerald-800' },
  duoiNguong: { nhan: 'Dưới ngưỡng', mau: 'bg-amber-50 text-amber-800' },
  hetHang: { nhan: 'Hết hàng', mau: 'bg-danger-soft text-danger' },
  chuaKhoiTao: { nhan: 'Chưa khởi tạo', mau: 'bg-slate-100 text-slate-700' },
};
const layTrangThai = mon => mon.soLuongTon === null ? 'chuaKhoiTao'
  : mon.soLuongTon === 0 ? 'hetHang' : mon.duoiNguong ? 'duoiNguong' : 'conHang';

function TonHienTai({ cacMon, monTimThay, tuKhoa, onTim, onTaiLai, onNhapDauKy, dangTai, trangThaiTaiKho }) {
  const [trangThai, setTrangThai] = useState('');
  const [thuTuTon, setThuTuTon] = useState(null);
  const bang = useRef(null);
  const [monSua, setMonSua] = useState(null);
  const [thongBaoNguong, setThongBaoNguong] = useState('');
  const dongThongBao = useCallback(() => setThongBaoNguong(''), []);
  const dem = { conHang: 0, duoiNguong: 0, hetHang: 0, chuaKhoiTao: 0 };
  for (const mon of cacMon) dem[layTrangThai(mon)]++;

  const chiSo = [
    { ma: '', nhan: 'Tất cả', so: cacMon.length },
    ...Object.entries(trangThaiKho).map(([ma, { nhan }]) => ({ ma, nhan, so: ma === 'duoiNguong' ? cacMon.filter(mon => mon.duoiNguong).length : dem[ma] })),
  ];
  const monDaLoc = monTimThay.filter(mon => !trangThai || (trangThai === 'duoiNguong' ? mon.duoiNguong === true : layTrangThai(mon) === trangThai));
  if (thuTuTon) {
    monDaLoc.sort((a, b) => {
      if (a.soLuongTon === null || b.soLuongTon === null) {
        return Number(a.soLuongTon === null) - Number(b.soLuongTon === null);
      }
      return thuTuTon === 'ascending' ? a.soLuongTon - b.soLuongTon : b.soLuongTon - a.soLuongTon;
    });
  }
  function veDauBang() {
    bang.current?.scrollTo(0, 0);
  }

  function locTrangThai(ma) {
    setTrangThai(ma);
    veDauBang();
  }

  return (
    <Card className="min-w-0 !p-0">
      <h2 className="sr-only">Tồn kho hiện tại</h2>
      <div className="space-y-3 border-b border-line px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <label className="relative w-full min-w-0 sm:max-w-md">
            <span className="sr-only">Tìm sản phẩm</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
            <input type="search" placeholder="Tìm tên hoặc mã sản phẩm…" value={tuKhoa}
              onChange={event => { onTim(event.target.value); veDauBang(); }} className={kieuOQuanLy + ' w-full !pl-9 placeholder:text-muted'} />
          </label>
          <button type="button" onClick={onTaiLai} disabled={dangTai} aria-label="Làm mới tồn kho" title="Làm mới tồn kho"
            className={kieuNutPhu + ' w-11 shrink-0 !px-0'}>
            <Icon name="refresh" className={dangTai ? 'motion-safe:animate-spin' : undefined} />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Lọc nhanh theo trạng thái tồn kho" className="flex flex-wrap gap-1.5">
            {chiSo.map(({ ma, nhan, so }) => (
              <button key={ma} type="button" aria-pressed={trangThai === ma} onClick={() => locTrangThai(ma)}
                className={'min-h-11 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:px-3 sm:text-sm ' +
                  (trangThai === ma ? 'border-brand/30 bg-brand/10 text-brand' : 'border-line bg-canvas text-muted hover:border-brand/25 hover:text-ink')}>
                {nhan} ({dangTai || trangThaiTaiKho ? '—' : dinhDangSo.format(so)})
              </button>
            ))}
          </div>
          <p role="status" className="text-xs text-muted">{dangTai ? 'Đang tải…' : trangThaiTaiKho ? 'Chưa tải được danh sách' : dinhDangSo.format(monDaLoc.length) + ' sản phẩm'}</p>
        </div>
      </div>

      <div ref={bang} className="kho-bang-scroll max-h-[max(12rem,calc(100dvh-23.5rem))] overflow-auto scroll-pt-11 sm:max-h-[max(12rem,calc(100dvh-20rem))] lg:max-h-[max(12rem,calc(100dvh-20rem))]">
        <table className="w-full min-w-[800px] table-fixed border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Danh sách tồn kho hiện tại</caption>
          <colgroup>
            <col className="w-12 sm:w-[10%] lg:w-28" />
            <col />
            <col className="w-20" />
            <col className="w-16 sm:w-[13%] lg:w-32" />
            <col className="w-28" /><col className="w-36" /><col className="w-20" />
          </colgroup>
          <thead className="sticky top-0 z-[2] bg-canvas text-xs text-muted lg:text-[13px]">
            <tr className="[&>th]:border-y [&>th]:border-line">
              <th scope="col" className="py-2.5 pl-2 pr-1 text-left font-semibold sm:pl-4">Mã SP</th>
              <th scope="col" className="px-1 py-2.5 text-left font-semibold sm:px-3">Sản phẩm</th>
              <th scope="col" className="px-1 py-2.5 text-left font-semibold sm:px-3"><abbr title="Đơn vị tính" className="no-underline">ĐVT</abbr></th>
              <th scope="col" aria-sort={thuTuTon ?? 'none'} className="px-1 text-right sm:px-3">
                <button type="button" aria-label="Sắp xếp theo tồn kho"
                  onClick={() => { setThuTuTon(thuTuTon === 'ascending' ? 'descending' : 'ascending'); veDauBang(); }}
                  className="inline-flex min-h-10 items-center justify-end gap-0.5 rounded text-right font-semibold hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:gap-1">
                  Tồn kho <span aria-hidden="true">{thuTuTon === 'ascending' ? '↑' : thuTuTon === 'descending' ? '↓' : '↕'}</span>
                </button>
              </th>
              <th scope="col" className="whitespace-nowrap px-3 text-right font-semibold">Tối thiểu</th>
              <th scope="col" className="px-3 text-left font-semibold">Trạng thái</th>
              <th scope="col" className="px-2 text-center font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody className="[&>tr:not(:last-child)>*]:border-b [&>tr>*]:border-line">
            {dangTai ? <SkeletonDanhMuc cot={['ma', 'ten', 'donVi', 'so', 'so', 'trangThai', 'thaoTac']} soDong={monDaLoc.length || 6} /> : trangThaiTaiKho || monDaLoc.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-3">
                  {trangThaiTaiKho ?? <p role="status" className="px-4 py-3 text-sm text-muted">Không tìm thấy sản phẩm phù hợp.</p>}
                </td>
              </tr>
            ) : monDaLoc.map(mon => {
              const { maSanPham, tenSanPham, donViTinh, soLuongTon, objectKey, mucTonToiThieu } = mon;
              const { nhan, mau } = trangThaiKho[layTrangThai(mon)];
              const soTon = soLuongTon === null ? '—' : dinhDangSo.format(soLuongTon);
              return (
                <tr key={maSanPham} className="hover:bg-brand/[0.035] focus-within:bg-brand/[0.035]">
                  <td className="break-all py-2 pl-2 pr-1 text-xs tabular-nums text-muted sm:pl-4">{maHienThi(maSanPham)}</td>
                  <th scope="row" className="px-1 py-2.5 text-left sm:px-3"><div className="flex min-w-0 items-center gap-2.5"><AnhSanPham objectKey={objectKey} className="h-8 w-8" /><TenRutGon ten={tenSanPham} coTheFocus /></div></th>
                  <td className="break-words px-1 py-2 text-xs text-muted sm:px-3 sm:text-sm">{donViTinh}</td>
                  <td className="px-1 py-2 text-right font-semibold tabular-nums sm:px-3"><span className="block truncate" title={soTon}>{soTon}</span></td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-sm tabular-nums">{mucTonToiThieu === null ? '—' : dinhDangSo.format(mucTonToiThieu)}</td>
                  <td className="py-1 pl-1 pr-2 text-xs sm:pl-5 sm:pr-4 sm:text-[13px]">
                    {soLuongTon === null ? (
                      <button type="button" onClick={() => onNhapDauKy(maSanPham)}
                        aria-label={'Nhập tồn đầu kỳ cho ' + tenSanPham} title={'Nhập tồn đầu kỳ cho ' + tenSanPham}
                        className={'inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-left text-xs font-medium hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ' + mau}>
                        {nhan}<span aria-hidden="true" className="hidden sm:inline">→</span>
                      </button>
                    ) : <span className={'inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ' + mau}>{nhan}</span>}
                  </td>
                  <td className="px-2 text-center">
                    <button type="button" disabled={soLuongTon === null || dangTai} onClick={() => setMonSua(mon)}
                      aria-label={'Sửa ngưỡng ' + tenSanPham} title={soLuongTon === null ? 'Khởi tạo tồn trước khi chỉnh ngưỡng' : 'Sửa mức tồn tối thiểu'}
                      className="inline-grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-brand/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-35">
                      <Icon name="edit" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!trangThaiTaiKho && (
        <footer className="flex min-h-11 items-center rounded-b-lg border-t border-line bg-canvas px-4 py-2 text-xs tabular-nums text-muted">
          <p role="status">{dinhDangSo.format(monDaLoc.length)} sản phẩm</p>
        </footer>
      )}
      {monSua && <FormNguongTon mon={monSua} onClose={() => setMonSua(null)} onSaved={() => {
        setMonSua(null);
        setThongBaoNguong('Đã cập nhật mức tồn tối thiểu.');
        onTaiLai();
      }} />}
      <Toast message={thongBaoNguong} onDismiss={dongThongBao} />
    </Card>
  );
}

function DanhSachSoLuong({ cacMon, soLuongNhap, className, hienTenDayDu }) {
  return (
    <ul aria-label="Sản phẩm đã nhập số lượng" className={`divide-y divide-line overflow-y-auto text-sm ${className}`}>
      {cacMon.map(({ maSanPham, tenSanPham, donViTinh, objectKey }) => {
        const giaTri = soLuongNhap[maSanPham];
        const donVi = donViTinh.toLocaleLowerCase('vi-VN');
        return (
          <li key={maSanPham} className="flex items-center justify-between gap-3 px-0.5 py-2.5">
            <AnhSanPham objectKey={objectKey} className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              {hienTenDayDu ? <p className="break-words font-medium">{tenSanPham}</p>
                : <TenRutGon ten={tenSanPham} coTheFocus />}
              <span className="block text-xs text-muted">{maHienThi(maSanPham)}</span>
            </div>
            {hopLe(giaTri) ? (
              <span className="flex max-w-[65%] shrink-0 items-baseline gap-1 whitespace-nowrap font-semibold tabular-nums">
                <span>{dinhDangSo.format(Number(giaTri))}</span>
                <span className="min-w-0 truncate font-normal text-muted" title={donVi}>{donVi}</span>
              </span>
            ) : <span className="shrink-0 text-danger">Cần sửa</span>}
          </li>
        );
      })}
    </ul>
  );
}

export default function Kho({ user, docBanNhap }) {
  const [dangNhapDauKy, setDangNhapDauKy] = useState(false);
  const [ketQuaDoc, setKetQuaDoc] = useState({});
  const [tuKhoaTon, setTuKhoaTon] = useState('');
  const [tuKhoaNhap, setTuKhoaNhap] = useState('');
  const [trangThaiNhap, setTrangThaiNhap] = useState('tatCa');
  const [maDongDangSua, setMaDongDangSua] = useState(null);
  const [maAnCanhBao, setMaAnCanhBao] = useState(null);
  const [maMoTrucTiep, setMaMoTrucTiep] = useState(null);
  const [soLuongNhap, setSoLuongNhap] = useState({});
  const [dotDoc, setDotDoc] = useState([false]);
  const [dangLuu, setDangLuu] = useState(false);
  const [thongBao, setThongBao] = useState(null);
  const [xacNhanLuu, setXacNhanLuu] = useState(false);
  const dangGui = useRef(false);
  const tieuDeNhap = useRef(null);
  const oTimNhap = useRef(null);
  const bangNhap = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const batDau = performance.now();
    const henGio = [];
    for (const nhap of dotDoc) {
      const capNhat = ketQua => {
        if (controller.signal.aborted) return;
        const hienThi = () => {
          if (!controller.signal.aborted) setKetQuaDoc(cu => ({ ...cu, [nhap]: { dotDoc, ...ketQua } }));
        };
        const conLai = ketQua.loiTai ? 0 : Math.max(0, 500 - (performance.now() - batDau));
        if (conLai > 0) henGio.push(window.setTimeout(hienThi, conLai));
        else hienThi();
      };
      docKho(nhap, controller.signal)
        .then(cacMon => capNhat({ cacMon }))
        .catch(error => {
          const loiTai = error.status ? error.message : 'Chưa tải được kho. Kiểm tra kết nối rồi thử lại.';
          capNhat({ loiTai });
        });
    }
    return () => {
      controller.abort();
      henGio.forEach(window.clearTimeout);
    };
  }, [dotDoc]);

  const dongToast = useCallback(() => setThongBao(cu => cu?.loi ? cu : null), []);

  const ketQuaTab = ketQuaDoc[dangNhapDauKy];
  const dangTai = ketQuaTab?.dotDoc !== dotDoc;
  const loiTai = dangTai ? null : ketQuaTab.loiTai;
  const giuTonTrongLucTai = !dangNhapDauKy && dangTai && !!ketQuaTab?.cacMon;
  const cacMon = dangTai && !giuTonTrongLucTai ? [] : ketQuaTab.cacMon ?? [];
  const tuKhoa = dangNhapDauKy ? tuKhoaNhap : tuKhoaTon;
  const setTuKhoa = dangNhapDauKy ? setTuKhoaNhap : setTuKhoaTon;
  const tim = boDau(tuKhoa.trim());
  const monTimThay = cacMon.filter(mon =>
    boDau(`${maHienThi(mon.maSanPham)} ${mon.maSanPham} ${mon.tenSanPham}`).includes(tim));
  const monDangNhap = dangNhapDauKy ? cacMon.filter(mon => soLuongNhap[mon.maSanPham]) : [];
  const soDongHopLe = monDangNhap.filter(mon => hopLe(soLuongNhap[mon.maSanPham])).length;
  const monTrongBoLoc = trangThaiNhap === 'tatCa' ? monTimThay : monTimThay.filter(({ maSanPham }) =>
    maSanPham === maDongDangSua || hopLe(soLuongNhap[maSanPham]) === (trangThaiNhap === 'daNhap'));
  const coDongLoi = soDongHopLe !== monDangNhap.length;
  const coTheLuu = !dangTai && !loiTai && !dangLuu && soDongHopLe > 0 && !coDongLoi;
  const danhSachChoNhap = ketQuaDoc[true]?.cacMon;
  const soDongBanNhap = danhSachChoNhap
    ? danhSachChoNhap.filter(({ maSanPham }) => !!soLuongNhap[maSanPham]).length
    : Object.values(soLuongNhap).filter(Boolean).length;
  const daHoanTat = !dangTai && !loiTai && cacMon.length === 0;
  const soChuaKhoiTao = dangNhapDauKy ? cacMon.length : cacMon.filter(mon => mon.soLuongTon === null).length;

  useEffect(() => {
    if (!dangNhapDauKy || dangTai || maMoTrucTiep === null) return;
    const oNhap = document.getElementById('nhap-ton-dau-ky-' + maMoTrucTiep);
    (oNhap ?? oTimNhap.current ?? tieuDeNhap.current)?.focus();
    setMaMoTrucTiep(null);
  }, [dangNhapDauKy, dangTai, maMoTrucTiep]);

  useUnsavedChanges(docBanNhap, {
    hasDraft: soDongBanNhap > 0,
    busy: dangLuu,
    title: 'Bản nháp nhập đầu kỳ',
    summary: `${soDongBanNhap} sản phẩm đã nhập`,
    description: 'Các dòng nhập tồn đầu kỳ sẽ bị bỏ khi bạn rời trang này.',
    cancelLabel: 'Tiếp tục nhập',
  });

  const taiLai = () => setDotDoc([dangNhapDauKy]);

  function chonTab(nhap) {
    if (dangNhapDauKy === nhap) return;
    setMaDongDangSua(null);
    setDangNhapDauKy(nhap);
    if (nhap || dotDoc.length !== 2) setDotDoc([nhap]);
    window.scrollTo(0, 0);
  }

  function moNhapDauKy(maSanPham) {
    setTuKhoaNhap(maSanPham == null ? '' : maHienThi(maSanPham));
    setTrangThaiNhap('tatCa');
    setMaMoTrucTiep(maSanPham ?? null);
    chonTab(true);
  }

  function locDongNhap(trangThai) {
    setTrangThaiNhap(trangThai);
    bangNhap.current?.scrollTo(0, 0);
  }

  function capNhatSoLuong(maSanPham, giaTri) {
    setSoLuongNhap(cu => ({ ...cu, [maSanPham]: giaTri.trim() }));
    setMaAnCanhBao(null);
    setThongBao(cu => cu?.loi ? null : cu);
  }

  function dieuHuongONhap(event, maSanPham) {
    if (event.key === 'Escape') {
      setMaAnCanhBao(maSanPham);
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const oTiepTheo = event.currentTarget.closest('tr')?.nextElementSibling?.querySelector('input');
    (oTiepTheo ?? oTimNhap.current)?.focus();
  }

  async function luu() {
    if (!coTheLuu || dangGui.current) return;
    dangGui.current = true;
    setDangLuu(true);
    setThongBao(null);
    try {
      const cacDong = monDangNhap.map(({ maSanPham }) => ({ maSanPham, soLuong: Number(soLuongNhap[maSanPham]) }));
      const ketQua = await nhapTonDauKy(cacDong);
      setSoLuongNhap({});
      setThongBao({ text: `Đã lưu tồn đầu kỳ cho ${ketQua.soDong} sản phẩm.` });
      setDotDoc([true, false]);
    } catch (error) {
      const coTheDaLuu = !error.status || error.status >= 500;
      setThongBao({ loi: true, text: coTheDaLuu
        ? 'Chưa xác nhận được kết quả lưu. Danh sách sẽ được tải lại để bạn kiểm tra.'
        : error.message });
      if (coTheDaLuu || error.maKetQua === 'DA_CO_TON' || error.maKetQua === 'DU_LIEU_KHONG_HOP_LE') taiLai();
    } finally {
      dangGui.current = false;
      setDangLuu(false);
      setXacNhanLuu(false);
    }
  }

  const trangThaiTaiKho = loiTai ? (
    <InlineError className="mx-4 mb-4">
      <p>{loiTai}</p>
      <button type="button" onClick={taiLai} className={`${kieuNutPhu} mt-3`}>Tải lại</button>
    </InlineError>
  ) : dangTai ? (
    <p role="status" className="border-t border-line p-5 text-sm text-muted">Đang tải danh sách kho…</p>
  ) : null;

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-[9] -mt-2 flex flex-wrap gap-5 border-b border-line bg-canvas pt-2"
        role="group" aria-label="Màn hình kho">
        {[{ nhan: 'Tồn hiện tại', nhap: false }, { nhan: 'Nhập đầu kỳ', nhap: true }].map(({ nhan, nhap }) => (
          <button key={nhan} type="button" aria-pressed={dangNhapDauKy === nhap} disabled={dangLuu}
            aria-describedby={nhap && soChuaKhoiTao > 0 ? 'so-san-pham-cho-nhap' : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-[3px] px-0.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed ${dangNhapDauKy === nhap
              ? 'border-brand font-bold text-brand' : 'border-transparent font-medium text-muted hover:text-brand'}`}
            onClick={() => chonTab(nhap)}>
            {nhan}
            {nhap && soChuaKhoiTao > 0 && (
              <>
                <span aria-hidden="true" title={soChuaKhoiTao + ' sản phẩm chưa khởi tạo'}
                  className="rounded-full bg-brand/10 px-1.5 text-xs leading-5 tabular-nums text-brand">{dinhDangSo.format(soChuaKhoiTao)}</span>
                <span hidden id="so-san-pham-cho-nhap">{dinhDangSo.format(soChuaKhoiTao)} sản phẩm chưa khởi tạo</span>
              </>
            )}
          </button>
        ))}
      </div>

      {thongBao?.loi && <InlineError>{thongBao.text}</InlineError>}
      <Toast message={!thongBao?.loi && thongBao?.text} onDismiss={dongToast} />
      {!dangNhapDauKy ? (
        <TonHienTai cacMon={cacMon} monTimThay={monTimThay} tuKhoa={tuKhoa} onTim={setTuKhoa}
          onTaiLai={taiLai} onNhapDauKy={moNhapDauKy} dangTai={dangTai} trangThaiTaiKho={giuTonTrongLucTai ? null : trangThaiTaiKho} />
      ) : (
        <div className={'grid items-start gap-4 ' + (!daHoanTat && !loiTai ? 'xl:grid-cols-[minmax(0,1fr)_20rem]' : '')}>
          <Card className="min-w-0 !p-0">
            <div className="px-4 pb-3 pt-4 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div>
                  <h2 ref={tieuDeNhap} tabIndex={-1}
                    className="text-lg font-bold focus:outline-none">Nhập tồn đầu kỳ</h2>
                  {!dangTai && !loiTai && !daHoanTat && (
                    <p className="mt-0.5 text-sm text-muted">{cacMon.length} sản phẩm cần khởi tạo tồn kho</p>
                  )}
                  {dangTai && <div aria-hidden="true" className="mt-1 h-4 w-52 rounded bg-canvas" />}
                </div>
                {cacMon.length > 0 && (
                  <div className="w-36 shrink-0 pt-0.5">
                    <p className="mb-1.5 text-right text-sm font-semibold tabular-nums text-brand">Đã nhập {soDongHopLe}/{cacMon.length}</p>
                    <progress aria-label="Tiến độ nhập tồn đầu kỳ" value={soDongHopLe} max={cacMon.length}
                      className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand" />
                  </div>
                )}
              </div>
              {!daHoanTat && !loiTai && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <label className="relative w-full min-w-0 sm:max-w-sm md:w-auto md:min-w-52 md:flex-1">
                    <span className="sr-only">Tìm sản phẩm</span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">
                      <circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" strokeLinecap="round" />
                    </svg>
                    <input ref={oTimNhap} type="search" placeholder="Tìm theo tên hoặc mã sản phẩm" value={tuKhoa}
                      onChange={event => setTuKhoa(event.target.value)} className={kieuOQuanLy + ' w-full !pl-9'} />
                  </label>
                  {!dangTai && (
                    <div role="group" aria-label="Trạng thái nhập số lượng đầu kỳ"
                      className="flex flex-wrap items-center gap-1.5">
                      {[
                        { ma: 'tatCa', nhan: 'Tất cả', so: cacMon.length },
                        { ma: 'chuaNhap', nhan: 'Chưa nhập', so: cacMon.length - soDongHopLe },
                        { ma: 'daNhap', nhan: 'Đã nhập', so: soDongHopLe },
                      ].map(({ ma, nhan, so }) => (
                        <button key={ma} type="button" aria-pressed={trangThaiNhap === ma} disabled={dangLuu}
                          onClick={() => locDongNhap(ma)}
                          className={'min-h-11 rounded-lg border px-2.5 text-xs font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:px-3 sm:text-sm ' +
                            (trangThaiNhap === ma ? 'border-brand/30 bg-brand/10 text-brand' : 'border-line bg-canvas text-muted hover:border-brand/25 hover:text-ink')}>
                          {nhan} ({dinhDangSo.format(so)})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {dangTai ? (
              <div className="border-t border-line" role="status" aria-label="Đang tải danh sách kho">
                <span className="sr-only">Đang tải danh sách kho…</span>
                <table className="w-full table-fixed text-sm" aria-hidden="true">
                  <colgroup><col /><col className="w-16 sm:w-24" /><col className="w-32 sm:w-36" /></colgroup>
                  <thead className="bg-canvas text-xs text-muted">
                    <tr><th className="h-11 px-4 text-left font-semibold">Sản phẩm</th><th className="px-3 text-left font-semibold">ĐVT</th><th className="px-4 text-right font-semibold">Tồn đầu kỳ</th></tr>
                  </thead>
                  <tbody><SkeletonDanhMuc cot={['ten', 'donVi', 'trangThai']} /></tbody>
                </table>
              </div>
            ) : loiTai ? trangThaiTaiKho : daHoanTat ? (
              <div className="flex flex-col items-center border-t border-line px-4 py-10 text-center">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
                  className="mb-3 h-10 w-10 rounded-lg bg-emerald-50 p-2 text-emerald-700" aria-hidden="true">
                  <path d="M12 22 3.8 17.3a1.5 1.5 0 0 1-.8-1.3V8a1.5 1.5 0 0 1 .8-1.3l7.4-4.2a1.5 1.5 0 0 1 1.6 0l7.4 4.2a1.5 1.5 0 0 1 .8 1.3v5.3M3.2 7.4 12 12.5l8.8-5.1M7.6 4.6l8.8 5.1M12 12.5v9.3m3.4-3.2 2.1 2.1 4-4" />
                </svg>
                <h3 className="text-base font-semibold">Đã hoàn tất khởi tạo tồn kho</h3>
                <p className="mt-1 text-sm text-muted">Tất cả sản phẩm tại cụm rạp này đã được khởi tạo tồn đầu kỳ.</p>
                <button type="button" className={kieuNutPhu + ' mt-4'} onClick={() => { setTuKhoa(''); chonTab(false); }}>Xem tồn kho hiện tại</button>
              </div>
            ) : monTrongBoLoc.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5">
                {monTimThay.length === 0 ? (
                  <>
                    <p role="status" className="text-sm text-muted">Không tìm thấy sản phẩm phù hợp</p>
                    <button type="button" onClick={() => { setTuKhoa(''); oTimNhap.current?.focus(); }}
                      className={kieuNutPhu}>Xóa từ khóa</button>
                  </>
                ) : (
                  <>
                    <p role="status" className="text-sm text-muted">Không có sản phẩm khớp với trạng thái đã chọn</p>
                    <button type="button" className={kieuNutPhu} onClick={() => { locDongNhap('tatCa'); oTimNhap.current?.focus(); }}>
                      Xem tất cả dòng
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div ref={bangNhap} className="kho-bang-scroll max-h-[max(15rem,calc(100dvh-24rem))] overflow-auto scroll-pt-11 md:max-h-[max(15rem,calc(100dvh-21.25rem))]">
                <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
                  <colgroup>
                    <col />
                    <col className="w-16 sm:w-24" />
                    <col className="w-32 sm:w-36" />
                  </colgroup>
                  <thead className="sticky top-0 z-[2] bg-canvas text-[13px] text-muted">
                    <tr>
                      <th scope="col" className="border-y border-line py-2.5 pl-4 pr-3 text-left font-semibold sm:pl-5">Sản phẩm</th>
                      <th scope="col" className="border-y border-line px-3 py-2.5 text-left font-semibold"><abbr title="Đơn vị tính" className="no-underline">ĐVT</abbr></th>
                      <th scope="col" className="border-y border-line py-2.5 pl-2 pr-9 text-right font-semibold sm:pr-11">Tồn đầu kỳ</th>
                    </tr>
                  </thead>
                  <tbody className="[&>tr:not(:last-child)>*]:border-b [&>tr>*]:border-line">
                    {monTrongBoLoc.map(({ maSanPham, tenSanPham, donViTinh, objectKey }) => {
                      const giaTri = soLuongNhap[maSanPham] ?? '';
                      const daNhap = hopLe(giaTri);
                      const sai = !!giaTri && !daNhap;
                      const maCanhBao = 'loi-so-luong-' + maSanPham;
                      return (
                        <tr key={maSanPham}>
                          <th scope="row" className="py-1.5 pl-4 pr-3 text-left sm:pl-5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <AnhSanPham objectKey={objectKey} className="h-8 w-8" />
                              <div className="min-w-0 flex-1">
                                <TenRutGon ten={tenSanPham} coTheFocus />
                                <span className="block text-xs font-normal text-muted">{maHienThi(maSanPham)}</span>
                              </div>
                            </div>
                          </th>
                          <td className="break-words px-3 py-1.5 text-muted">{donViTinh}</td>
                          <td className="py-1.5 pl-2 pr-4 sm:pr-5">
                            <div className="group/so-luong relative flex items-center gap-2"
                              onMouseEnter={() => setMaAnCanhBao(null)}>
                              <input id={'nhap-ton-dau-ky-' + maSanPham} value={giaTri} placeholder="Nhập SL" inputMode="numeric" disabled={dangLuu}
                                aria-label={'Số lượng đầu kỳ ' + tenSanPham} aria-invalid={sai || undefined}
                                aria-describedby={sai ? maCanhBao : undefined}
                                onFocus={event => { setMaDongDangSua(maSanPham); setMaAnCanhBao(null); event.currentTarget.select(); }}
                                onBlur={() => setMaDongDangSua(null)} onKeyDown={event => dieuHuongONhap(event, maSanPham)}
                                onChange={event => capNhatSoLuong(maSanPham, event.target.value)}
                                className={kieuOQuanLy + ' min-w-0 w-full !px-2 text-right font-semibold tabular-nums placeholder:font-normal placeholder:text-muted disabled:bg-canvas ' + (
                                  sai ? '!border-danger !bg-danger-soft text-danger focus:ring-danger' : daNhap ? '!border-emerald-600 !bg-emerald-50/50' : '')} />
                              <span className="grid h-4 w-4 shrink-0 place-items-center" aria-hidden="true">
                                {sai ? (
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"
                                    className="h-4 w-4 text-danger"><circle cx="12" cy="12" r="9" /><path d="M12 8v5m0 3h.01" /></svg>
                                ) : daNhap && (
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"
                                    className="h-4 w-4 text-emerald-700"><path d="m5 12 4 4L19 6" /></svg>
                                )}
                              </span>
                              {sai && (
                                <div
                                  className={'invisible absolute right-full top-1/2 z-[1] w-36 -translate-y-1/2 pr-2 sm:w-56 ' +
                                    (maAnCanhBao === maSanPham ? '' : 'group-hover/so-luong:visible group-focus-within/so-luong:visible')}>
                                  <Tooltip id={maCanhBao} tone="danger">
                                    {laSoNguyenKhongAm(giaTri)
                                      ? `Số lượng tối đa là ${dinhDangSo.format(soLuongToiDa)}.`
                                      : 'Nhập số nguyên từ 0 trở lên.'}
                                  </Tooltip>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {!dangTai && cacMon.length > 0 && (
              <p className="flex items-start gap-2 border-t border-line px-4 py-3 text-sm text-muted sm:px-5">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
                  className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></svg>
                Để trống nếu chưa muốn khởi tạo. Nhập 0 nếu sản phẩm chưa có hàng trong kho.
              </p>
            )}
          </Card>

          {!daHoanTat && !loiTai && (
            <Card className="flex min-w-0 flex-col !p-4 sm:!p-5 xl:sticky xl:top-[7.75rem] xl:max-h-[calc(100dvh-10.25rem)]">
              <h2 className="shrink-0 border-b border-line pb-3 text-base font-bold">Tóm tắt nhập đầu kỳ</h2>
              {dangTai ? (
                <div aria-hidden="true" className="divide-y divide-line">
                  {[1, 2, 3].map(dong => <div key={dong} className="flex items-center gap-3 py-3">
                    <span className="h-8 w-8 shrink-0 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
                    <span className="h-3 flex-1 rounded bg-slate-200 motion-safe:animate-pulse" />
                    <span className="h-3 w-12 rounded bg-slate-200 motion-safe:animate-pulse" />
                  </div>)}
                </div>
              ) : monDangNhap.length > 0 ? (
                <DanhSachSoLuong cacMon={monDangNhap} soLuongNhap={soLuongNhap} className="min-h-0 max-h-72" />
              ) : <p className="py-3 text-sm text-muted">Chưa có sản phẩm được nhập số lượng.</p>}
              <div className="shrink-0 border-t border-line pt-3">
                <button type="button" onClick={() => setXacNhanLuu(true)}
                  className={kieuNutChinh + ' w-full'} disabled={!coTheLuu}>
                  {dangLuu ? 'Đang lưu…' : 'Lưu tồn đầu kỳ (' + soDongHopLe + ')'}
                </button>
              </div>
            </Card>
          )}
        </div>
      )}

      <ConfirmDialog open={xacNhanLuu} title="Xác nhận nhập tồn đầu kỳ"
        description={<>Bạn đang chuẩn bị khởi tạo tồn kho cho <strong className="text-ink">{soDongHopLe} sản phẩm</strong> tại{' '}
          <strong className="text-ink">{user.tenCumRap || 'cụm rạp đang trực'}</strong>.</>}
        cancelLabel="Kiểm tra lại" confirmLabel="Xác nhận lưu" busyLabel="Đang lưu…"
        busy={dangLuu} confirmDisabled={!coTheLuu} onConfirm={luu} onDismiss={() => setXacNhanLuu(false)}>
        <DanhSachSoLuong cacMon={monDangNhap} soLuongNhap={soLuongNhap} hienTenDayDu
          className="my-4 min-h-16 max-h-60 border-y border-line" />
        <p className="shrink-0 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Sau khi lưu, các sản phẩm này sẽ không thể khởi tạo tồn đầu kỳ lần nữa.
        </p>
      </ConfirmDialog>
    </div>
  );
}

import React, { useId, useRef, useState } from 'react';
import Card from '../../../components/Card';
import Icon from '../../../components/Icon';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import TenRutGon from '../../../components/ui/TenRutGon';
import AnhSanPham from '../danh-muc/AnhSanPham';
import SkeletonDanhMuc from '../danh-muc/SkeletonDanhMuc';
import { hopLe } from '../soLuongNhapKho';
import OSoLuongKho from './OSoLuongKho';
import { boDau, dinhDangSo, khopTuKhoa, kieuNutChinh, kieuNutPhu, kieuOQuanLy, maHienThi } from './giaoDienKho';

const so = giaTri => dinhDangSo.format(giaTri);
const tieuDeCot = 'h-11 border-y border-line px-3 font-semibold';

function ChenhLech({ giaTri }) {
  if (giaTri === null || giaTri === undefined) return <span className="text-muted">—</span>;
  if (giaTri === 0) return <span className="text-muted">0</span>;
  return <span className={'rounded-md px-2 py-1 font-semibold ' + (giaTri > 0
    ? 'bg-emerald-50 text-emerald-800' : 'bg-danger-soft text-danger')}>
    {giaTri > 0 && '+'}{so(giaTri)}
  </span>;
}

function DongTomTat({ dong, onGhiChu, disabled }) {
  const { mon, nhap, hopLeSoDem, canDoiChieu, chenhLech } = dong;
  const [moGhiChu, setMoGhiChu] = useState(false);
  const idGhiChu = useId();
  const coChenhLech = chenhLech !== null && chenhLech !== 0;
  const ghiChu = nhap.ghiChu.trim();

  return (
    <li className="space-y-1.5 py-2.5 pr-1">
      <div className="flex items-start gap-2.5">
        <AnhSanPham objectKey={mon.objectKey} className="mt-0.5 h-8 w-8" />
        <div className="min-w-0 flex-1">
          {onGhiChu ? <TenRutGon ten={mon.tenSanPham} coTheFocus /> : <p className="break-words font-medium">{mon.tenSanPham}</p>}
          <span className="block text-xs text-muted">{maHienThi(mon.maSanPham)}</span>
        </div>
        {canDoiChieu ? <span className="shrink-0 text-xs font-medium text-amber-800">Cần đếm lại</span>
          : hopLeSoDem ? <div className="shrink-0 text-right text-xs tabular-nums"><ChenhLech giaTri={chenhLech} /></div>
          : <span className="shrink-0 text-xs font-medium text-danger">Cần sửa số đếm</span>}
      </div>
      {hopLeSoDem && (
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-2 pl-[2.625rem]">
          <p className="text-xs tabular-nums text-muted">
            {so(mon.soLuongTon)} → <strong className="font-semibold text-ink">{so(Number(nhap.giaTri))}</strong>{' '}
            {mon.donViTinh.toLocaleLowerCase('vi-VN')}
          </p>
          {onGhiChu && coChenhLech && (
            <button type="button" disabled={disabled} aria-expanded={moGhiChu} aria-controls={idGhiChu}
              aria-label={(ghiChu ? 'Sửa ghi chú ' : 'Thêm ghi chú ') + mon.tenSanPham}
              onClick={() => setMoGhiChu(mo => !mo)}
              className="ml-auto inline-flex min-h-9 items-center gap-1 rounded px-1.5 text-xs font-medium text-brand hover:bg-brand/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:text-muted">
              <Icon name="note" className="h-3.5 w-3.5" />{ghiChu ? 'Sửa ghi chú' : 'Ghi chú'}
            </button>
          )}
        </div>
      )}
      {canDoiChieu && (
        <div className="space-y-1 pl-[2.625rem] text-xs text-muted">
          <p>Số đếm trước đó {hopLe(nhap.giaTri) ? so(Number(nhap.giaTri)) : nhap.giaTri}</p>
          {ghiChu && <p className="break-words">{ghiChu}</p>}
        </div>
      )}
      {onGhiChu && coChenhLech && (
        <div id={idGhiChu} hidden={!moGhiChu}>
          <input value={nhap.ghiChu} maxLength={300} disabled={disabled}
            aria-label={'Ghi chú kiểm kê ' + mon.tenSanPham} placeholder="Ghi chú (tùy chọn)"
            onChange={event => onGhiChu(mon.maSanPham, { ghiChu: event.target.value })}
            className={kieuOQuanLy + ' w-full placeholder:text-muted disabled:bg-canvas'} />
        </div>
      )}
      {!onGhiChu && coChenhLech && ghiChu && <p className="break-words text-xs text-muted">{ghiChu}</p>}
    </li>
  );
}

function DanhSachKiemKe({ cacDong, onGhiChu, disabled }) {
  return (
    <ul aria-label="Sản phẩm đã nhập số đếm" className="kho-bang-scroll min-h-0 max-h-72 divide-y divide-line overflow-y-auto text-sm">
      {cacDong.map(dong => <DongTomTat key={dong.mon.maSanPham} dong={dong} onGhiChu={onGhiChu} disabled={disabled} />)}
    </ul>
  );
}

export default function KiemKe({ kho, tenCumRap, onNhapDauKy }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [boLoc, setBoLoc] = useState('tatCa');
  const [maDangNhap, setMaDangNhap] = useState(null);
  const [xacNhan, setXacNhan] = useState(false);
  const bang = useRef(null);
  const oTim = useRef(null);
  const nutTatCa = useRef(null);
  const nutCanDemLai = useRef(null);
  const {
    cacMon, cacDong, banNhap, dongThieu, soHopLe, soChenhLech, soCanDoiChieu,
    dangTai, loiTai, loiLuu, canTaiLai, dangLuu, coTheLuu,
    taiLai, suaSoDem, xacNhanDemLai, capNhatDong, boDongThieu, luu,
  } = kho;
  const tim = boDau(tuKhoa.trim());
  const dongTheoMa = new Map(cacDong.map(dong => [dong.mon.maSanPham, dong]));
  const soThieu = cacDong.filter(dong => dong.chenhLech < 0).length;
  const soThua = soChenhLech - soThieu;
  const boLocNhanh = [
    { ma: 'tatCa', nhan: 'Tất cả', dem: cacMon.length },
    { ma: 'chuaDem', nhan: 'Chưa đếm', dem: cacMon.length - soHopLe },
    { ma: 'daDem', nhan: 'Đã đếm', dem: soHopLe },
    { ma: 'chenhLech', nhan: 'Chênh lệch', dem: soChenhLech },
  ];
  if (soCanDoiChieu > 0) boLocNhanh.push({ ma: 'canDemLai', nhan: 'Cần đếm lại', dem: soCanDoiChieu });
  const boLocHienTai = boLoc === 'canDemLai' && soCanDoiChieu === 0 ? 'tatCa' : boLoc;
  const ketQuaTim = cacMon.filter(mon => {
    if (!khopTuKhoa(mon, tim)) return false;
    if (boLocHienTai === 'tatCa' || mon.maSanPham === maDangNhap) return true;
    const dong = dongTheoMa.get(mon.maSanPham);
    if (boLocHienTai === 'chuaDem') return !dong?.hopLeSoDem;
    if (boLocHienTai === 'daDem') return !!dong?.hopLeSoDem;
    if (boLocHienTai === 'canDemLai') return !!dong?.canDoiChieu;
    return !!dong?.chenhLech;
  });
  const coDanhSach = !loiTai && (dangTai || cacMon.length > 0);
  const nhanTaiLai = canTaiLai ? 'Tải lại để đối chiếu' : 'Làm mới';

  function timKiem(giaTri) {
    setTuKhoa(giaTri);
    bang.current?.scrollTo(0, 0);
  }

  function chonBoLoc(ma) {
    setBoLoc(ma);
    bang.current?.scrollTo(0, 0);
  }

  function focusDongTiepTheo(event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const oTiepTheo = event.currentTarget.closest('tr')?.nextElementSibling?.querySelector('input');
    (oTiepTheo ?? oTim.current)?.focus();
  }

  function xacNhanDong(dong) {
    xacNhanDemLai(dong.mon);
    if (boLocHienTai !== 'canDemLai') {
      oTim.current?.focus({ preventScroll: true });
    } else if (soCanDoiChieu === 1) {
      chonBoLoc('tatCa');
      nutTatCa.current?.focus({ preventScroll: true });
    } else {
      nutCanDemLai.current?.focus({ preventScroll: true });
    }
  }

  async function xacNhanLuu() {
    await luu();
    setXacNhan(false);
  }

  return (
    <>
      {loiLuu && <InlineError>{loiLuu}</InlineError>}
      {soCanDoiChieu > 0 && !dangTai && !loiTai && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <p>Tồn đã thay đổi ở {so(soCanDoiChieu)} sản phẩm. Kiểm đếm lại các dòng được đánh dấu trước khi lưu.</p>
          {(tim || boLocHienTai !== 'canDemLai') && (
            <button type="button" onClick={() => { timKiem(''); chonBoLoc('canDemLai'); nutCanDemLai.current?.focus({ preventScroll: true }); }}
              className={kieuNutPhu}>Xem dòng cần đếm lại</button>
          )}
        </div>
      )}
      {dongThieu.length > 0 && !dangTai && !loiTai && (
        <InlineError>
          <p>Các dòng {dongThieu.map(([id]) => maHienThi(id)).join(', ')} không còn trong danh sách tồn.</p>
          <button type="button" onClick={boDongThieu} className={kieuNutPhu + ' mt-2'}>Bỏ số đếm của các dòng này</button>
        </InlineError>
      )}
      <div className={'grid items-start gap-4 ' + (coDanhSach ? 'xl:grid-cols-[minmax(0,1fr)_20rem]' : '')}>
        <Card className="min-w-0 !p-0">
          <div className="px-4 pb-3 pt-4 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Kiểm kê tồn kho</h2>
                <p className="mt-1 text-sm text-muted">Hoàn tất giao món hoặc hủy đơn chưa thanh toán trước khi kiểm kê sản phẩm liên quan. Nếu có giao dịch trong lúc đếm, hãy tải lại và đếm lại.</p>
                {coDanhSach && <p role="status" className="mt-0.5 text-sm text-muted">
                  {dangTai ? 'Đang tải danh sách kiểm kê…' : `${so(cacMon.length)} sản phẩm cần kiểm kê`}
                </p>}
              </div>
              {!dangTai && coDanhSach && (
                <div className="w-32 shrink-0 pt-0.5 sm:w-36">
                  <p aria-live="polite" className="mb-1.5 text-right text-sm font-semibold tabular-nums text-brand">
                    Đã đếm {so(soHopLe)}/{so(cacMon.length)}
                  </p>
                  <progress aria-label="Tiến độ kiểm kê" value={soHopLe} max={cacMon.length}
                    className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-brand" />
                </div>
              )}
            </div>
            <div className="kiem-ke-toolbar mt-3">
              <div className="kiem-ke-tools" data-kiem-ke-loc={coDanhSach && !dangTai ? (soCanDoiChieu ? 'day-du' : 'co-ban') : undefined}>
                {coDanhSach && <label className="relative col-start-1 row-start-1 min-w-0">
                  <span className="sr-only">Tìm sản phẩm kiểm kê</span>
                  <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
                  <input ref={oTim} type="search" value={tuKhoa} onChange={event => timKiem(event.target.value)}
                    placeholder="Tìm sản phẩm…" className={kieuOQuanLy + ' w-full !pl-9 placeholder:text-muted'} />
                </label>}
                {coDanhSach && !dangTai && (
                  <div role="group" aria-label="Lọc theo trạng thái kiểm kê" className="kiem-ke-filters flex flex-wrap gap-1.5">
                    {boLocNhanh.map(({ ma, nhan, dem }) => {
                      const selected = boLocHienTai === ma;
                      const canDemLai = ma === 'canDemLai';
                      const mau = canDemLai
                        ? selected ? 'border-amber-400 bg-amber-100 text-amber-900' : 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400'
                        : selected ? 'border-brand/30 bg-brand/10 text-brand' : 'border-line bg-canvas text-muted hover:border-brand/25 hover:text-ink';
                      return (
                        <button key={ma} ref={ma === 'tatCa' ? nutTatCa : canDemLai ? nutCanDemLai : undefined}
                          type="button" aria-pressed={selected} disabled={dangLuu} onClick={() => chonBoLoc(ma)}
                          className={'inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:px-3 sm:text-sm ' + mau}>
                          {canDemLai && <Icon name="warning" className="h-3.5 w-3.5" />}
                          {nhan} ({so(dem)})
                        </button>
                      );
                    })}
                  </div>
                )}
                <button type="button" onClick={taiLai} disabled={dangTai || dangLuu}
                  className={kieuNutPhu + ' kiem-ke-refresh justify-self-start gap-2' + (coDanhSach ? ' w-11 !px-0' : '')}
                  aria-label={nhanTaiLai + ' danh sách kiểm kê'} title={nhanTaiLai}>
                  <Icon name="refresh" className={dangTai ? 'h-4 w-4 motion-safe:animate-spin' : 'h-4 w-4'} />
                  {!coDanhSach && <span>{nhanTaiLai}</span>}
                </button>
              </div>
            </div>
          </div>
          {loiTai ? <InlineError className="mx-4 mb-4">{loiTai}</InlineError>
            : !coDanhSach ? (
              <div className="border-t border-line px-4 py-8 text-center">
                <Icon name="package" className="mx-auto mb-2 h-8 w-8 text-muted" />
                <h3 className="font-semibold">Chưa có sản phẩm để kiểm kê</h3>
                <p className="mt-1 text-sm text-muted">Khởi tạo tồn kho tại cụm rạp trước khi kiểm kê.</p>
                <button type="button" className={kieuNutPhu + ' mt-4'} onClick={onNhapDauKy}>Nhập tồn đầu kỳ</button>
              </div>
            ) : (
              <div ref={bang} aria-busy={dangTai} className="kho-bang-scroll max-h-[max(15rem,calc(100dvh-21.25rem))] overflow-auto scroll-pt-11">
                <table className="w-full min-w-[620px] table-fixed border-separate border-spacing-0 text-sm">
                  <caption className="sr-only">Danh sách sản phẩm kiểm kê</caption>
                  <colgroup><col /><col className="w-16" /><col className="w-32" /><col className="w-40" /><col className="w-28" /></colgroup>
                  <thead className="sticky top-0 z-[2] bg-canvas text-[13px] text-muted">
                    <tr>
                      <th scope="col" className={tieuDeCot + ' pl-4 text-left sm:pl-5'}>Sản phẩm</th>
                      <th scope="col" className={tieuDeCot + ' text-left'}><abbr title="Đơn vị tính" className="no-underline">ĐVT</abbr></th>
                      <th scope="col" className={tieuDeCot + ' text-right'}>Tồn hệ thống</th>
                      <th scope="col" className={tieuDeCot + ' whitespace-nowrap pr-9 text-right'}>Số đếm thực tế</th>
                      <th scope="col" className={tieuDeCot + ' text-right'}>Chênh lệch</th>
                    </tr>
                  </thead>
                  <tbody className="[&>tr:not(:last-child)>*]:border-b [&>tr>*]:border-line">
                    {dangTai ? <SkeletonDanhMuc cot={['ten', 'donVi', 'so', 'trangThai', 'gia']} />
                      : ketQuaTim.length === 0 ? (
                        <tr><td colSpan={5} className="px-5 py-5 text-muted">
                          <p role="status">{tim ? 'Không tìm thấy sản phẩm phù hợp.' : 'Không có sản phẩm trong bộ lọc này.'}</p>
                        </td></tr>
                      ) : ketQuaTim.map(mon => {
                        const { maSanPham, tenSanPham, objectKey, donViTinh, soLuongTon } = mon;
                        const dong = dongTheoMa.get(maSanPham);
                        const canDemLai = !!dong?.canDoiChieu;
                        const demLaiHopLe = canDemLai && hopLe(dong.soDemMoi);
                        const idMoTa = 'kiem-ke-dem-lai-' + maSanPham;
                        const tonCu = canDemLai ? so(dong.nhap.soLuongTon) : null;
                        const demCu = canDemLai && hopLe(dong.nhap.giaTri) ? so(Number(dong.nhap.giaTri)) : dong?.nhap.giaTri;
                        return (
                          <tr key={maSanPham} className={dong?.canDoiChieu ? 'bg-amber-50/60' : 'hover:bg-brand/[0.035] focus-within:bg-brand/[0.035]'}>
                            <th scope="row" className="py-1.5 pl-4 pr-3 text-left sm:pl-5">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <AnhSanPham objectKey={objectKey} className="h-8 w-8" />
                                <div className="min-w-0 flex-1">
                                  <TenRutGon ten={tenSanPham} coTheFocus />
                                  <span className="block text-xs font-normal text-muted">{maHienThi(maSanPham)}
                                    {mon.trangThaiSanPham === 'Ngừng bán' && ' · Ngừng bán'}
                                  </span>
                                </div>
                              </div>
                            </th>
                            <td className="break-words px-3 py-1.5 text-muted">{donViTinh}</td>
                            <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                              {canDemLai ? (
                                <>
                                  <span id={idMoTa} className="sr-only">Cần đếm lại. Tồn trước đó {tonCu}, tồn hiện tại {so(soLuongTon)}, số đếm trước đó {demCu}.</span>
                                  <span aria-hidden="true" title={`Tồn ${tonCu} → ${so(soLuongTon)} · Số đếm trước ${demCu}`}
                                    className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                                    <del className="min-w-0 truncate text-xs font-normal text-muted">{tonCu}</del>
                                    <span className="shrink-0 text-xs text-muted">→</span>
                                    <span className="shrink-0">{so(soLuongTon)}</span>
                                  </span>
                                </>
                              ) : so(soLuongTon)}
                            </td>
                            <td className="px-3 py-1.5">
                              <OSoLuongKho value={canDemLai ? dong.soDemMoi : banNhap[maSanPham]?.giaTri ?? ''}
                                placeholder={canDemLai ? 'Đếm lại' : undefined} canhBao={canDemLai}
                                disabled={dangLuu} aria-label={(canDemLai ? 'Số đếm mới ' : 'Số đếm thực tế ') + tenSanPham}
                                aria-describedby={canDemLai ? idMoTa : undefined}
                                thaoTac={canDemLai ? (
                                  <button type="button" disabled={dangLuu || !demLaiHopLe}
                                    aria-label={'Xác nhận đếm lại ' + tenSanPham}
                                    title={demLaiHopLe ? 'Xác nhận đếm lại' : 'Nhập số đếm mới để xác nhận'}
                                    onClick={() => xacNhanDong(dong)}
                                    className="inline-grid h-10 w-9 shrink-0 place-items-center rounded-lg border border-brand/25 bg-white text-brand hover:bg-brand/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:border-transparent disabled:bg-transparent disabled:text-amber-800">
                                    <Icon name={demLaiHopLe ? 'check' : 'warning'} />
                                  </button>
                                ) : undefined}
                                onFocus={() => setMaDangNhap(maSanPham)} onBlur={() => setMaDangNhap(null)}
                                onChange={event => suaSoDem(mon, event.target.value.trim())} onKeyDown={focusDongTiepTheo} />
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums">
                              <ChenhLech giaTri={dong?.chenhLech} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          {coDanhSach && !dangTai && <p className="border-t border-line px-4 py-3 text-sm text-muted sm:px-5">
            Để trống dòng chưa đếm. Nhập 0 khi kiểm đếm không còn hàng.
          </p>}
        </Card>
        {coDanhSach && (
          <Card className="flex min-w-0 flex-col !p-4 sm:!p-5 xl:sticky xl:top-[7.75rem] xl:max-h-[calc(100dvh-10.25rem)]">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-line pb-3">
              <h2 className="text-base font-bold">Tóm tắt kiểm kê</h2>
              {!dangTai && <span className="text-xs tabular-nums text-muted">{so(cacDong.length)} sản phẩm</span>}
            </div>
            {cacDong.length > 0 ? <DanhSachKiemKe cacDong={cacDong} onGhiChu={capNhatDong} disabled={dangLuu || dangTai} />
              : <p className="py-3 text-sm text-muted">{dangTai ? 'Đang tải số tồn…' : 'Chưa có sản phẩm được nhập số đếm.'}</p>}
            <div className="shrink-0 space-y-3 border-t border-line pt-3">
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-muted">Đã kiểm đếm</dt><dd className="font-semibold tabular-nums">{dangTai ? '—' : `${so(soHopLe)}/${so(cacMon.length)}`}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Thiếu hàng</dt><dd className={'font-semibold tabular-nums ' + (soThieu > 0 ? 'text-danger' : '')}>{so(soThieu)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Thừa hàng</dt><dd className={'font-semibold tabular-nums ' + (soThua > 0 ? 'text-emerald-800' : '')}>{so(soThua)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Không chênh lệch</dt><dd className="font-semibold tabular-nums">{so(soHopLe - soChenhLech)}</dd></div>
              </dl>
              <button type="button" onClick={() => setXacNhan(true)} className={kieuNutChinh + ' w-full'} disabled={!coTheLuu}>
                {dangLuu ? 'Đang lưu…' : `Lưu kiểm kê (${so(soHopLe)})`}
              </button>
            </div>
          </Card>
        )}
      </div>
      <ConfirmDialog open={xacNhan} title="Xác nhận lưu kiểm kê"
        description={<>Lưu số đếm của <strong className="text-ink">{so(soHopLe)} sản phẩm</strong> tại{' '}
          <strong className="text-ink">{tenCumRap || 'cụm rạp đang trực'}</strong>. Hệ thống sẽ ghi biến động cho {so(soChenhLech)} sản phẩm có chênh lệch.</>}
        cancelLabel="Kiểm tra lại" confirmLabel="Xác nhận lưu" busy={dangLuu} busyLabel="Đang lưu…"
        confirmDisabled={!coTheLuu} onConfirm={xacNhanLuu} onDismiss={() => setXacNhan(false)}>
        <div className="mt-4 min-h-0 border-y border-line"><DanhSachKiemKe cacDong={cacDong} /></div>
      </ConfirmDialog>
    </>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { layDanhMuc, layDonGiaoMon, xacNhanGiaoMon } from '../../api/dichVu';
import Card from '../../components/Card';
import Icon from '../../components/Icon';
import AnhMon from './AnhMon';
import ChiTietPhieu, { dinhDangTien, nut, nutPhu, thoiGian } from './ChiTietPhieu';
import { tongHopMonGiao } from './soanMon';

const nutGiaoHang = `${nut} bg-[#254FB5] text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted`;
const kieuCard = '!rounded-lg !p-5';
const dinhDangSo = new Intl.NumberFormat('vi-VN');

function loiTraCuu(error) {
  if (error.status === 404) {
    return {
      tieuDe: 'Không tìm thấy sản phẩm cần giao',
      moTa: 'Kiểm tra lại mã hóa đơn và chi nhánh. Hóa đơn chỉ có vé sẽ không có sản phẩm cần giao.',
    };
  }
  if (error.maKetQua === 'PHIEU_CHUA_THANH_TOAN') {
    return {
      tieuDe: 'Hóa đơn chưa được thanh toán',
      moTa: 'Tra cứu lại sau khi khách hoàn tất thanh toán.',
      thuLai: true,
    };
  }
  if (error.status === 401 || error.status === 403) return { tieuDe: error.message };

  return {
    tieuDe: 'Chưa tra cứu được hóa đơn',
    moTa: 'Kiểm tra kết nối rồi thử lại.',
    thuLai: true,
  };
}

function DanhSachGiaoHang({ phieu, daGiao, cacMon, tongSoLuong, thieuThanhPhan, danhMuc }) {
  return (
    <Card className={kieuCard}>
      <header className="border-b border-line pb-4">
        <h2 className="text-lg font-bold">{daGiao ? 'Sản phẩm đã giao' : 'Sản phẩm cần soạn'}</h2>
        <p className="mt-1.5 text-sm text-muted">
          {dinhDangSo.format(cacMon.length)} loại sản phẩm · {dinhDangSo.format(tongSoLuong)} đơn vị
          {thieuThanhPhan && ' theo dữ liệu hiện có'}
        </p>
      </header>
      {thieuThanhPhan && (
        <p role="alert" className="mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-sm leading-6 text-amber-900">
          Hóa đơn thiếu dữ liệu thành phần combo. Kiểm tra lại phiếu gốc{!daGiao && ' trước khi giao'}.
        </p>
      )}
      <ul aria-label={daGiao ? 'Sản phẩm đã giao' : 'Sản phẩm cần soạn'} className="divide-y divide-line">
        {cacMon.map(({ maSanPham, ten, donViTinh, loaiSanPham, tuCombo, monLe, soLuong }) => {
          const thamChieu = danhMuc.get(maSanPham);
          const donVi = (donViTinh ?? thamChieu?.donViTinh)?.toLocaleLowerCase('vi-VN');
          const loai = loaiSanPham ?? thamChieu?.loaiSanPham;
          const nguon = [
            tuCombo > 0 && `${dinhDangSo.format(tuCombo)} từ combo`,
            monLe > 0 && `${dinhDangSo.format(monLe)} món lẻ`,
          ].filter(Boolean).join(' + ');

          return (
            <li key={maSanPham} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3.5">
              {loai ? <AnhMon maSanPham={maSanPham} loaiSanPham={loai} className="h-12 w-12" nho /> : (
                <span className="grid h-12 w-12 place-items-center rounded-lg bg-canvas text-muted">
                  <Icon name="package" className="h-6 w-6" />
                </span>
              )}
              <div className="min-w-0">
                <p className="break-words text-[15px] font-semibold">{ten}</p>
                <p className="mt-0.5 text-sm text-muted">{nguon}</p>
              </div>
              <p className="min-w-12 text-right leading-tight">
                <span className="block text-2xl font-bold tabular-nums">{dinhDangSo.format(soLuong)}</span>
                {donVi && <span className="text-sm text-muted">{donVi}</span>}
              </p>
            </li>
          );
        })}
      </ul>
      <details className="group border-t border-line pt-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md text-sm font-semibold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
          Chi tiết đơn hàng gốc
          <Icon name="chevronDown" className="h-4 w-4 group-open:rotate-180" />
        </summary>
        <ChiTietPhieu cacDong={phieu.cacDong} hienGia={false} hienThanhPhan={false} />
      </details>
    </Card>
  );
}

function ThongTinHoaDon({ phieu, daGiao, children }) {
  return (
    <Card className={kieuCard}>
      <h2 className="text-sm font-semibold text-muted">Thông tin hóa đơn</h2>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xl font-bold tabular-nums">HD-{phieu.maHoaDon}</p>
        <span className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${daGiao ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
          {daGiao ? 'Đã giao hàng' : 'Chờ giao hàng'}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-3 border-y border-line py-4 text-sm">
        <dt className="text-muted">Thanh toán</dt><dd className="text-right font-semibold">Đã thanh toán</dd>
        <dt className="text-muted">Chi nhánh</dt><dd className="break-words text-right font-semibold">{phieu.tenCumRap}</dd>
        {phieu.ngayXuat && <>
          <dt className="text-muted">Xuất hóa đơn</dt>
          <dd className="text-right font-semibold"><time dateTime={phieu.ngayXuat}>{thoiGian.format(new Date(phieu.ngayXuat))}</time></dd>
        </>}
        <dt className="text-muted">Tiền dịch vụ</dt>
        <dd className="whitespace-nowrap text-right font-semibold tabular-nums">{dinhDangTien(phieu.tongTien)}</dd>
      </dl>
      {daGiao && (
        <div role="status" className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <Icon name="checkCircle" className="h-5 w-5" />
          <div>
            <p className="font-semibold">Hóa đơn đã được giao hàng</p>
            {phieu.thoiDiemGiao && <time className="mt-1 block" dateTime={phieu.thoiDiemGiao}>{thoiGian.format(new Date(phieu.thoiDiemGiao))}</time>}
          </div>
        </div>
      )}
      {children}
    </Card>
  );
}

export default function GiaoMon() {
  const [maNhap, setMaNhap] = useState('');
  const [phieu, setPhieu] = useState(null);
  const [loi, setLoi] = useState(null);
  const [dangXuLy, setDangXuLy] = useState(null);
  const [danhMuc, setDanhMuc] = useState(() => new Map());
  const dangGui = useRef(false);
  const oNhap = useRef(null);
  const hopThoai = useRef(null);

  useEffect(() => {
    oNhap.current?.focus();
    const controller = new AbortController();
    layDanhMuc(controller.signal)
      .then(items => {
        const theoMa = new Map();
        for (const item of items) {
          if (item.maSanPham != null) theoMa.set(item.maSanPham, item);
          for (const mon of item.thanhPhan) {
            if (!theoMa.has(mon.maSanPham)) theoMa.set(mon.maSanPham, mon);
          }
        }
        if (!controller.signal.aborted) setDanhMuc(theoMa);
      })
      .catch(() => {
        // Hồ sơ giao hàng vẫn dùng được khi không tải được ảnh hoặc đơn vị từ danh mục.
      });
    return () => controller.abort();
  }, []);

  const daGiao = phieu?.trangThai === 'Đã giao';
  const { cacMon, tongSoLuong, thieuThanhPhan } = tongHopMonGiao(phieu?.cacDong ?? []);
  const coTheGiao = phieu?.trangThai === 'Đã thanh toán' && cacMon.length > 0 && !thieuThanhPhan;
  const dangTraCuu = dangXuLy === 'tra-cuu';
  const dangGiao = dangXuLy === 'giao';

  async function traCuu() {
    if (dangGui.current) return;
    setPhieu(null);
    const ma = Number(maNhap.trim().match(/^(?:HD-)?([0-9]{1,10})$/i)?.[1]);
    if (!ma || ma > 2147483647) {
      setLoi({
        tieuDe: 'Mã hóa đơn chưa đúng định dạng',
        moTa: 'Nhập mã như HD-1004 hoặc chỉ nhập phần số, ví dụ 1004.',
        nhapSai: true,
      });
      oNhap.current?.focus();
      return;
    }

    dangGui.current = true;
    setDangXuLy('tra-cuu');
    setLoi(null);
    try {
      setPhieu(await layDonGiaoMon(ma));
    } catch (error) {
      setLoi(loiTraCuu(error));
    } finally {
      dangGui.current = false;
      setDangXuLy(null);
    }
  }

  async function giaoMon() {
    if (dangGui.current || !coTheGiao) return;
    dangGui.current = true;
    setDangXuLy('giao');
    setLoi(null);
    try {
      setPhieu(await xacNhanGiaoMon(phieu.maHoaDon));
    } catch {
      // Kết nối có thể mất sau khi server đã ghi nhận bàn giao. Đọc lại trước khi cho phép gửi lần nữa.
      try {
        const phieuMoi = await layDonGiaoMon(phieu.maHoaDon);
        setPhieu(phieuMoi);
        if (phieuMoi.trangThai !== 'Đã giao') {
          setLoi({
            tieuDe: 'Chưa xác nhận được giao hàng',
            moTa: 'Hệ thống vẫn ghi nhận hóa đơn đang chờ giao. Bạn có thể xác nhận lại.',
          });
        }
      } catch {
        setPhieu(null);
        setLoi({
          tieuDe: 'Chưa xác minh được trạng thái giao hàng',
          moTa: 'Tra cứu lại hóa đơn trước khi xác nhận thêm lần nữa.',
          thuLai: true,
        });
      }
    } finally {
      hopThoai.current?.close();
      dangGui.current = false;
      setDangXuLy(null);
    }
  }

  function traHoaDonKhac() {
    setMaNhap('');
    setPhieu(null);
    setLoi(null);
    oNhap.current?.focus();
  }

  return (
    <div className="mx-auto max-w-[76rem] space-y-4 pt-2">
      <form className="flex max-w-3xl items-end gap-2.5" onSubmit={event => { event.preventDefault(); traCuu(); }} aria-busy={dangTraCuu}>
        <div className="min-w-0 flex-1">
          <label htmlFor="ma-hoa-don-dv" className="mb-1.5 block text-sm font-semibold">Mã hóa đơn</label>
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            <input ref={oNhap} id="ma-hoa-don-dv" placeholder="Nhập mã hóa đơn, ví dụ HD-1004"
              value={maNhap} maxLength={16} readOnly={!!dangXuLy} autoComplete="off" spellCheck={false}
              aria-invalid={loi?.nhapSai ? true : undefined} aria-describedby={loi?.nhapSai ? 'giao-mon-loi-tra-cuu' : undefined}
              onChange={event => { setMaNhap(event.target.value); setPhieu(null); setLoi(null); }}
              className="min-h-11 w-full rounded-lg border border-line bg-white py-2 pl-10 pr-3 text-sm placeholder:text-muted focus:border-brand focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-brand" />
          </div>
        </div>
        <button type="submit" className={`${nutGiaoHang} shrink-0`} disabled={!!dangXuLy || !maNhap.trim()}>
          {dangTraCuu && <Icon name="refresh" className="h-4 w-4 motion-safe:animate-spin" />}
          {dangTraCuu ? 'Đang tra cứu…' : 'Tra cứu'}
        </button>
      </form>

      {loi && (
        <div className="rounded-lg border border-danger/20 bg-danger-soft px-4 py-3.5">
          <div id="giao-mon-loi-tra-cuu" role="alert" className="text-sm text-danger">
            <p className="font-semibold">{loi.tieuDe}</p>
            {loi.moTa && <p className="mt-1">{loi.moTa}</p>}
          </div>
          {loi.thuLai && <button type="button" className={`${nutPhu} mt-3`} disabled={!!dangXuLy} onClick={traCuu}><Icon name="refresh" />Thử lại</button>}
        </div>
      )}
      {dangTraCuu ? (
        <div role="status" className="flex min-h-40 items-center justify-center gap-3 text-sm text-muted">
          <Icon name="refresh" className="h-5 w-5 motion-safe:animate-spin" />Đang tải thông tin hóa đơn…
        </div>
      ) : phieu ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(16.5rem,1fr)]">
          {phieu.cacDong.length > 0 ? (
            <DanhSachGiaoHang phieu={phieu} daGiao={daGiao} cacMon={cacMon} tongSoLuong={tongSoLuong}
              thieuThanhPhan={thieuThanhPhan} danhMuc={danhMuc} />
          ) : (
            <Card className={kieuCard}><p role="status" className="text-sm font-semibold">Hóa đơn không có sản phẩm cần giao</p></Card>
          )}
          <ThongTinHoaDon phieu={phieu} daGiao={daGiao}>
            {daGiao ? (
              <button type="button" className={`${nutPhu} mt-4 w-full`} onClick={traHoaDonKhac}>
                <Icon name="search" />Tra cứu hóa đơn khác
              </button>
            ) : coTheGiao && (
              <button type="button" className={`${nutGiaoHang} mt-4 w-full`} disabled={!!dangXuLy} onClick={() => hopThoai.current.showModal()}>
                <Icon name="check" />Xác nhận giao hàng
              </button>
            )}
          </ThongTinHoaDon>
        </div>
      ) : !loi && (
        <div className="grid min-h-[min(24rem,55vh)] place-items-center rounded-lg border border-dashed border-line bg-white px-4 py-8 text-center">
          <div>
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-lg bg-canvas text-muted">
              <Icon name="receipt" className="h-7 w-7" />
            </span>
            <h2 className="mt-3 text-base font-semibold">Chưa có hóa đơn được tra cứu</h2>
            <p className="mt-1 text-sm text-muted">Nhập mã hóa đơn của khách hàng để xem danh sách sản phẩm cần giao.</p>
          </div>
        </div>
      )}

      <dialog ref={hopThoai} aria-labelledby="giao-mon-tieu-de" aria-describedby="giao-mon-mo-ta" aria-busy={dangGiao}
        onCancel={event => { if (dangGui.current) event.preventDefault(); }}
        className="w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-white p-6 text-ink shadow-lg backdrop:bg-ink/40">
        <h2 id="giao-mon-tieu-de" className="text-lg font-bold">Xác nhận giao hàng</h2>
        <p id="giao-mon-mo-ta" className="mt-2 text-sm text-muted">Bạn xác nhận đã giao đầy đủ sản phẩm cho khách hàng?</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2.5 text-sm">
          <span className="font-semibold">HD-{phieu?.maHoaDon}</span>
          <span className="text-muted">{dinhDangSo.format(tongSoLuong)} đơn vị · {dinhDangSo.format(cacMon.length)} loại sản phẩm</span>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus className={nutPhu} disabled={dangGiao} onClick={() => hopThoai.current.close()}>Quay lại</button>
          <button type="button" className={nutGiaoHang} disabled={dangGiao} onClick={giaoMon}>
            <Icon name={dangGiao ? 'refresh' : 'check'} className={`h-4 w-4 ${dangGiao ? 'motion-safe:animate-spin' : ''}`} />
            {dangGiao ? 'Đang xác nhận…' : 'Xác nhận đã giao'}
          </button>
        </div>
      </dialog>
    </div>
  );
}

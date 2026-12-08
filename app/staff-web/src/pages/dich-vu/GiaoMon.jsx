import React, { useEffect, useRef, useState } from 'react';
import { layDanhMuc, layDonGiaoMon, xacNhanGiaoMon } from '../../api/dichVu';
import Card from '../../components/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import Icon from '../../components/Icon';
import AnhMon from './AnhMon';
import ChiTietPhieu, { dinhDangTien, nut, nutPhu, thoiGian } from './ChiTietPhieu';
import { maDanhMuc } from './danhMuc';
import { tongHopMonGiao } from './soanMon';

const kieuCard = 'pos-checkout overflow-hidden !p-0';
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
      <header className="pos-checkout-header pos-checkout-heading border-b border-line">
        <Icon name="bag" className="pos-receipt-icon h-5 w-5" />
        <div>
          <h2>{daGiao ? 'Sản phẩm đã giao' : 'Sản phẩm cần soạn'}</h2>
          <p className="mt-1 text-sm tabular-nums text-muted">
            {dinhDangSo.format(cacMon.length)} loại sản phẩm · {dinhDangSo.format(tongSoLuong)} đơn vị
            {thieuThanhPhan && ' theo dữ liệu hiện có'}
          </p>
        </div>
      </header>
      <div className="pos-delivery-content">
        {thieuThanhPhan && (
          <p role="alert" className="mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-sm leading-6 text-amber-900">
            Hóa đơn thiếu dữ liệu thành phần combo. Kiểm tra lại phiếu gốc{!daGiao && ' trước khi giao'}.
          </p>
        )}
        <ul aria-label={daGiao ? 'Sản phẩm đã giao' : 'Sản phẩm cần soạn'} className="divide-y divide-line">
          {cacMon.map(({ maSanPham, ten, donViTinh, loaiSanPham, tuCombo, monLe, soLuong }) => {
            const thamChieu = danhMuc[maDanhMuc({ maSanPham })];
            const donVi = (donViTinh ?? thamChieu?.donViTinh)?.toLocaleLowerCase('vi-VN');
            const loai = loaiSanPham ?? thamChieu?.loaiSanPham;
            const nguon = [
              tuCombo > 0 && `${dinhDangSo.format(tuCombo)} từ combo`,
              monLe > 0 && `${dinhDangSo.format(monLe)} món lẻ`,
            ].filter(Boolean).join(' + ');

            return (
              <li key={maSanPham} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3.5">
                <AnhMon objectKey={thamChieu?.objectKey} loaiSanPham={loai} nho />
                <div className="min-w-0">
                  <p className="break-words text-[15px] font-semibold">{ten}</p>
                  <p className="mt-0.5 text-sm text-muted">{nguon}</p>
                </div>
                <p className="min-w-12 text-right leading-tight">
                  <span className="block text-xl font-semibold tabular-nums">{dinhDangSo.format(soLuong)}</span>
                  {donVi && <span className="text-sm text-muted">{donVi}</span>}
                </p>
              </li>
            );
          })}
        </ul>
        <details className="group border-t border-line py-2">
          <summary className="pos-delivery-disclosure flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md text-sm font-medium [&::-webkit-details-marker]:hidden">
            Chi tiết đơn hàng gốc
            <Icon name="chevronDown" className="h-4 w-4 group-open:rotate-180" />
          </summary>
          <ChiTietPhieu cacDong={phieu.cacDong} mucTheoMa={danhMuc} hienGia={false} hienThanhPhan={false} hienAnh />
        </details>
      </div>
    </Card>
  );
}

function ThongTinHoaDon({ phieu, daGiao, children }) {
  return (
    <Card className={`${kieuCard} pos-delivery-receipt`}>
      <header className="pos-checkout-header flex flex-wrap items-start justify-between gap-2 border-b border-line">
        <div className="pos-checkout-heading">
          <Icon name="receipt" className="pos-receipt-icon h-5 w-5" />
          <div>
            <h2 className="tabular-nums">HD-{phieu.maHoaDon}</h2>
            <p className="mt-1 text-[13px] text-muted">Hóa đơn dịch vụ</p>
          </div>
        </div>
        <span className="pos-order-status px-2.5 py-1.5 text-xs" data-status={daGiao ? 'paid' : 'pending'}>
          {daGiao ? 'Đã giao hàng' : 'Chờ giao hàng'}
        </span>
      </header>
      <div className="pos-delivery-content py-4">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-3 text-sm">
          <dt className="text-muted">Thanh toán</dt><dd className="text-right font-semibold">Đã thanh toán</dd>
          <dt className="text-muted">Chi nhánh</dt><dd className="break-words text-right font-semibold">{phieu.tenCumRap}</dd>
          {phieu.ngayXuat && <>
            <dt className="text-muted">Xuất hóa đơn</dt>
            <dd className="text-right font-semibold tabular-nums"><time dateTime={phieu.ngayXuat}>{thoiGian.format(new Date(phieu.ngayXuat))}</time></dd>
          </>}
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
      </div>
      <footer className="pos-checkout-footer">
        <div className="pos-order-total flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-sm font-semibold">Tiền dịch vụ</p>
          <output aria-label="Tiền dịch vụ" className="ml-auto whitespace-nowrap leading-tight tabular-nums">{dinhDangTien(phieu.tongTien)}</output>
        </div>
        {children}
      </footer>
    </Card>
  );
}

export default function GiaoMon({ docBanNhap }) {
  const [maNhap, setMaNhap] = useState('');
  const [phieu, setPhieu] = useState(null);
  const [loi, setLoi] = useState(null);
  const [dangXuLy, setDangXuLy] = useState(null);
  const [danhMuc, setDanhMuc] = useState({});
  const dangGui = useRef(false);
  const oNhap = useRef(null);
  const [xacNhanGiao, setXacNhanGiao] = useState(false);

  useEffect(() => {
    oNhap.current?.focus();
    const controller = new AbortController();
    layDanhMuc(controller.signal)
      .then(items => {
        const theoMa = {};
        for (const item of items) {
          theoMa[maDanhMuc(item)] = item;
          for (const mon of item.thanhPhan) {
            theoMa[maDanhMuc(mon)] ??= mon;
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
  useUnsavedChanges(docBanNhap, {
    hasDraft: false,
    busy: !!dangXuLy,
  });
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
      setXacNhanGiao(false);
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
    <div className="pos-premium pos-delivery mx-auto max-w-[76rem] space-y-4 pt-4">
      <form className="pos-delivery-search" onSubmit={event => { event.preventDefault(); traCuu(); }} aria-busy={dangTraCuu}>
        <div className="pos-catalog-title"><h2>Tra cứu hóa đơn</h2></div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="ma-hoa-don-dv" className="mb-1.5 block text-sm font-semibold">Mã hóa đơn</label>
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
              <input ref={oNhap} id="ma-hoa-don-dv" placeholder="Nhập mã hóa đơn, ví dụ HD-1004"
                value={maNhap} maxLength={16} readOnly={!!dangXuLy} autoComplete="off" spellCheck={false}
                aria-invalid={loi?.nhapSai ? true : undefined} aria-describedby={loi?.nhapSai ? 'giao-mon-loi-tra-cuu' : undefined}
                onChange={event => { setMaNhap(event.target.value); setPhieu(null); setLoi(null); }}
                className="pos-search w-full py-2 pl-10 pr-3 text-sm" />
            </div>
          </div>
          <button type="submit" className={`${nut} pos-lookup-action shrink-0`} disabled={!!dangXuLy || !maNhap.trim()}>
            {dangTraCuu && <Icon name="refresh" className="h-4 w-4 motion-safe:animate-spin" />}
            {dangTraCuu ? 'Đang tra cứu…' : 'Tra cứu'}
          </button>
        </div>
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
        <div role="status" className="pos-delivery-empty flex min-h-40 items-center justify-center gap-3 text-sm text-muted">
          <Icon name="refresh" className="h-5 w-5 motion-safe:animate-spin" />Đang tải thông tin hóa đơn…
        </div>
      ) : phieu ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(16.5rem,1fr)]">
          {phieu.cacDong.length > 0 ? (
            <DanhSachGiaoHang phieu={phieu} daGiao={daGiao} cacMon={cacMon} tongSoLuong={tongSoLuong}
              thieuThanhPhan={thieuThanhPhan} danhMuc={danhMuc} />
          ) : (
            <Card className={kieuCard}><p role="status" className="p-5 text-sm font-semibold">Hóa đơn không có sản phẩm cần giao</p></Card>
          )}
          <ThongTinHoaDon phieu={phieu} daGiao={daGiao}>
            {daGiao ? (
              <button type="button" className={`${nut} pos-delivery-next w-full`} onClick={traHoaDonKhac}>
                <Icon name="search" />Tra cứu hóa đơn khác
              </button>
            ) : coTheGiao && (
              <button type="button" className={`${nut} pos-primary-action w-full`} disabled={!!dangXuLy} onClick={() => setXacNhanGiao(true)}>
                <Icon name="check" />Xác nhận giao hàng
              </button>
            )}
          </ThongTinHoaDon>
        </div>
      ) : !loi && (
        <div className="pos-delivery-empty grid min-h-[min(24rem,55vh)] place-items-center px-4 py-8 text-center">
          <div className="max-w-xs">
            <span className="pos-empty-icon">
              <Icon name="receipt" className="h-10 w-10" />
            </span>
            <h2 className="mt-3 text-base font-semibold">Chưa có hóa đơn được tra cứu</h2>
            <p className="mt-1 text-sm text-muted">Nhập mã hóa đơn của khách hàng để xem danh sách sản phẩm cần giao.</p>
          </div>
        </div>
      )}

      <ConfirmDialog open={xacNhanGiao} title="Xác nhận giao hàng" className="pos-premium-dialog pos-delivery-dialog"
        description="Bạn xác nhận đã giao đầy đủ sản phẩm cho khách hàng?"
        busy={dangGiao} busyLabel="Đang xác nhận…" cancelLabel="Quay lại" confirmLabel="Xác nhận đã giao"
        onConfirm={giaoMon} onDismiss={() => setXacNhanGiao(false)}>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2.5 text-sm">
          <span className="font-semibold">HD-{phieu?.maHoaDon}</span>
          <span className="text-muted">{dinhDangSo.format(tongSoLuong)} đơn vị · {dinhDangSo.format(cacMon.length)} loại sản phẩm</span>
        </div>
      </ConfirmDialog>
    </div>
  );
}

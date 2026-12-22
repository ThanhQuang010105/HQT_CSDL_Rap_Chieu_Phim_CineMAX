import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import Icon from '../../components/Icon';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Dialog, { dialogPrimary } from '../../components/ui/Dialog';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import {
  docPhieu, huyPhieu, layGiaoDichChoXuLy, layPhieuChoThanhToan, thanhToan, traCuuPhieu, xuLyLaiGiaoDich,
} from '../../api/quay';
import DemNguoc, { useDongHo } from './DongHo';
import VungIn, { useInPhieu } from './InPhieu';
import { BangVeMon, NhanTrangThai, OTraCuu, ThongTinSuat, trangThaiPhieu } from './PhieuVe';
import { khung, nutChinh, nutNguyHiem, nutPhu, nutVang } from './kieu';
import {
  KHOA_PHIEU_CHUYEN_HUY_VE, KHOA_PHIEU_CHUYEN_THANH_TOAN, QR, TIEN_MAT, coGiaoDichChoXuLy, conLaiGiay, dinhDangTien, gioPhut,
  goiYTienMat, kiemTraTienKhachDua, laPhieuOnline, lechDongHo, locSoTien, maHoaDon, ngayGio, phieuOnlineChuaCoKhach,
  sapXepPhieuCho, taoChotGui, taoPhienYeuCau, tenKenhDat, themDauNghin, yeuCauThanhToan,
} from './banVe';

function MaQr({ noiDung }) {
  const [anh, setAnh] = useState(null);
  const [loi, setLoi] = useState(false);
  useEffect(() => {
    let conHieuLuc = true;
    QRCode.toDataURL(noiDung, { width: 200, margin: 3 })
      .then(url => { if (conHieuLuc) setAnh(url); })
      .catch(() => { if (conHieuLuc) setLoi(true); });
    return () => { conHieuLuc = false; };
  }, [noiDung]);
  return (
    <figure className="rounded-lg border border-line p-3 text-center">
      <div className="mx-auto grid min-h-[200px] place-items-center">
        {anh && <img src={anh} width="200" height="200" alt="Mã QR chuyển khoản (mô phỏng)" />}
        {loi && <p role="alert" className="text-sm text-danger">Chưa tạo được mã QR.</p>}
        {!anh && !loi && <p role="status" className="text-sm text-muted">Đang tạo mã QR…</p>}
      </div>
      <figcaption className="text-xs font-semibold text-muted">QR mô phỏng · không chuyển tiền thật</figcaption>
    </figure>
  );
}

/* ---------- Danh sách phiếu chờ thanh toán ---------- */
function HangCho({ dsPhieu, loi, maDangChon, onChon, onTaiLai, bayGio }) {
  return (
    <section className={`${khung} p-4`} aria-labelledby="hang-cho">
      <div className="flex items-center justify-between gap-2">
        <h2 id="hang-cho" className="text-base font-semibold tracking-tight">Phiếu chờ thanh toán {dsPhieu && <span className="text-muted">({dsPhieu.length})</span>}</h2>
        <button type="button" className={`${nutPhu} min-h-9 px-2`} aria-label="Tải lại danh sách" onClick={onTaiLai}><Icon name="refresh" /></button>
      </div>
      {loi && <InlineError className="mt-2">{loi}</InlineError>}
      {!dsPhieu && !loi && <p className="mt-2 text-sm text-muted" role="status">Đang tải…</p>}
      {dsPhieu && !dsPhieu.length && <p className="mt-2 text-sm text-muted">Không có phiếu nào đang chờ.</p>}
      <ul className="mt-2 space-y-2">
        {dsPhieu?.map(p => (
          <li key={p.maHoaDon}>
            <button type="button" onClick={() => onChon(p.maHoaDon)} aria-current={p.maHoaDon === maDangChon ? 'true' : undefined}
              className={`quay-hang-cho-muc w-full border p-3 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${p.maHoaDon === maDangChon ? 'border-brand' : 'border-line hover:border-brand'}`}>
              <span className="flex items-center justify-between gap-2">
                <b>{maHoaDon(p.maHoaDon)}</b>
                <DemNguoc hetHan={p.thoiGianHetHan} bayGio={bayGio} nho />
              </span>
              <span className="mt-1 block truncate">{p.tenPhim} · {gioPhut(p.thoiGianBatDau)} · {p.tenPhong}</span>
              <span className="mt-0.5 flex justify-between gap-2 text-muted">
                <span className="truncate">{p.tenKhachHang ?? 'Vãng lai'} · {p.danhSachGhe}</span>
                <span className="shrink-0 font-semibold text-ink tabular-nums">{dinhDangTien(p.tongThanhToan)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Khoản QR cổng đã thu nhưng chưa ghi nhận xong (cụm rạp đang trực) ---------- */
const gioThu = chuoi => (chuoi ? new Date(chuoi).toLocaleString('vi-VN') : '');

function GiaoDichCho({ ds, onChon }) {
  if (!ds?.length) return null;
  return (
    <section className={`${khung} p-4`} aria-labelledby="giao-dich-cho">
      <h2 id="giao-dich-cho" className="text-base font-semibold tracking-tight">Giao dịch QR chờ xử lý <span className="text-muted">({ds.length})</span></h2>
      <ul className="mt-2 space-y-2">
        {ds.map(g => (
          <li key={g.maGiaoDich}>
            <button type="button" onClick={() => onChon(g.maHoaDon)}
              className="quay-hang-cho-muc w-full border border-amber-500 p-3 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
              <span className="flex justify-between gap-2"><b>{maHoaDon(g.maHoaDon)}</b><span className="font-semibold tabular-nums">{dinhDangTien(g.soTienDaThu)}</span></span>
              <span className="mt-1 block truncate text-muted">{g.maGiaoDich}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function XuLyLaiGiaoDich({ giaoDich, dangGui, onXuLyLai }) {
  return (
    <div role="alert" className="mt-4 rounded-lg border-l-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">Khoản QR cổng đã thu nhưng chưa ghi nhận xong</p>
      <p className="mt-1">
        Mã giao dịch <b>{giaoDich.maGiaoDich}</b> · <b>{dinhDangTien(giaoDich.soTienDaThu)}</b> · thu lúc {gioThu(giaoDich.thoiGianThu)}
        {giaoDich.ketQuaXuLy && <> · lần xử lý trước: {giaoDich.ketQuaXuLy}</>}
      </p>
      <p className="mt-1">Không thu lại tiền của khách. Xử lý lại dùng đúng giao dịch này: phiếu còn hạn thì ghi nhận và xuất vé, phiếu đã hết hạn thì chuyển vào danh sách chờ hoàn tiền.</p>
      <button type="button" className={`${nutPhu} mt-2`} disabled={dangGui} onClick={onXuLyLai}>
        <Icon name={dangGui ? 'refresh' : 'qr'} className={`h-4 w-4 ${dangGui ? 'motion-safe:animate-spin' : ''}`} />
        {dangGui ? 'Đang xử lý…' : 'Xử lý lại giao dịch'}
      </button>
    </div>
  );
}

/* ---------- Khung thu tiền ---------- */
function ThuTien({ phieu, dangGui, onThanhToan }) {
  const [phuongThuc, setPhuongThuc] = useState(TIEN_MAT);
  const [tienDua, setTienDua] = useState('');
  const tong = Number(phieu.tongThanhToan);
  const kiemTra = kiemTraTienKhachDua(tienDua, tong);
  const duocGui = phuongThuc === QR || kiemTra.hopLe;

  function gui(event) {
    event.preventDefault();
    if (!duocGui || dangGui) return;
    onThanhToan(yeuCauThanhToan(phuongThuc, kiemTra), kiemTra);
  }

  return (
    <form onSubmit={gui} className="space-y-4">
      <fieldset disabled={dangGui}>
        <legend className="text-sm font-semibold">Phương thức thanh toán</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[[TIEN_MAT, 'Tiền mặt', 'cash'], [QR, 'Chuyển khoản QR', 'qr']].map(([ma, nhan, icon]) => (
            <label key={ma} className="quay-phuong-thuc flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm">
              <input type="radio" name="phuong-thuc-ve" value={ma} checked={phuongThuc === ma} onChange={() => setPhuongThuc(ma)} />
              <Icon name={icon} />{nhan}
            </label>
          ))}
        </div>
      </fieldset>

      {phuongThuc === TIEN_MAT ? (
        <div>
          <label htmlFor="tien-khach-dua" className="text-sm font-semibold">Tiền khách đưa (VND)</label>
          <input id="tien-khach-dua" inputMode="numeric" maxLength={18} value={themDauNghin(tienDua)} disabled={dangGui} autoComplete="off"
            onChange={event => setTienDua(locSoTien(event.target.value))} aria-describedby="tien-thoi"
            className="mt-1 min-h-11 w-full rounded-lg border border-line px-3 text-lg font-semibold tabular-nums focus:outline focus:outline-2 focus:outline-brand" />
          <div className="mt-2 flex flex-wrap gap-2" aria-label="Chọn nhanh số tiền">
            {goiYTienMat(tong).map(soTien => (
              <button key={soTien} type="button" disabled={dangGui} onClick={() => setTienDua(String(soTien))}
                className={`min-h-9 rounded-md border px-3 text-sm font-semibold tabular-nums ${Number(tienDua) === soTien ? 'border-brand bg-brand text-white' : 'border-line hover:bg-canvas'}`}>
                {soTien === tong ? 'Đủ tiền' : dinhDangTien(soTien)}
              </button>
            ))}
          </div>
          <p id="tien-thoi" className={`mt-2 text-sm ${kiemTra.loi ? 'text-danger' : 'text-muted'}`}>
            {kiemTra.loi ?? <>Tiền thối: <b className="text-base text-ink">{dinhDangTien(kiemTra.tienThoi)}</b></>}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <MaQr noiDung={`CINEMAX:${maHoaDon(phieu.maHoaDon)}:${tong}:VND`} />
          <p className="text-xs text-muted">
            Bấm “Xác nhận thanh toán”: hệ thống tự đọc tổng tiền của phiếu ({dinhDangTien(tong)}), gửi yêu cầu thu tới cổng thanh toán giả lập rồi ghi nhận và xuất vé.
          </p>
        </div>
      )}

      <button type="submit" className={`${nutVang} w-full`} disabled={!duocGui || dangGui}>
        <Icon name={dangGui ? 'refresh' : 'check'} className={`h-4 w-4 ${dangGui ? 'motion-safe:animate-spin' : ''}`} />
        {dangGui ? 'Đang xác nhận…' : 'Xác nhận thanh toán'}
      </button>
    </form>
  );
}

function NutIn({ onIn }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={nutPhu} onClick={() => onIn('ve')}><Icon name="ticket" />In vé</button>
      <button type="button" className={nutPhu} onClick={() => onIn('hoa-don')}><Icon name="receipt" />In hóa đơn</button>
      <button type="button" className={nutChinh} onClick={() => onIn('ca-hai')}><Icon name="printer" />In vé + hóa đơn</button>
    </div>
  );
}

export default function ThanhToanVe({ docBanNhap }) {
  const [dsPhieu, setDsPhieu] = useState(null);
  const [loiDs, setLoiDs] = useState(null);
  const [taiDs, setTaiDs] = useState(0);
  const [hoSo, setHoSo] = useState(null);
  const [dangTim, setDangTim] = useState(false);
  const [loi, setLoi] = useState(null);
  const [dangGui, setDangGui] = useState(false);
  const [ketQua, setKetQua] = useState(null); // { tienKhachDua, tienThoi } sau khi thu tiền
  const [hoiHuy, setHoiHuy] = useState(false);
  const [canhBao, setCanhBao] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const [dsChoXuLy, setDsChoXuLy] = useState(null);
  // Mỗi lần mở phiếu là một phiên đọc mới: phản hồi trễ của phiếu trước bị bỏ qua (và bị hủy).
  const [phienDoc] = useState(taoPhienYeuCau);
  // Chốt gửi chặn bấm liên tiếp trước khi nút kịp khóa; backend vẫn tự chống thu trùng.
  const [chotGui] = useState(taoChotGui);
  const maDangMo = useRef(null); // hóa đơn đang hiện trên màn hình
  const dongThongBao = useCallback(() => setThongBao(null), []);
  const [cheDoIn, setCheDoIn] = useInPhieu();
  const bayGioMay = useDongHo();
  const [lechGio, setLechGio] = useState(0);
  const bayGio = new Date(bayGioMay.getTime() + lechGio); // đếm theo giờ máy chủ
  const phieuDaHoiHan = useRef(null);

  const nhanHoSo = useCallback(moi => {
    maDangMo.current = moi?.phieu?.maHoaDon ?? null;
    setHoSo(moi);
    if (moi?.phieu?.gioMayChu) setLechGio(lechDongHo(moi.phieu.gioMayChu));
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    layPhieuChoThanhToan(ctrl.signal)
      .then(ds => { setDsPhieu(sapXepPhieuCho(ds)); setLoiDs(null); })
      .catch(error => { if (!ctrl.signal.aborted) setLoiDs(error.message); });
    layGiaoDichChoXuLy(ctrl.signal)
      .then(setDsChoXuLy)
      .catch(() => { if (!ctrl.signal.aborted) setDsChoXuLy(null); });
    const hen = window.setTimeout(() => setTaiDs(n => n + 1), 15_000);
    return () => { ctrl.abort(); window.clearTimeout(hen); };
  }, [taiDs]);

  const moPhieu = useCallback(async (maTraCuu, laMaHoaDon = false) => {
    const yeuCau = phienDoc.batDau();
    maDangMo.current = null;
    setDangTim(true); setLoi(null); setKetQua(null);
    phieuDaHoiHan.current = null;
    try {
      const moi = laMaHoaDon ? await docPhieu(maTraCuu, yeuCau.signal) : await traCuuPhieu(maTraCuu, yeuCau.signal);
      if (yeuCau.conHieuLuc()) nhanHoSo(moi);
    } catch (error) {
      if (yeuCau.conHieuLuc()) { setHoSo(null); setLoi(error.message); }
    } finally {
      if (yeuCau.conHieuLuc()) setDangTim(false);
    }
  }, [nhanHoSo, phienDoc]);

  useEffect(() => () => phienDoc.huy(), [phienDoc]);

  // Phiếu chuyển sang từ màn Bán vé.
  useEffect(() => {
    const ma = sessionStorage.getItem(KHOA_PHIEU_CHUYEN_THANH_TOAN);
    if (!ma) return;
    sessionStorage.removeItem(KHOA_PHIEU_CHUYEN_THANH_TOAN);
    moPhieu(maHoaDon(ma));
  }, [moPhieu]);

  const phieu = hoSo?.phieu;
  const choThu = phieu && phieu.trangThaiHoaDon === 'Chờ thanh toán' && phieu.trangThaiDatVe === 'Đang giữ chỗ';
  const quaHan = choThu && conLaiGiay(phieu.thoiGianHetHan, bayGio) === 0;
  const chuaCoKhach = phieuOnlineChuaCoKhach(phieu);
  const giaoDichCho = hoSo?.giaoDichCho ?? null;

  // Quá hạn khi đang mở phiếu: tra cứu lại để thủ tục hủy phiếu (BV7) và hiện trạng thái mới.
  // Chỉ hỏi một lần cho mỗi lần mở; nếu máy chủ chưa hủy được thì job BV7 xử lý sau.
  useEffect(() => {
    if (!quaHan || dangGui || dangTim || phieuDaHoiHan.current === phieu.maHoaDon) return;
    phieuDaHoiHan.current = phieu.maHoaDon;
    const yeuCau = phienDoc.batDau();
    traCuuPhieu(maHoaDon(phieu.maHoaDon), yeuCau.signal)
      .then(moi => { if (yeuCau.conHieuLuc()) nhanHoSo(moi); }).catch(() => {})
      .finally(() => setTaiDs(n => n + 1));
  }, [quaHan, dangGui, dangTim, phieu, nhanHoSo, phienDoc]);

  useUnsavedChanges(docBanNhap, {
    hasDraft: false,
    busy: dangGui,
    title: 'Đang xác nhận thanh toán',
    summary: 'Chờ hệ thống xác nhận xong.',
  });

  // Gửi thanh toán hoặc xử lý lại giao dịch QR. Kết quả chỉ áp lên màn hình nếu vẫn đang mở đúng phiếu đó;
  // nhân viên đã chuyển sang phiếu khác thì chỉ báo ngắn, không ghi đè phiếu mới.
  async function guiThanhToan(goiApi, yeuCau, kiemTra) {
    if (!phieu || !chotGui.giu()) return;
    const ma = phieu.maHoaDon;
    setDangGui(true); setLoi(null);
    try {
      const kq = await goiApi(ma);
      if (maDangMo.current !== ma) { setThongBao(`Phiếu ${maHoaDon(ma)} đã thanh toán thành công.`); return; }
      nhanHoSo(kq.hoSo);
      setKetQua({ tienKhachDua: yeuCau.phuongThuc === TIEN_MAT ? kiemTra.soTien : null, tienThoi: kq.ketQua.tienThoi });
      // Giao dịch đã ghi nhận trước đó (bấm lại, mất phản hồi): không thu lần nữa, chỉ báo cho nhân viên biết.
      if (kq.ketQua.maKetQua === 'DA_GHI_NHAN') setThongBao(kq.ketQua.chiTiet ?? 'Giao dịch đã được ghi nhận trước đó.');
    } catch (error) {
      if (maDangMo.current !== ma) { setThongBao(`Phiếu ${maHoaDon(ma)}: ${error.message}`); return; }
      xuLyLoiThanhToan(error, yeuCau, ma);
    } finally {
      chotGui.nha();
      setDangGui(false);
      setTaiDs(n => n + 1);
    }
  }

  function xuLyLoiThanhToan(error, yeuCau, ma) {
    // moPhieu xóa lỗi cũ khi bắt đầu, nên gọi trước rồi mới đặt lỗi.
    if (coGiaoDichChoXuLy(error) || (yeuCau.phuongThuc === QR && ['PHIEU_HET_HAN', 'DA_CHUYEN_HOAN'].includes(error.maKetQua))) {
      // Cổng đã thu: chiTiet cho biết khoản này đã chuyển hoàn hay đang được giữ để xử lý lại.
      setCanhBao({
        tieuDe: coGiaoDichChoXuLy(error) ? 'Cổng đã thu tiền, chưa ghi nhận xong' : 'Phiếu không còn thu tiền được',
        noiDung: `${error.message} ${error.chiTiet ?? ''}`.trim(),
      });
      moPhieu(ma, true);
    } else if (error.maKetQua === 'PHIEU_HET_HAN') {
      setCanhBao({
        tieuDe: 'Phiếu đã quá hạn thanh toán',
        noiDung: 'Phiếu đã tự hủy và trả ghế. Không thu tiền của khách; lập phiếu mới nếu khách vẫn mua.',
      });
      moPhieu(ma, true);
    } else if (['PHIEU_DA_THANH_TOAN', 'PHIEU_DA_HUY', 'PHIEU_KHONG_CHO_THANH_TOAN', 'PHIEU_ONLINE_CHUA_CO_KHACH',
      'KHONG_CO_GIAO_DICH_CHO_XU_LY', 'TONG_TIEN_KHONG_KHOP', 'PHIEU_KHONG_CO_VE_HOP_LE', 'DON_MON_KHONG_HOP_LE'].includes(error.maKetQua)) {
      moPhieu(ma, true).then(() => { if (maDangMo.current === ma) setLoi(error.message); });
    } else if (error.maKetQua === 'TIEN_KHACH_DUA_KHONG_DU') {
      const thieu = Number(error.duLieu?.tongThanhToan) - yeuCau.soTienKhachDua;
      // tổng tiền đã đổi so với lúc mở phiếu
      moPhieu(ma, true).then(() => {
        if (maDangMo.current === ma) setLoi(thieu > 0 ? `${error.message} Còn thiếu ${dinhDangTien(thieu)}.` : error.message);
      });
    } else {
      setLoi(error.message);
    }
  }

  const xacNhanThanhToan = (yeuCau, kiemTra) => guiThanhToan(ma => thanhToan(ma, yeuCau), yeuCau, kiemTra);
  const xuLyLai = () => guiThanhToan(xuLyLaiGiaoDich, { phuongThuc: QR }, null);

  async function huy() {
    setDangGui(true);
    try {
      await huyPhieu(phieu.maHoaDon);
      setHoiHuy(false);
      setThongBao(`Đã hủy phiếu ${maHoaDon(phieu.maHoaDon)}, ghế và món kèm đã được trả lại.`);
      await moPhieu(phieu.maHoaDon, true);
      setTaiDs(n => n + 1);
    } catch (error) {
      setHoiHuy(false); setLoi(error.message);
      if (error.maKetQua === 'PHIEU_DA_THANH_TOAN') moPhieu(phieu.maHoaDon, true);
    } finally {
      setDangGui(false);
    }
  }

  function sangHuyVe() {
    sessionStorage.setItem(KHOA_PHIEU_CHUYEN_HUY_VE, String(phieu.maHoaDon));
    location.hash = 'quay/huy-ve-tai-quay';
  }

  const trangThai = phieu && trangThaiPhieu(phieu);

  return (
    <div className="quay-vung pt-3">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Thanh toán tại quầy</h2>
        <nav aria-label="Chức năng khác" className="flex flex-wrap gap-2 text-sm">
          {[['quay/huy-ve-tai-quay', 'Hủy vé', 'cancel'], ['quay/in-ve', 'In lại vé / hóa đơn', 'receipt'], ['quay/so-do-ghe', 'Sơ đồ ghế', 'seat']].map(([id, nhan, icon]) => (
            <a key={id} href={`#${id}`} className={`${nutPhu} min-h-9`}><Icon name={icon} />{nhan}</a>
          ))}
        </nav>
      </div>
      <div className="grid gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="grid content-start gap-4 md:grid-cols-2 xl:grid-cols-1">
          <section className={`${khung} self-start p-4`}><OTraCuu onTraCuu={ma => moPhieu(ma)} dangTim={dangTim} /></section>
          <GiaoDichCho ds={dsChoXuLy} onChon={ma => moPhieu(ma, true)} />
          <HangCho dsPhieu={dsPhieu} loi={loiDs} maDangChon={phieu?.maHoaDon} bayGio={bayGio}
            onChon={ma => moPhieu(ma, true)} onTaiLai={() => setTaiDs(n => n + 1)} />
        </div>

        <div className="min-w-0">
          {loi && <InlineError className="mb-3">{loi}</InlineError>}
          {!phieu && !dangTim && (
            <div className={`${khung} grid min-h-[16rem] place-items-center p-6 text-center text-sm text-muted`}>
              <p><Icon name="receipt" className="mx-auto mb-2 h-8 w-8" />Chọn một phiếu đang chờ hoặc tra cứu theo mã HD-/PD- để thu tiền.</p>
            </div>
          )}
          {dangTim && !phieu && <p role="status" className="text-sm text-muted">Đang tải phiếu…</p>}
          {phieu && (
            <section className={`${khung} p-4`} aria-labelledby="chi-tiet-phieu">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="chi-tiet-phieu" className="text-lg font-semibold tracking-tight">
                  Phiếu {maHoaDon(phieu.maHoaDon)} <NhanTrangThai>{trangThai}</NhanTrangThai>{' '}
                  <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${laPhieuOnline(phieu) ? 'border-sky-600 text-sky-800' : 'border-line text-muted'}`}>
                    {tenKenhDat(phieu)}
                  </span>
                </h3>
                {choThu && <DemNguoc hetHan={phieu.thoiGianHetHan} bayGio={bayGio} />}
              </div>
              <div className="mt-3"><ThongTinSuat phieu={phieu} /></div>
              <div className="mt-3"><BangVeMon hoSo={hoSo} /></div>

              {giaoDichCho && <XuLyLaiGiaoDich giaoDich={giaoDichCho} dangGui={dangGui} onXuLyLai={xuLyLai} />}

              {choThu && !quaHan && chuaCoKhach && !giaoDichCho && (
                <p role="alert" className="mt-4 rounded-lg border-l-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
                  Phiếu Online chưa có thông tin khách hàng. Vui lòng hướng dẫn khách bổ sung thông tin trên web
                  trước khi thanh toán tại quầy (hạn giữ chỗ: {ngayGio(phieu.thoiGianHetHan)}).
                </p>
              )}

              {choThu && !quaHan && !chuaCoKhach && !giaoDichCho && (
                <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
                  <ThuTien key={phieu.maHoaDon} phieu={phieu} dangGui={dangGui} onThanhToan={xacNhanThanhToan} />
                  <div className="space-y-2 text-sm">
                    <p className="quay-phai-thu p-4">
                      <span className="block text-muted">Tổng phải thu</span>
                      <span className="quay-so-tien text-3xl font-bold leading-tight tracking-tight tabular-nums">{dinhDangTien(phieu.tongThanhToan)}</span>
                    </p>
                    <p className="text-xs text-muted">
                      Hạn thanh toán {ngayGio(phieu.thoiGianHetHan)}{laPhieuOnline(phieu) && ' (hạn gốc của phiếu Online)'}. Hệ thống kiểm tra lại hạn khi xác nhận.
                    </p>
                    {!laPhieuOnline(phieu) && (
                      <button type="button" className={`${nutNguyHiem} w-full`} disabled={dangGui} onClick={() => setHoiHuy(true)}>
                        <Icon name="cancel" />Hủy phiếu
                      </button>
                    )}
                  </div>
                </div>
              )}

              {phieu.trangThaiHoaDon === 'Đã thanh toán' && (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  {ketQua ? (
                    <div role="status" className="flex items-start gap-3 rounded-lg bg-emerald-50 p-3 text-emerald-900">
                      <Icon name="checkCircle" className="mt-0.5 h-5 w-5" />
                      <div className="text-sm">
                        <p className="font-bold">Thanh toán thành công · {phieu.phuongThuc === QR ? 'Chuyển khoản QR' : 'Tiền mặt'}</p>
                        {ketQua.tienKhachDua != null && <p>Khách đưa {dinhDangTien(ketQua.tienKhachDua)} · <b>Tiền thối {dinhDangTien(ketQua.tienThoi)}</b></p>}
                        <p>Vé đã xuất, ghế đã chuyển sang “Đã bán”.</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted">
                      Đã thu {dinhDangTien(phieu.soTienDaThu)} · {phieu.phuongThuc} · {ngayGio(phieu.thoiGianThanhToan)} · {phieu.tenNhanVienThu}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <NutIn onIn={setCheDoIn} />
                    <div className="flex gap-2">
                      {hoSo.ve.some(v => v.coTheHuy) && (
                        <button type="button" className={nutNguyHiem} onClick={sangHuyVe}><Icon name="cancel" />Hủy vé</button>
                      )}
                      {ketQua && (
                        <button type="button" className={nutPhu}
                          onClick={() => { phienDoc.huy(); maDangMo.current = null; setHoSo(null); setKetQua(null); setDangTim(false); }}>
                          Phiếu tiếp theo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {['Đã hủy', 'Hết hạn'].includes(trangThai) && (
                <>
                  <p className="mt-4 rounded-lg bg-canvas p-3 text-sm text-muted">
                    Phiếu {trangThai === 'Hết hạn' ? 'đã quá hạn thanh toán và tự hủy' : 'đã bị hủy'}: ghế và món kèm đã được trả lại. Lập phiếu mới ở màn Bán vé nếu khách vẫn mua.
                  </p>
                  {/* Tiền QR về trễ chỉ được xử lý từ giao dịch cổng đã thu thật (khung "Xử lý lại giao dịch"), không nhập tay. */}
                  {!giaoDichCho && (
                    <p className="mt-3 text-xs text-muted">
                      {trangThai === 'Hết hạn'
                        ? 'Khoản QR cổng đã thu cho phiếu này (nếu có) được hệ thống tự chuyển vào danh sách chờ hoàn tiền.'
                        : 'Nếu khách đã chuyển khoản cho phiếu bị hủy này, báo quản lý xử lý hoàn tiền.'}
                    </p>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog open={hoiHuy} tone="danger" busy={dangGui} title={phieu ? `Hủy phiếu ${maHoaDon(phieu.maHoaDon)}?` : 'Hủy phiếu?'}
        description="Phiếu chưa thanh toán sẽ bị hủy: trả ghế, hủy món kèm và hoàn số lượng về kho. Không thể hoàn tác."
        cancelLabel="Không hủy" confirmLabel="Hủy phiếu" busyLabel="Đang hủy…" onDismiss={() => setHoiHuy(false)} onConfirm={huy} />
      {canhBao && (
        <Dialog open tone="warning" title={canhBao.tieuDe} description={canhBao.noiDung} onDismiss={() => setCanhBao(null)}
          footer={<button type="button" data-dialog-focus className={dialogPrimary} onClick={() => setCanhBao(null)}>Đã hiểu</button>} />
      )}
      <Toast message={thongBao} onDismiss={dongThongBao} />
      <VungIn hoSo={hoSo} cheDo={cheDoIn} tienKhachDua={ketQua?.tienKhachDua} tienThoi={ketQua?.tienKhachDua != null ? ketQua.tienThoi : undefined} />
    </div>
  );
}

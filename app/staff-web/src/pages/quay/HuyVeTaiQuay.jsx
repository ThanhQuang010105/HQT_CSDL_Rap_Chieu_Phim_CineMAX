import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import InlineError from '../../components/ui/InlineError';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import { docPhieu, huyVe, traCuuPhieu, xacNhanDaHoanTien } from '../../api/quay';
import { NhanTrangThai, NutQuayLai, OTraCuu, ThongTinSuat, trangThaiPhieu } from './PhieuVe';
import { khung, nutChinh, nutNguyHiem } from './kieu';
import { KHOA_PHIEU_CHUYEN_HUY_VE, TIEN_MAT, dinhDangTien, khoanChoHoan, maHoaDon, monChoGiao, ngayGio, tomTatHuyVe } from './banVe';

// BV8: hủy vé đã thanh toán tại quầy. Phạt tính trên từng vé từ số tiền khách thực trả (VE.TienThucTra):
// hủy sớm / hủy muộn theo THAM_SO_HE_THONG (mặc định 20% / 100%); suất đã bắt đầu thì không hủy.
export default function HuyVeTaiQuay({ docBanNhap }) {
  const [hoSo, setHoSo] = useState(null);
  const [dangTim, setDangTim] = useState(false);
  const [loi, setLoi] = useState(null);
  const [chon, setChon] = useState([]);
  const [hoiHuy, setHoiHuy] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [ketQua, setKetQua] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const dongThongBao = useCallback(() => setThongBao(null), []);

  const moPhieu = useCallback(async (ma, laMaHoaDon = false) => {
    setDangTim(true); setLoi(null); setChon([]);
    try {
      const kq = laMaHoaDon ? await docPhieu(ma) : await traCuuPhieu(ma);
      setHoSo(kq);
      return kq;
    } catch (error) {
      setHoSo(null); setLoi(error.message);
      return null;
    } finally {
      setDangTim(false);
    }
  }, []);

  useEffect(() => {
    const ma = sessionStorage.getItem(KHOA_PHIEU_CHUYEN_HUY_VE);
    if (!ma) return;
    sessionStorage.removeItem(KHOA_PHIEU_CHUYEN_HUY_VE);
    moPhieu(Number(ma), true);
  }, [moPhieu]);

  useUnsavedChanges(docBanNhap, {
    hasDraft: chon.length > 0,
    busy: dangGui,
    title: 'Vé đang chọn để hủy',
    summary: `${chon.length} vé chưa được hủy.`,
    description: 'Rời màn hình hủy vé?',
    cancelLabel: 'Ở lại',
  });

  const phieu = hoSo?.phieu;
  const daThanhToan = phieu?.trangThaiHoaDon === 'Đã thanh toán';
  const tomTat = hoSo ? tomTatHuyVe(hoSo.ve, chon) : null;
  const choHoan = khoanChoHoan(hoSo?.ve ?? []);
  const chuaGiao = monChoGiao(hoSo?.mon ?? []);
  // Thu bằng tiền mặt thì trả tiền mặt; ví điện tử, thẻ, QR đều hoàn về giao dịch gốc qua cổng.
  const quaCong = Boolean(phieu?.phuongThuc) && phieu.phuongThuc !== TIEN_MAT;

  function doiChon(maVe) {
    setChon(hienTai => (hienTai.includes(maVe) ? hienTai.filter(ma => ma !== maVe) : [...hienTai, maVe]));
  }

  async function xacNhanHuy() {
    setDangGui(true); setLoi(null);
    try {
      const kq = await huyVe(phieu.maHoaDon, chon);
      setHoiHuy(false);
      setKetQua(kq.ketQua);
      await moPhieu(phieu.maHoaDon, true);
    } catch (error) {
      setHoiHuy(false); setLoi(error.message);
      if (['SUAT_DA_BAT_DAU', 'VE_KHONG_THE_HUY'].includes(error.maKetQua)) moPhieu(phieu.maHoaDon, true);
    } finally {
      setDangGui(false);
    }
  }

  async function xacNhanHoan() {
    setDangGui(true); setLoi(null);
    try {
      // Gửi đúng các khoản đang hiện trên màn hình: khoản phát sinh sau đó vẫn chờ hoàn.
      const kq = await xacNhanDaHoanTien(phieu.maHoaDon, choHoan);
      setThongBao(kq.soDongCapNhat
        ? `Đã ghi nhận hoàn ${dinhDangTien(kq.tongTienHoan)} cho ${kq.soDongCapNhat} vé.`
        : 'Các vé đã được ghi nhận hoàn tiền trước đó.');
      setKetQua(null);
      await moPhieu(phieu.maHoaDon, true);
    } catch (error) {
      if (error.maKetQua === 'KHOAN_HOAN_DA_THAY_DOI') await moPhieu(phieu.maHoaDon, true);
      setLoi(error.message);
    } finally {
      setDangGui(false);
    }
  }

  return (
    <div className="quay-vung pt-3">
      <NutQuayLai />
      <h2 className="mb-1 text-2xl font-semibold tracking-tight">Hủy vé tại quầy</h2>
      <p className="mb-4 text-sm text-muted">Phí hủy (hủy sớm / hủy muộn theo tham số hệ thống) tính trên số tiền khách thực trả của từng vé; suất đã bắt đầu thì không hủy. Món mua kèm đã thanh toán không hoàn theo vé.</p>
      <div className="grid gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <section className={`${khung} self-start p-4`}>
          <OTraCuu id="ma-huy-ve" onTraCuu={ma => { setKetQua(null); moPhieu(ma); }} dangTim={dangTim} nhan="Mã hóa đơn đã thanh toán" />
        </section>

        <div className="min-w-0 space-y-3">
          {loi && <InlineError>{loi}</InlineError>}
          {!phieu && !dangTim && (
            <div className={`${khung} grid min-h-[12rem] place-items-center p-6 text-center text-sm text-muted`}>
              <p><Icon name="ticket" className="mx-auto mb-2 h-8 w-8" />Tra cứu hóa đơn khách đưa (HD-…) để chọn vé cần hủy.</p>
            </div>
          )}
          {phieu && (
            <section className={`${khung} p-4`} aria-labelledby="ve-can-huy">
              <h3 id="ve-can-huy" className="text-lg font-bold">Hóa đơn {maHoaDon(phieu.maHoaDon)} <NhanTrangThai>{trangThaiPhieu(phieu)}</NhanTrangThai></h3>
              <div className="mt-2"><ThongTinSuat phieu={phieu} /></div>
              {daThanhToan && <p className="mt-1 text-sm text-muted">Đã thu {dinhDangTien(phieu.soTienDaThu)} bằng {phieu.phuongThuc} lúc {ngayGio(phieu.thoiGianThanhToan)}.</p>}
              {!daThanhToan && <InlineError className="mt-3">Chỉ hủy được vé của hóa đơn đã thanh toán. Phiếu chưa thanh toán thì hủy cả phiếu ở màn hình Thanh toán.</InlineError>}

              {daThanhToan && chuaGiao.length > 0 && (
                <p className="mt-3 rounded-lg border border-line bg-canvas p-3 text-sm">
                  <b>Món chưa giao:</b> {chuaGiao.map(m => `${m.tenMon} × ${m.soLuong}`).join(', ')}.
                  {' '}Khách nhận tại quầy dịch vụ của rạp này bằng mã {maHoaDon(phieu.maHoaDon)}, kể cả khi vé đã hủy.
                </p>
              )}

              {daThanhToan && (
                <fieldset className="mt-4" disabled={dangGui}>
                  <legend className="text-sm font-semibold">Chọn vé cần hủy</legend>
                  <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                    {hoSo.ve.map(v => (
                      <li key={v.maVe}>
                        <label className={`flex min-h-12 items-center gap-3 px-3 py-2 text-sm ${v.coTheHuy ? 'cursor-pointer hover:bg-canvas' : 'opacity-70'}`}>
                          <input type="checkbox" disabled={!v.coTheHuy} checked={chon.includes(v.maVe)} onChange={() => doiChon(v.maVe)} className="h-4 w-4" />
                          <span className="min-w-0 flex-1">
                            <b>Ghế {v.tenGhe}</b> <span className="text-xs text-muted">{v.loaiGhe} · thực trả {dinhDangTien(v.tienThucTra)}</span>
                            <span className="mt-0.5 block text-xs">
                              {v.trangThaiHoan
                                ? <>Đã hủy ({v.loaiHuy}) · phạt {dinhDangTien(v.tienPhat)} · hoàn {dinhDangTien(v.tienHoan)} · <NhanTrangThai>{v.trangThaiHoan}</NhanTrangThai></>
                                : v.coTheHuy
                                  ? <span className={v.loaiHuyDuKien === 'Hủy muộn' ? 'text-danger' : 'text-muted'}>{v.loaiHuyDuKien}: phạt {dinhDangTien(v.tienPhatDuKien)}, hoàn {dinhDangTien(v.tienHoanDuKien)}</span>
                                  : <span className="text-muted">Không hủy được (suất đã bắt đầu hoặc vé chưa xuất)</span>}
                            </span>
                          </span>
                          <NhanTrangThai>{v.trangThai}</NhanTrangThai>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}

              {daThanhToan && chon.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-canvas p-3 text-sm">
                  <p>
                    {tomTat.soVe} vé · thực trả {dinhDangTien(tomTat.thucTra)} · phạt <b className="text-danger">{dinhDangTien(tomTat.phat)}</b> ·
                    hoàn <b className="text-emerald-700">{dinhDangTien(tomTat.hoan)}</b> ({quaCong ? 'qua cổng thanh toán' : 'tiền mặt'})
                  </p>
                  <button type="button" className={nutNguyHiem} onClick={() => setHoiHuy(true)}><Icon name="cancel" />Hủy {tomTat.soVe} vé</button>
                </div>
              )}

              {ketQua && (
                <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                  Đã hủy vé: tổng phạt {dinhDangTien(ketQua.tongTienPhat)}, tổng hoàn {dinhDangTien(ketQua.tongTienHoan)}. Ghế đã được trả lại để bán.
                </p>
              )}

              {choHoan.danhSachHoanTien.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <p className="font-semibold">Còn {choHoan.danhSachHoanTien.length} vé chờ hoàn {dinhDangTien(choHoan.tongTien)}</p>
                  <p className="mt-1">
                    {quaCong
                      ? 'Hoàn qua cổng thanh toán (mô phỏng): bấm để gửi lệnh hoàn và ghi nhận cổng đã hoàn.'
                      : 'Đưa đủ tiền mặt cho khách rồi bấm xác nhận để ghi nhận đã hoàn.'}
                  </p>
                  <button type="button" className={`${nutChinh} mt-2`} disabled={dangGui} onClick={xacNhanHoan}>
                    <Icon name="check" />{quaCong ?'Hoàn qua cổng (mô phỏng)' : 'Xác nhận đã hoàn tiền mặt'}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog open={hoiHuy} tone="danger" busy={dangGui} title={`Hủy ${tomTat?.soVe ?? 0} vé?`}
        description={tomTat ? `Phạt ${dinhDangTien(tomTat.phat)}, hoàn cho khách ${dinhDangTien(tomTat.hoan)}. Ghế được trả lại để bán; không thể hoàn tác. Hệ thống tính lại phạt theo thời điểm xác nhận.` : ''}
        cancelLabel="Không hủy" confirmLabel="Xác nhận hủy vé" busyLabel="Đang hủy…" onDismiss={() => setHoiHuy(false)} onConfirm={xacNhanHuy} />
      <Toast message={thongBao} onDismiss={dongThongBao} />
    </div>
  );
}

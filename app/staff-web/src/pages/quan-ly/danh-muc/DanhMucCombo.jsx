import React, { useCallback, useEffect, useState } from 'react';
import { doiTrangThaiCombo, layChiTietCombo, layCombo, luuCombo, taiAnhCombo } from '../../../api/danhMucQuanLy';
import Icon from '../../../components/Icon';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { dialogPrimary } from '../../../components/ui/Dialog';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import HeaderActions from '../../../layout/HeaderActions';
import BangCombo from './BangCombo';
import FormCombo from './FormCombo';
import { soLuongComboHopLe } from './ThanhPhanCombo';
import { dangBan, docGiaBan, giaBanHopLe, hienThiGiaBan, ngungBan } from './sanPham';

const formRong = { tenCombo: '', giaCombo: '', moTa: '', thanhPhan: [] };
const formTuCombo = combo => ({
  tenCombo: combo.tenCombo,
  giaCombo: hienThiGiaBan(combo.giaComboVanBan ?? combo.giaCombo),
  moTa: combo.moTa ?? '',
  thanhPhan: combo.thanhPhan.map(mon => ({ ...mon, soLuong: String(mon.soLuong) })),
});

export default function DanhMucCombo({ docBanNhap }) {
  const [tuKhoa, setTuKhoa] = useState('');
  const [trangThaiLoc, setTrangThaiLoc] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [combo, setCombo] = useState(null);
  const [form, setForm] = useState(formRong);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState('');
  const [toast, setToast] = useState('');
  const [anhCho, setAnhCho] = useState(null);
  const dismissToast = useCallback(() => setToast(''), []);
  const reload = () => setRevision(n => n + 1);
  const baseline = combo ? formTuCombo(combo) : formRong;
  const gia = docGiaBan(form.giaCombo);
  const giaDeSoSanh = giaBanHopLe(gia) ? hienThiGiaBan(gia) : form.giaCombo.trim();
  const dirty = open && (
    anhCho !== null ||
    form.tenCombo.trim() !== baseline.tenCombo || giaDeSoSanh !== baseline.giaCombo ||
    form.moTa.trim() !== baseline.moTa || form.thanhPhan.length !== baseline.thanhPhan.length ||
    form.thanhPhan.some((mon, i) => mon.maSanPham !== baseline.thanhPhan[i]?.maSanPham ||
      mon.soLuong !== baseline.thanhPhan[i]?.soLuong)
  );

  useUnsavedChanges(docBanNhap, {
    hasDraft: dirty, busy: open && !!busy, title: combo?.tenCombo ?? 'Combo mới',
    description: 'Thông tin combo bạn đang nhập sẽ bị bỏ nếu rời trang.',
    cancelLabel: 'Tiếp tục chỉnh sửa',
  });

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setLoadError('');
      try {
        const danhSach = await layCombo({ tuKhoa }, controller.signal);
        if (!controller.signal.aborted) setItems(danhSach);
      } catch (err) {
        if (!controller.signal.aborted) setLoadError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [tuKhoa, revision]);

  function moForm(item) {
    setAnhCho(null);
    setCombo(item);
    setForm(item ? formTuCombo(item) : formRong);
    setErrors({});
    setError('');
    setToast('');
    setOpen(true);
  }

  async function suaCombo(maCombo) {
    if (busy) return;
    setBusy('chi-tiet');
    setLoadError('');
    try {
      moForm(await layChiTietCombo(maCombo));
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setBusy('');
    }
  }

  function doiTruong(name, value) {
    setForm(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: undefined }));
  }

  async function luu(event) {
    event.preventDefault();
    if (busy || !dirty) return;
    const tenCombo = form.tenCombo.trim();
    const moTa = form.moTa.trim() || null;
    const loi = {};
    if (!tenCombo) loi.tenCombo = 'Nhập tên combo.';
    if (!giaBanHopLe(gia)) loi.giaCombo = 'Nhập giá lớn hơn 0, tối đa 16 chữ số nguyên và 2 chữ số lẻ.';
    if (!form.thanhPhan.length) loi.thanhPhan = 'Combo cần ít nhất một món.';
    const monSai = form.thanhPhan.find(mon => !soLuongComboHopLe(mon.soLuong));
    if (monSai) loi.thanhPhan = 'Kiểm tra số lượng món.';
    setErrors(loi);
    setError('');
    const truongLoi = Object.keys(loi)[0];
    if (truongLoi) {
      const selector = monSai ? `[name="soLuong-${monSai.maSanPham}"]` : '[aria-expanded]';
      const input = truongLoi === 'thanhPhan'
        ? event.currentTarget.querySelector(selector) : event.currentTarget.elements.namedItem(truongLoi);
      input?.focus();
      return;
    }

    setBusy('luu');
    try {
      const thanhPhan = form.thanhPhan.map(mon => ({ ...mon, soLuong: Number(mon.soLuong) }));
      const { maCombo } = await luuCombo(combo?.maCombo, {
        tenCombo, giaCombo: gia, moTa, thanhPhan: thanhPhan.map(({ maSanPham, soLuong }) => ({ maSanPham, soLuong })),
      });
      const daLuu = { trangThai: dangBan, ...combo, maCombo, tenCombo, giaComboVanBan: gia, moTa, thanhPhan };
      setCombo(daLuu);
      setForm(formTuCombo(daLuu));
      const daTaiAnh = !anhCho || await taiAnh(anhCho, maCombo);
      if (daTaiAnh) setToast(combo ? 'Đã lưu thay đổi combo.' : 'Đã thêm combo.');
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  const seNgungBan = combo?.trangThai === dangBan;

  async function doiTrangThai() {
    const trangThai = seNgungBan ? ngungBan : dangBan;
    setBusy('trang-thai');
    setError('');
    try {
      await doiTrangThaiCombo(combo.maCombo, trangThai);
      setCombo(current => ({ ...current, trangThai }));
      setToast(seNgungBan ? 'Đã ngừng bán combo.' : 'Đã mở bán lại combo.');
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function taiAnh(file, ma = combo?.maCombo) {
    setError('');
    if (!ma) { setAnhCho(file); return true; }
    if (file.size > 5 * 1024 * 1024) {
      setError('File ảnh vượt quá 5 MiB.');
      return;
    }
    setBusy('anh');
    try {
      const anh = await taiAnhCombo(ma, file);
      setCombo(current => ({ ...current, maAnhDaiDien: anh.maAnh, objectKey: anh.objectKey }));
      setAnhCho(null);
      setToast('Đã cập nhật ảnh đại diện combo.');
      reload();
      return true;
    } catch (err) {
      setError('Thông tin đã được lưu, nhưng ảnh chưa tải lên. ' + err.message);
      return false;
    } finally {
      setBusy('');
    }
  }

  const boNhap = confirm === 'draft';

  return (
    <>
      <HeaderActions>
        <button type="button" disabled={!!busy} onClick={() => moForm(null)} className={dialogPrimary + ' gap-2'}>
          <Icon name="plus" /> Thêm combo
        </button>
      </HeaderActions>
      <div className="pt-3">
        <BangCombo {...{ items, tuKhoa, loading, trangThaiLoc }} error={loadError} selected={open ? combo?.maCombo : null}
          busy={!!busy} onTim={setTuKhoa} onTrangThaiLoc={setTrangThaiLoc} onReload={reload} onSelect={suaCombo} />
      </div>
      {open && <FormCombo {...{ combo, form, errors, error, busy, toast, dirty, anhCho }}
        onDismissToast={dismissToast} onChange={doiTruong} onSave={luu} onUpload={taiAnh} onBoAnh={() => setAnhCho(null)}
        onClose={() => dirty ? setConfirm('draft') : setOpen(false)} onStatus={() => setConfirm('status')} />}
      {confirm && <ConfirmDialog open tone="warning"
        title={boNhap ? 'Bỏ thay đổi chưa lưu?' : seNgungBan ? 'Ngừng bán combo?' : 'Bán lại combo?'}
        description={boNhap ? 'Thông tin combo đang nhập sẽ bị bỏ.' : seNgungBan
          ? `“${combo.tenCombo}” sẽ ngừng bán tại quầy ngay khi xác nhận.`
          : `“${combo.tenCombo}” sẽ được mở bán lại theo tồn kho của các món thành phần.`}
        confirmLabel={boNhap ? 'Bỏ thay đổi' : seNgungBan ? 'Ngừng bán' : 'Bán lại'}
        cancelLabel={boNhap ? 'Tiếp tục chỉnh sửa' : 'Hủy'}
        onDismiss={() => setConfirm('')}
        onConfirm={() => { setConfirm(''); if (boNhap) setOpen(false); else doiTrangThai(); }} />}
    </>
  );
}

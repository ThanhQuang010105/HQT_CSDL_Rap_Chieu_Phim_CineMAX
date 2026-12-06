import React, { useCallback, useEffect, useState } from 'react';
import { doiTrangThaiSanPham, laySanPham, luuSanPham, taiAnhSanPham } from '../../api/danhMucQuanLy';
import Icon from '../../components/Icon';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { dialogPrimary } from '../../components/ui/Dialog';
import Toast from '../../components/ui/Toast';
import useUnsavedChanges from '../../components/ui/useUnsavedChanges';
import HeaderActions from '../../layout/HeaderActions';
import BangSanPham from './danh-muc/BangSanPham';
import FormSanPham from './danh-muc/FormSanPham';
import DanhMucCombo from './danh-muc/DanhMucCombo';
import { dangBan, docGiaBan, formRong, formTuSanPham, giaBanHopLe, hienThiGiaBan, maHienThi, ngungBan } from './danh-muc/sanPham';

const locMacDinh = { tuKhoa: '', loaiSanPham: '', trangThai: '' };

export default function DanhMuc({ docBanNhap }) {
  const [tab, setTab] = useState('Sản phẩm');

  return (
    <>
      <div role="group" aria-label="Danh mục dịch vụ" className="sticky top-14 z-[9] -mt-2 flex gap-5 border-b border-line bg-canvas pt-2">
        {['Sản phẩm', 'Combo'].map(nhan => (
          <button key={nhan} type="button" aria-pressed={tab === nhan} onClick={() => setTab(nhan)}
            className={'-mb-px min-h-11 border-b-[3px] px-0.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ' +
              (tab === nhan ? 'border-brand font-bold text-brand' : 'border-transparent font-medium text-muted hover:text-brand')}>
            {nhan}
          </button>
        ))}
      </div>
      {tab === 'Combo' ? <DanhMucCombo docBanNhap={docBanNhap} /> : <DanhMucSanPham docBanNhap={docBanNhap} />}
    </>
  );
}

function DanhMucSanPham({ docBanNhap }) {
  const [filters, setFilters] = useState(locMacDinh);
  const [trangThaiLoc, setTrangThaiLoc] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [sp, setSp] = useState(null);
  const [form, setForm] = useState(formRong);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState('');
  const [anhCho, setAnhCho] = useState(null);
  const dismissToast = useCallback(() => setToast(''), []);
  const reload = () => setRevision(value => value + 1);
  const baseline = sp ? formTuSanPham(sp) : formRong;
  const giaHienTai = docGiaBan(form.donGia);
  const giaDeSoSanh = giaBanHopLe(giaHienTai) ? hienThiGiaBan(giaHienTai) : form.donGia.trim();
  const dirty = open && (
    anhCho !== null ||
    giaDeSoSanh !== baseline.donGia ||
    form.tenSanPham.trim() !== baseline.tenSanPham.trim() ||
    form.loaiSanPham !== baseline.loaiSanPham ||
    form.donViTinh.trim() !== baseline.donViTinh.trim()
  );

  useUnsavedChanges(docBanNhap, {
    hasDraft: dirty, busy: !!busy, title: sp?.tenSanPham ?? 'Sản phẩm mới',
    description: 'Thông tin sản phẩm bạn đang nhập sẽ bị bỏ nếu rời trang.',
    cancelLabel: 'Tiếp tục chỉnh sửa',
  });

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setLoadError('');
      try {
        const danhSach = await laySanPham(filters, controller.signal);
        if (!controller.signal.aborted) setItems(danhSach);
      } catch (err) {
        if (!controller.signal.aborted) setLoadError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [filters, revision]);

  function moForm(sanPham, hien = true) {
    const chuyen = () => {
      setAnhCho(null);
      setSp(sanPham);
      setForm(sanPham ? formTuSanPham(sanPham) : formRong);
      setOpen(hien);
      setError('');
      setErrors({});
    };
    if (dirty) setConfirm({ type: 'draft', action: chuyen });
    else chuyen();
  }

  async function luu(event) {
    event.preventDefault();
    if (busy || !dirty) return;
    const tenSanPham = form.tenSanPham.trim();
    const donViTinh = form.donViTinh.trim();
    const donGia = docGiaBan(form.donGia);
    const loi = {};
    if (!tenSanPham) loi.tenSanPham = 'Nhập tên sản phẩm.';
    if (!form.loaiSanPham) loi.loaiSanPham = 'Chọn loại sản phẩm.';
    if (!donViTinh) loi.donViTinh = 'Nhập đơn vị tính.';
    if (!giaBanHopLe(donGia))
      loi.donGia = 'Nhập giá lớn hơn 0, tối đa 16 chữ số nguyên và 2 chữ số lẻ.';
    setErrors(loi);
    setError('');
    if (Object.keys(loi).length) {
      event.currentTarget.elements.namedItem(Object.keys(loi)[0])?.focus();
      return;
    }
    setBusy('luu');
    try {
      const data = { tenSanPham, loaiSanPham: form.loaiSanPham, donViTinh, donGia };
      const { maSanPham } = await luuSanPham(sp?.maSanPham, data);
      const daLuu = { trangThai: dangBan, maHienThi: maHienThi(maSanPham), ...sp, ...data, maSanPham, donGiaVanBan: donGia };
      setSp(daLuu);
      setForm(formTuSanPham(daLuu));
      const daTaiAnh = !anhCho || await taiAnh(anhCho, maSanPham);
      if (daTaiAnh) setToast(sp ? 'Đã lưu thông tin sản phẩm.' : 'Đã thêm sản phẩm.');
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function doiTrangThai(trangThai) {
    setConfirm(null);
    setError('');
    setBusy('trang-thai');
    try {
      await doiTrangThaiSanPham(sp.maSanPham, trangThai);
      setSp(current => ({ ...current, trangThai }));
      setToast(trangThai === ngungBan ? 'Đã ngừng bán sản phẩm.' : 'Đã mở bán lại sản phẩm.');
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function taiAnh(file, ma = sp?.maSanPham) {
    setError('');
    if (!ma) { setAnhCho(file); return true; }
    if (file.size > 5 * 1024 * 1024) {
      setError('File ảnh vượt quá 5 MiB.');
      return;
    }
    setBusy('anh');
    try {
      const anh = await taiAnhSanPham(ma, file);
      setSp(current => ({ ...current, maAnhDaiDien: anh.maAnh, objectKey: anh.objectKey }));
      setAnhCho(null);
      setToast('Đã cập nhật ảnh đại diện.');
      reload();
      return true;
    } catch (err) {
      setError('Thông tin đã được lưu, nhưng ảnh chưa tải lên. ' + err.message);
      return false;
    } finally {
      setBusy('');
    }
  }

  const thayDoi = (name, value) => {
    setForm(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: undefined }));
  };
  const boNhap = confirm?.type === 'draft';
  const trangThaiMoi = sp?.trangThai === dangBan ? ngungBan : dangBan;
  const seNgungBan = trangThaiMoi === ngungBan;

  return (
    <>
      <HeaderActions>
        <button type="button" disabled={!!busy} onClick={() => moForm(null)} className={dialogPrimary + ' gap-2'}>
          <Icon name="plus" /> Thêm sản phẩm
        </button>
      </HeaderActions>
      <div className="pt-3">
        <BangSanPham {...{ items, filters, loading }} error={loadError} selected={sp?.maSanPham}
          trangThaiLoc={trangThaiLoc} onTrangThaiLoc={setTrangThaiLoc} busy={!!busy}
          onFilter={setFilters} onReload={reload} onSelect={moForm} />
      </div>
      {open && <FormSanPham {...{ sp, form, errors, error, busy, toast, dirty, anhCho }}
          onDismissToast={dismissToast}
          onChange={thayDoi} onSave={luu} onUpload={taiAnh} onBoAnh={() => setAnhCho(null)} onClose={() => moForm(null, false)}
          onStatus={() => setConfirm({ type: 'status', action: () => doiTrangThai(trangThaiMoi) })} />}
      {confirm && <ConfirmDialog open tone="warning"
        title={boNhap ? 'Bỏ thay đổi chưa lưu?' : seNgungBan ? 'Ngừng bán sản phẩm?' : 'Bán lại sản phẩm?'}
        description={boNhap ? 'Thông tin đang nhập sẽ bị bỏ.' : seNgungBan
          ? `“${sp.tenSanPham}” sẽ ngừng bán lẻ tại quầy ngay khi xác nhận.`
          : `“${sp.tenSanPham}” sẽ được bật bán lẻ tại quầy ngay khi xác nhận.`}
        confirmLabel={boNhap ? 'Bỏ thay đổi' : seNgungBan ? 'Ngừng bán' : 'Bán lại'}
        cancelLabel={boNhap ? 'Tiếp tục chỉnh sửa' : 'Hủy'}
        onDismiss={() => setConfirm(null)}
        onConfirm={() => { const action = confirm.action; setConfirm(null); action(); }}>
        {!boNhap && seNgungBan && sp.soComboDangBan > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-900">
            Sản phẩm vẫn là thành phần của {sp.soComboDangBan} combo đang bán. Các combo này tiếp tục bán theo tồn kho.
          </p>
        )}
      </ConfirmDialog>}
      {!open && <Toast message={toast} onDismiss={dismissToast} />}
    </>
  );
}

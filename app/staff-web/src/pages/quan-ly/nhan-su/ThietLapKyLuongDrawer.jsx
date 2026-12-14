import React, { useState } from 'react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import SideDrawer from '../../../components/ui/SideDrawer';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { kieuNutChinh, kieuNutPhu } from '../kho/giaoDienKho';
import { oNhap } from './GiaoDienNhanSu';

const heSoVietNam = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });

export default function ThietLapKyLuongDrawer({ ky, gioCongChuan, heSoTangCa, busy, docBanNhap, onSave, onDismiss }) {
  const [gioNhap, setGioNhap] = useState(String(gioCongChuan ?? ''));
  const [boThayDoi, setBoThayDoi] = useState(false);
  const [loi, setLoi] = useState('');
  const giaTri = Number(gioNhap);
  const daDoi = gioNhap !== String(gioCongChuan ?? '') && (gioNhap === '' || giaTri !== gioCongChuan);
  const hopLe = giaTri >= 0.01 && giaTri <= 744;
  useUnsavedChanges(docBanNhap, { busy, hasDraft: daDoi, title: 'Giờ công chuẩn chưa lưu',
    description: 'Dữ liệu nhập sẽ bị bỏ khi rời màn hình.', cancelLabel: 'Tiếp tục chỉnh sửa' });

  function dong() {
    if (daDoi) setBoThayDoi(true);
    else onDismiss();
  }

  async function luu(event) {
    event.preventDefault();
    if (busy || !hopLe || !daDoi) return;
    setLoi('');
    try { await onSave(giaTri); }
    catch (error) { setLoi(error.message); }
  }

  return <SideDrawer title="Thiết lập kỳ lương" subtitle={ky.slice(5) + '/' + ky.slice(0, 4)} busy={busy} onDismiss={dong}>
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={luu}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:px-6">
        <label className="block text-sm font-medium">Giờ công chuẩn trong tháng
          <input type="number" min="0.01" max="744" step="0.01" required value={gioNhap} disabled={busy} className={oNhap + ' mt-1 block'}
            onChange={event => { setGioNhap(event.target.value); setLoi(''); }} />
        </label>
        <p className="border-t border-line pt-3 text-sm text-muted">Hệ số tăng ca <strong className="text-ink">
          {heSoTangCa == null ? 'Chưa thiết lập' : heSoVietNam.format(heSoTangCa) + '×'}
        </strong></p>
        {loi && <InlineError>{loi}</InlineError>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-line p-4 sm:px-6">
        <button type="button" className={kieuNutPhu} disabled={busy} onClick={dong}>Hủy</button>
        <button type="submit" className={kieuNutChinh} disabled={busy || !hopLe || !daDoi}>
          {busy ? 'Đang lưu…' : gioCongChuan == null ? 'Tạo kỳ lương' : 'Lưu định mức'}
        </button>
      </footer>
    </form>
    <ConfirmDialog open={boThayDoi} title="Bỏ thay đổi giờ công chuẩn?" confirmLabel="Bỏ thay đổi"
      onDismiss={() => setBoThayDoi(false)} onConfirm={onDismiss} />
  </SideDrawer>;
}

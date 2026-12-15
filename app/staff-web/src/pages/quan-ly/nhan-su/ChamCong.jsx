import React, { useCallback, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { duongDanNhanSu } from '../../../api/nhanSu';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import Toast from '../../../components/ui/Toast';
import { kieuNutPhu } from '../kho/giaoDienKho';
import { oNhap } from './GiaoDienNhanSu';
import FormChamCong from './FormChamCong';
import { ngayVN } from './ngayPhanCa';
import useDuLieuNhanSu from './useDuLieuNhanSu';

function gioCa(ca) {
  const quaDem = ca.batDau.slice(0, 10) !== ca.ketThuc.slice(0, 10);
  return ca.batDau.slice(11, 16) + ' – ' + ca.ketThuc.slice(11, 16) + (quaDem ? ' (+1 ngày)' : '');
}

export default function ChamCong({ docBanNhap, batDau }) {
  const [luaChon, setLuaChon] = useState(() => ({ ngay: batDau?.ngayLam ?? ngayVN(), maCa: batDau?.maCa ?? null,
    maPhanCong: batDau?.maPhanCong }));
  const [chuyen, setChuyen] = useState(null);
  const [toast, setToast] = useState('');
  const dismissToast = useCallback(() => setToast(''), []);
  const { ngay, maCa } = luaChon;
  const ds = useDuLieuNhanSu(ngay ? duongDanNhanSu('cham-cong', { ngayLam: ngay }) : null);
  const theoCa = new Map();
  for (const item of ds.data ?? []) {
    if (!theoCa.has(item.maCa)) theoCa.set(item.maCa, []);
    theoCa.get(item.maCa).push(item);
  }
  const cacCa = Array.from(theoCa.values());
  const nhanVienTrongCa = cacCa.find(ca => ca[0].maCa === maCa);

  function chon(next) {
    if (docBanNhap.current?.busy) return;
    if (docBanNhap.current?.hasDraft) setChuyen(next);
    else setLuaChon(next);
  }

  return <section className="space-y-4">
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Chấm công theo ca</h2>
        <label className="text-sm font-medium">Ngày làm
          <input type="date" value={ngay} min="1900-01-01" max={ngayVN()} className={oNhap + ' mt-1 block'}
            onChange={event => chon({ ngay: event.target.value, maCa: null })} />
        </label>
      </div>
      {ds.loading && <p className="mt-4 text-sm text-muted" role="status">Đang tải các ca làm…</p>}
      {ds.error && <div className="mt-4 space-y-2"><InlineError>{ds.error}</InlineError>
        <button type="button" className={kieuNutPhu} onClick={ds.reload}>Thử lại</button></div>}
      {!ds.loading && !ds.error && !cacCa.length && <p className="mt-4 text-sm text-muted">
        {ngay ? 'Ngày này chưa có ca được phân công.' : 'Chọn ngày làm để xem các ca.'}
      </p>}
      {!!cacCa.length && <div role="group" aria-label="Chọn ca làm" className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {cacCa.map(ca => {
          const mau = ca[0];
          const tong = ca.filter(item => item.trangThai !== 'Hủy').length;
          const daXacNhan = ca.filter(item => item.thoiGianXacNhan).length;
          const active = maCa === mau.maCa;
          return <button key={mau.maCa} type="button" aria-pressed={active}
            onClick={() => { if (!active) chon({ ngay, maCa: mau.maCa }); }}
            className={'min-h-20 rounded-lg border px-3 py-2.5 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ' +
              (active ? 'border-brand bg-canvas' : 'border-line hover:bg-canvas/70')}>
            <span className="flex items-center gap-2 font-semibold"><CalendarClock size={16} aria-hidden="true" />{mau.tenCa}</span>
            <span className="mt-1 block text-xs text-muted">{gioCa(mau)} · {daXacNhan}/{tong} đã xác nhận</span>
          </button>;
        })}
      </div>}
    </div>
    {nhanVienTrongCa && <FormChamCong key={ngay + '/' + maCa} danhSach={nhanVienTrongCa} ngay={ngay} docBanNhap={docBanNhap}
      maPhanCongDoiChieu={luaChon.maPhanCong}
      onSaved={soNguoi => { ds.reload(); setToast('Đã xác nhận chấm công cho ' + soNguoi + ' nhân viên.'); }}
      onReload={ds.reload} />}
    <ConfirmDialog open={chuyen !== null} title="Bỏ dữ liệu đang nhập?" tone="warning"
      description="Giờ chấm công chưa lưu của ca đang xem sẽ bị bỏ." cancelLabel="Tiếp tục nhập" confirmLabel="Bỏ thay đổi"
      onDismiss={() => setChuyen(null)} onConfirm={() => { setLuaChon(chuyen); setChuyen(null); }} />
    <Toast message={toast} onDismiss={dismissToast} />
  </section>;
}

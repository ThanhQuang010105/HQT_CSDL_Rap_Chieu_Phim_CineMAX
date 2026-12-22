import React, { useState } from 'react';
import Icon from '../../components/Icon';
import InlineError from '../../components/ui/InlineError';
import { traCuuPhieu } from '../../api/quay';
import VungIn, { HoaDonVe, TheVe, useInPhieu } from './InPhieu';
import { BangTrangThai, NutQuayLai, OTraCuu } from './PhieuVe';
import { khung, nutChinh, nutPhu } from './kieu';

// Tra cứu hóa đơn đã thanh toán để xem / in lại vé và hóa đơn.
export default function InLaiPhieu() {
  const [hoSo, setHoSo] = useState(null);
  const [loi, setLoi] = useState(null);
  const [dangTim, setDangTim] = useState(false);
  const [cheDoIn, setCheDoIn] = useInPhieu();

  async function tim(ma) {
    setDangTim(true); setLoi(null);
    try { setHoSo(await traCuuPhieu(ma)); } catch (error) { setHoSo(null); setLoi(error.message); } finally { setDangTim(false); }
  }

  const daThu = hoSo?.phieu.trangThaiHoaDon === 'Đã thanh toán';
  const veIn = hoSo?.ve.filter(v => v.trangThai === 'Đã xuất') ?? [];
  return (
    <div className="quay-vung pt-3">
      <NutQuayLai />
      <h2 className="mb-4 text-2xl font-semibold tracking-tight">In lại vé / hóa đơn</h2>
      <div className="grid gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <section className={`${khung} self-start p-4`}><OTraCuu id="ma-in-lai" onTraCuu={tim} dangTim={dangTim} /></section>
        <div className="min-w-0 space-y-3">
          {loi && <InlineError>{loi}</InlineError>}
          {hoSo && (
            <section className={`${khung} p-4`}>
              <BangTrangThai phieu={hoSo.phieu} soVeIn={veIn.length} />
              {daThu && (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <button type="button" className={nutPhu} disabled={!veIn.length} onClick={() => setCheDoIn('ve')}><Icon name="ticket" />In vé ({veIn.length})</button>
                  <button type="button" className={nutChinh} onClick={() => setCheDoIn('hoa-don')}><Icon name="printer" />In hóa đơn</button>
                </div>
              )}
              <div className="mt-4 grid items-start gap-6 md:grid-cols-[minmax(0,26rem)_minmax(0,24rem)]">
                <div className="rounded-xl border border-line p-5 shadow-sm"><HoaDonVe hoSo={hoSo} /></div>
                <div className="space-y-3">{veIn.map(v => <TheVe key={v.maVe} phieu={hoSo.phieu} ve={v} />)}</div>
              </div>
            </section>
          )}
        </div>
      </div>
      <VungIn hoSo={hoSo} cheDo={cheDoIn} />
    </div>
  );
}

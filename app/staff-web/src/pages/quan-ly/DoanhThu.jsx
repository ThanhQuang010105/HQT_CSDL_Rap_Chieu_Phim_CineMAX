import React, { useEffect, useState } from 'react';
import docBaoCaoDoanhThu from '../../api/doanhThu';
import Icon from '../../components/Icon';
import InlineError from '../../components/ui/InlineError';
import BoLocDoanhThu from './doanh-thu/BoLocDoanhThu';
import KetQuaDoanhThu, { SkeletonDoanhThu } from './doanh-thu/KetQuaDoanhThu';
import { dinhDangNgay, kyMacDinh, taoNoiDungCsv, tinhKyTruoc } from './doanh-thu/duLieuDoanhThu';
import './doanh-thu/doanhThu.css';

export default function DoanhThu({ user }) {
  const [yeuCau, setYeuCau] = useState(() => ({ loai: 'thang', ky: kyMacDinh() }));
  const [ketQua, setKetQua] = useState({ yeuCau: null, baoCao: null, loaiDaTai: null, loi: '' });
  const [doiChieu, setDoiChieu] = useState(null);
  const { baoCao } = ketQua;
  const dangTai = ketQua.yeuCau !== yeuCau;
  const kyHienThi = baoCao ?? yeuCau.ky;
  const coDoanhThu = baoCao?.tongQuan.tongDoanhThu > 0;

  useEffect(() => {
    const huy = new AbortController();
    docBaoCaoDoanhThu({ ...yeuCau.ky, kemXepHang: true }, huy.signal)
      .then(baoCao => {
        if (!huy.signal.aborted) setKetQua({ yeuCau, baoCao, loaiDaTai: yeuCau.loai, loi: '' });
      })
      .catch(error => {
        if (!huy.signal.aborted) setKetQua(cu => ({ ...cu, yeuCau, loi: error.message }));
      });
    return () => huy.abort();
  }, [yeuCau]);

  useEffect(() => {
    if (!baoCao) return;
    const ky = tinhKyTruoc(baoCao);
    if (!ky) return;
    const huy = new AbortController();
    docBaoCaoDoanhThu(ky, huy.signal)
      .then(truoc => {
        if (huy.signal.aborted) return;
        const cungRap = truoc.maCumRap === baoCao.maCumRap;
        setDoiChieu({ baoCao, ky, tongQuan: cungRap ? truoc.tongQuan : null });
      })
      .catch(() => {
        if (!huy.signal.aborted) setDoiChieu({ baoCao, ky, tongQuan: null });
      });
    return () => huy.abort();
  }, [baoCao]);

  function xuatBaoCao() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([taoNoiDungCsv(baoCao)], { type: 'text/csv;charset=utf-8' }));
    link.download = `CineMax-doanh-thu-${baoCao.maCumRap}-${baoCao.tuNgay}-${baoCao.denNgay}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <div className="ql9">
      <header className="ql9-header">
        <div>
          <h2>Tổng quan doanh thu</h2>
          <p>Theo dõi doanh thu vé và dịch vụ tại cụm rạp.</p>
        </div>
        <button type="button" className="ql9-nut ql9-nut-chinh" onClick={xuatBaoCao} disabled={!coDoanhThu}>
          <Icon name="download" />Xuất báo cáo
        </button>
      </header>
      <div className="ql9-bo-loc">
        <BoLocDoanhThu yeuCau={yeuCau} loaiDangHien={ketQua.loaiDaTai ?? yeuCau.loai} onApply={(loai, ky) => setYeuCau({ loai, ky })} />
        <p className="ql9-pham-vi">
          <span title={baoCao?.tenCumRap ?? user.tenCumRap}>{baoCao?.tenCumRap ?? user.tenCumRap ?? 'Chưa có cụm rạp'}</span>
          <span aria-hidden="true">·</span>
          <span className="ql9-ky">{dinhDangNgay(kyHienThi.tuNgay)} – {dinhDangNgay(kyHienThi.denNgay)}</span>
        </p>
      </div>
      {dangTai && baoCao && <p className="ql9-trang-thai" role="status">Đang tải kỳ đã chọn… Dashboard đang hiển thị kỳ đã tải gần nhất.</p>}
      {!dangTai && ketQua.loi && (
        <div className="ql9-loi">
          <InlineError>{ketQua.loi}{baoCao && ' Dashboard đang hiển thị kỳ đã tải gần nhất.'}</InlineError>
          <button type="button" className="ql9-nut" onClick={() => setYeuCau({ ...yeuCau })}>
            <Icon name="refresh" />Thử lại
          </button>
        </div>
      )}
      {baoCao ? <KetQuaDoanhThu key={`${baoCao.maCumRap}/${baoCao.tuNgay}/${baoCao.denNgay}`} baoCao={baoCao} doiChieu={doiChieu?.baoCao === baoCao ? doiChieu : null} />
        : dangTai && <SkeletonDoanhThu />}
    </div>
  );
}
